#!/usr/bin/env bash
# Builds PneuGineer's own Flatpak repository into <site>/flatpak/, for GitHub Pages - so a Linux
# install made from it updates with `flatpak update` (and the software centre), from every build
# on main:
#
#   flatpak install --user https://<owner>.github.io/<repo>/pneugineer.flatpakref
#
# Each run carries the repository over from the live site (Pages replaces the whole site on every
# deploy), imports the newest PneuGineer.flatpak from the latest release when it has changed,
# keeps the last few builds, and signs the result with the key in FLATPAK_GPG_PRIVATE_KEY (an
# ASCII-armoured private key without a passphrase, a repository secret). Without that key
# nothing new is signed or imported; what the live site has is kept as it is.
#
# Usage: flatpak-repo.sh <site dir> <site URL> <bundle URL>
# Needs: ostree, flatpak, curl, gpg.
set -euo pipefail

site_dir=$1
site_url=${2%/}
bundle_url=$3
app_id=io.github.bibbi88.PneuGineer
out="$site_dir/flatpak"
repo="$out/repo"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mkdir -p "$out"
ostree init --repo="$repo" --mode=archive-z2

# 1. What the live site has.
if curl -fsS -o /dev/null "$site_url/flatpak/repo/config"; then
  ostree remote add --repo="$repo" --no-gpg-verify live "$site_url/flatpak/repo"
  ostree pull --repo="$repo" --mirror live || echo "Couldn't carry over the live repository"
  ostree remote delete --repo="$repo" live
  for f in bundle.sha256 pneugineer.flatpakref pneugineer.flatpakrepo; do
    curl -fsS -o "$out/$f" "$site_url/flatpak/$f" 2>/dev/null || rm -f "$out/$f"
  done
fi

# Without a usable key: the live repository as it is, nothing new - and the site still deploys.
keep_live() {
  echo "$1"
  # The site's own copies of the ref files (the repository's address lives in them).
  for f in pneugineer.flatpakref pneugineer.flatpakrepo; do
    if [ -f "$out/$f" ]; then cp "$out/$f" "$site_dir/$f"; fi
  done
  exit 0
}

if [ -z "${FLATPAK_GPG_PRIVATE_KEY:-}" ]; then
  keep_live "No FLATPAK_GPG_PRIVATE_KEY: the live repository is kept as it is, nothing new is added."
fi

# 2. The signing key.
export GNUPGHOME="$work/gnupg"
mkdir -m 700 "$GNUPGHOME"
if ! printf '%s\n' "$FLATPAK_GPG_PRIVATE_KEY" | gpg --batch --quiet --import; then
  echo "::warning::FLATPAK_GPG_PRIVATE_KEY isn't an ASCII-armoured private key (the whole output of gpg --armor --export-secret-keys, from -----BEGIN PGP PRIVATE KEY BLOCK----- to its END line)."
  keep_live "The Flatpak repository is left as it was."
fi
key_id=$(gpg --batch --list-secret-keys --with-colons | awk -F: '/^sec/ { print $5; exit }')
if [ -z "$key_id" ]; then
  echo "::warning::FLATPAK_GPG_PRIVATE_KEY holds no private key (a public key, perhaps): export it with gpg --armor --export-secret-keys."
  keep_live "The Flatpak repository is left as it was."
fi
gpg_key_b64=$(gpg --batch --export "$key_id" | base64 -w0)
sign=(--gpg-sign="$key_id" --gpg-homedir="$GNUPGHOME")

# 3. The newest build, imported when it differs from the last one imported.
if curl -fsSL -o "$work/PneuGineer.flatpak" "$bundle_url"; then
  sha=$(sha256sum "$work/PneuGineer.flatpak" | cut -d' ' -f1)
  if [ "$sha" != "$(cat "$out/bundle.sha256" 2>/dev/null || true)" ]; then
    echo "Importing the new build ($sha)"
    flatpak build-import-bundle "${sign[@]}" "$repo" "$work/PneuGineer.flatpak"
    echo "$sha" >"$out/bundle.sha256"
  else
    echo "The newest build is already in the repository"
  fi
else
  echo "Couldn't download $bundle_url"
fi

branch=$(ostree refs --repo="$repo" | awk -F/ -v id="$app_id" '$1 == "app" && $2 == id { print $4; exit }')
if [ -z "$branch" ]; then
  echo "No PneuGineer build in the repository yet"
  exit 0
fi

# 4. Keep the last three builds; refresh and sign the summary.
flatpak build-update-repo "${sign[@]}" --title=PneuGineer --default-branch="$branch" \
  --prune --prune-depth=3 "$repo"

# 5. What a computer installs from, or adds the repository with.
cat >"$out/pneugineer.flatpakref" <<EOF
[Flatpak Ref]
Name=$app_id
Branch=$branch
Title=PneuGineer
Url=$site_url/flatpak/repo/
RuntimeRepo=https://dl.flathub.org/repo/flathub.flatpakrepo
IsRuntime=false
SuggestRemoteName=pneugineer
Homepage=$site_url/
GPGKey=$gpg_key_b64
EOF
cat >"$out/pneugineer.flatpakrepo" <<EOF
[Flatpak Repo]
Title=PneuGineer
Url=$site_url/flatpak/repo/
Homepage=$site_url/
Comment=PneuGineer builds from main
GPGKey=$gpg_key_b64
EOF
# Also at the site's top level, the short address.
cp "$out/pneugineer.flatpakref" "$out/pneugineer.flatpakrepo" "$site_dir/"
echo "Flatpak repository ready: $branch, $(du -sh "$repo" | cut -f1)"

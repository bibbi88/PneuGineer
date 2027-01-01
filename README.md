# PneuGineer

A browser-based pneumatic circuit editor and simulator. Drag components — valves, cylinders,
pressure sources, sensors — onto a canvas, wire their ports together, and run a play/pause/step
simulation with a live pressure overlay.

**▶ Try it in your browser: [bibbi88.github.io/PneuGineer](https://bibbi88.github.io/PneuGineer/)**

**⬇ Download the desktop app:**
[Windows installer](https://github.com/bibbi88/PneuGineer/releases/latest/download/PneuGineer-Setup.exe) ·
[Linux AppImage](https://github.com/bibbi88/PneuGineer/releases/latest/download/PneuGineer.AppImage) ·
[Linux Flatpak](https://github.com/bibbi88/PneuGineer/releases/latest/download/PneuGineer.flatpak) ·
[standalone HTML file](https://github.com/bibbi88/PneuGineer/releases/latest/download/PneuGineer.html) ·
[all releases](https://github.com/bibbi88/PneuGineer/releases)

![PneuGineer editor with an A+B+C+C-B-A- cylinder sequence circuit](docs/screenshot.png)

The simulation calculates **pressures and flows**, not just which lines have air: lines and
cylinder chambers fill and empty through each component's flow rating (ISO 6358), and cylinders
move by the balance of pressure, load, moving mass and friction. Throttles, loads and supply
pressure therefore affect speeds, timing and air consumption. A simpler **logic** model, where a
line either has air or not, can be chosen in **Settings**. How the model works, and what it
leaves out, is described in [docs/flow-simulation.md](docs/flow-simulation.md).

## What it is for

PneuGineer is made primarily for **learning and teaching** pneumatics and electro-pneumatics. It
isn't limited to that: the [MIT licence](LICENSE) allows any use, including professional and
commercial use in industry - for example to sketch a circuit, try out a sequence or explain how
a machine works.

Keep in mind that the model is simplified and aims for believable behaviour, not data-sheet
accuracy. Real components and installations can differ considerably, so the results don't replace
proper dimensioning, verification or safety assessment by a qualified person. The software comes
without warranty.

## Components

Every component is explained in the built-in **component guide**: how it works, its ports, what its
settings change and what usually goes wrong. **In depth** turns each page into study material, with
background, worked examples and questions. Open it with the "i" beside Component Library, by
right-clicking a component, or with About in the inspector. On a valve's page you
can **set up the valve** and read about exactly that one; opened from a valve on the canvas, the
set-up can be applied to it. Any page can be saved as a **PDF**. The texts are written by Claude, an
AI by Anthropic.

- Pressure source, 5/2 valve, AND / OR valve, check valve, throttle valve
- 3/2 limit valve, 3/2 push button, 3/2 air-piloted valve
- Double-acting and single-acting (push/pull) cylinders
- Time delay valve, quick-exhaust valve, one-way flow control valve

## Usage

- Drag a component from the sidebar onto the canvas.
- Click a port, then click another port to wire them together. Click a wire while linking to
  split it into a junction. Double-click a wire to drag its bend.
- Use Play / Pause / Step / Stop to run the simulation, and Undo / Redo to step through edits.
  While paused, Pause reads Play and resumes. A video recording pauses with the simulation.
- **Save** writes back to the circuit's file once it has one (Chrome, Edge, the desktop app);
  the ▾ beside it has Save as and Save all. **Open**'s ▾ lists the five most recent files and
  the examples.
- **Title block**: the page frame has the project's details, your own logo and a revision table.
- **Bill of materials**: give components and hoses a manufacturer, order code, size and length, and
  the list writes itself. Edit it, add rows, show it on the page frame, with balloons in the diagram,
  and save it as PDF or CSV.
  Articles can be chosen from your own parts lists, imported from CSV files; they stay on your
  computer.
- **Export** the circuit as PDF, SVG, PNG or DXF (for CAD, in mm), with a zoom (fit to page, or 25-400 %). The ▾
  beside it has **Export several circuits**: tick which open circuits, one PDF with a page each,
  a PDF each, or PNG/SVG/DXF files, with a page preview and settings of its own per circuit.
- **Diagrams** (toolbar) plots what each run recorded - cylinder position, speed, chamber
  pressures, force and air used, the supply's air, flow meters, valves switching over, and every
  sensor, relay and solenoid - between any two events (e.g. from A0 turning off to it turning on
  again: one cycle, a displacement-step diagram). It lists start, end, min, max, average and
  integral (the air in Nl, energy in J), works out ratios, is saved with the circuit, and the
  whole run exports as CSV. The automatic-cycle example comes with one set up.
- Each cylinder's losses are typical seal friction, or an efficiency η (the rod gives
  F = p·A·η).
- The toolbar shows each button's name under its icon; **Settings → Toolbar** can show icons
  only. Work is autosaved locally and offered back if you return to an unsaved session.

Several circuits can be open at once, as **tabs** above the canvas (or listed in the inspector -
see **Settings**, the gear in the toolbar), each with its own undo history. **New circuit** in
the toolbar (or + on the tab bar) opens an empty one; the examples (under Open's ▾) and loaded files
open in a new tab. Every open circuit is kept in the browser and is back after a reload.

## Links to a circuit - in PowerPoint and on web pages

A link can open PneuGineer with a circuit already on the canvas:

- **Export ▾ → Copy link to this circuit**: the whole circuit rides in the link itself (nothing is
  uploaded anywhere). Opening it adds the circuit as a tab beside whatever is already open.
- **Export ▾ → Copy presentation link**: the same, in a **presentation view** - just the canvas
  and the simulation and view controls, with **Open ↗** to carry the circuit (edits included)
  into the full app. The presentation view keeps nothing in the browser, so a slide never
  touches the circuits open in your own PneuGineer tab.
- **Export ▾ → Copy presentation link, cutaway view**: the same, opening in the **cutaway view**
  (the parts in section, pistons and spools moving). A link copied while the cutaway view is on
  opens in it too. It's for that visit only: the viewer's own setting is left as it is, and the
  Cutaway button still switches back to the symbols.

**In PowerPoint** (Microsoft 365 on Windows, Mac or the web): Insert → Add-ins → search for
**Web Viewer 2.0** (the successor of Microsoft's retired Web Viewer; other live-web-page add-ins
work too), put it on the slide and paste the presentation link. The circuit runs live on the
slide during the slide show. LibreOffice Impress and older PowerPoint versions can't show live
web pages: use a plain link or a recorded video there.

The options can also be written by hand, after `?` or `#` (e.g.
`https://bibbi88.github.io/PneuGineer/?example=3&present&run&cutaway`):

| Option        | Does                                                                      |
| ------------- | ------------------------------------------------------------------------- |
| `example=N`   | opens the Nth example (1 = the first under Open ▾ → Examples)             |
| `file=URL`    | opens a `.pgcl` file from a web address (e.g. GitHub Pages or raw GitHub) |
| `circuit=...` | a circuit carried in the link (made by the Copy link commands)            |
| `present`     | the presentation view                                                     |
| `run`         | starts the simulation as soon as the circuit is open                      |
| `cutaway`     | opens in the cutaway view (also `view=cutaway`)                           |

## The Flatpak repository (maintainers)

The Pages deploy builds a signed Flatpak repository into the site (`.github/flatpak-repo.sh`),
importing each new Linux build once the desktop apps are built. It signs with a GPG key kept as
the repository secret `FLATPAK_GPG_PRIVATE_KEY`; without it the repository stays as it was. To
make the key (once, on your own computer):

```bash
export GNUPGHOME=$(mktemp -d)
gpg --batch --passphrase '' --quick-gen-key "PneuGineer Flatpak repository" ed25519 sign never
gpg --armor --export-secret-keys   # paste the whole output into the secret
```

then GitHub → the repository → Settings → Secrets and variables → Actions → New repository
secret, name `FLATPAK_GPG_PRIVATE_KEY`. Keep a copy of the key somewhere safe: a different key
later means everyone has to add the repository again.

## Running PneuGineer

There are four ways to run the app, from simplest to most involved.

### 1. In the browser

Open [bibbi88.github.io/PneuGineer](https://bibbi88.github.io/PneuGineer/). Nothing to install.
The site is rebuilt and redeployed automatically on every push to `main`.

### 2. Offline, from a single file

The production build is one self-contained HTML file, [`dist/index.html`](dist/index.html), with
all scripts and styles inlined.
[Download it](https://github.com/bibbi88/PneuGineer/releases/latest/download/PneuGineer.html)
(`PneuGineer.html`, from the latest release) and double-click it to open it in your browser. It needs no server and no internet connection,
so it can be copied to a USB stick or shared by email.

### 3. As a desktop app (Windows, Linux)

The same app in its own window, without a browser - it opens and saves project files like any
desktop program, and greets you with recent files and the examples.

- **Windows:** download the
  [installer](https://github.com/bibbi88/PneuGineer/releases/latest/download/PneuGineer-Setup.exe)
  and run it. It isn't code-signed, so Windows SmartScreen may warn that it's from an unknown
  publisher: choose **More info → Run anyway**. Once installed it **updates itself**: at start
  it asks GitHub for a newer version, downloads it in the background and offers to restart into
  it (or installs it when the app is closed).
- **Linux, AppImage:** download the
  [AppImage](https://github.com/bibbi88/PneuGineer/releases/latest/download/PneuGineer.AppImage),
  make it executable (`chmod +x PneuGineer.AppImage`, or Properties → Allow executing) and run
  it - one file, nothing to install. Like the Windows app it **updates itself**. Ubuntu 24.04
  and later need the FUSE library once: `sudo apt install libfuse2t64`.

**Installed before December 2026?** The desktop app's version numbers changed then, from dates
(26.1125.16) to 0.9.x, and an app with a 26.x version doesn't see 0.9.x as newer, so it won't
update itself to it. Download and install the Windows installer or the AppImage once more (the
links above); from then on it updates itself again. Your circuits are kept.

- **Linux, Flatpak, updating itself:** install from PneuGineer's own Flatpak repository, on
  the project's GitHub Pages site:

  ```bash
  flatpak install --user https://bibbi88.github.io/PneuGineer/pneugineer.flatpakref
  ```

  (or open that link in GNOME Software or KDE Discover). From then on `flatpak update`, and the
  software centre's automatic updates, bring each new build from `main`. The repository is
  signed; the Freedesktop runtime PneuGineer needs comes from Flathub.

- **Linux, Flatpak, single file:** download the
  [Flatpak](https://github.com/bibbi88/PneuGineer/releases/latest/download/PneuGineer.flatpak),
  then `flatpak install --user PneuGineer.flatpak` and start PneuGineer from the app menu (or
  `flatpak run io.github.bibbi88.PneuGineer`). Installed this way it doesn't update; install
  from the repository above for that.

**Internet use.** PneuGineer doesn't use the internet - the web app loads nothing from
anywhere once open, and your circuits never leave your device. The one exception is the update
check of the Windows app and the Linux AppImage, an ordinary download request to GitHub at
start. It can be turned off under **Settings → Updates**, after which the app never connects to
the internet. The Linux Flatpak never goes online itself: installed from the repository,
`flatpak update` (or the software centre) fetches the new builds.

Both are built by GitHub Actions ([`.github/workflows/desktop.yml`](.github/workflows/desktop.yml))
from [`desktop/`](desktop/) - an Electron shell around the built `dist/index.html` - on every push
to `main`, into the [latest release](https://github.com/bibbi88/PneuGineer/releases/latest). The
links above always fetch the newest. For a numbered release of its own (what Flathub packages),
push a version tag raising MINOR or MAJOR (builds from `main` in between are numbered
`MAJOR.MINOR.<build>`, e.g. `0.9.37`):

```bash
git tag v0.9.0
git push origin v0.9.0
```

The workflow can also be run by hand on any branch (**Actions → Desktop apps → Run workflow**);
such a run keeps the installer and the Flatpak as downloadable artifacts, without a release.

**Flathub.** [`flathub/`](flathub/) has everything needed to publish PneuGineer on Flathub - the
manifest, the store listing, the file type - and how to release and submit it
([`flathub/README.md`](flathub/README.md)). The **Flathub check** workflow builds and lints the
package exactly as Flathub would, on every push to `dev` that touches the desktop app.

### 4. From source

Requires [Node.js](https://nodejs.org/) 22 or newer.

```bash
npm install
npm run dev      # start the dev server, then open the URL it prints (http://localhost:5173)
npm run test     # run the unit test suite
npm run build    # type-check and write the single-file build to dist/index.html
npm run preview  # serve the built dist/index.html locally
npm run lint     # eslint + prettier check
```

## About the HTML files

- **`index.html`** (repo root) — the app's page skeleton and Vite's entry point: the toolbar,
  component sidebar, canvas layers and inspector panel, plus a `<script>` tag that loads
  `src/main.ts`. All behavior lives in the TypeScript under `src/`. This file can't be opened
  directly from disk, since browsers can't run the TypeScript it references — use
  `npm run dev`, or open the built `dist/index.html` instead.
- **`dist/index.html`** — the output of `npm run build`: `index.html` with the compiled
  JavaScript and CSS inlined into it (via `vite-plugin-singlefile`). This is the file that is
  deployed to GitHub Pages and that can be run offline.

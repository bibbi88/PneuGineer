import { NO_LOGO, readLogo } from './drawingInfo';

/** The user's own logo, which new projects start with. Kept in this browser only; a project has
 * its own copy, so a file opened later looks as it did when it was saved. */

const KEY = 'pneugineer.logo';

export function ownLogo(): string | undefined {
  try {
    const logo = readLogo(localStorage.getItem(KEY));
    return logo === NO_LOGO ? undefined : logo;
  } catch {
    return undefined;
  }
}

/** Keeps `logo` for new projects, or none with undefined. Whether that worked. */
export function keepOwnLogo(logo: string | undefined): boolean {
  try {
    if (logo === undefined) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, logo);
    return true;
  } catch {
    return false;
  }
}

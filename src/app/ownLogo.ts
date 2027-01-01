import { readLogo } from './drawingInfo';

/** The logo that new projects start with: the user's own, or none at all. Kept in this browser
 * only; a project has its own copy, so a file opened later looks as it did when it was saved. */

const KEY = 'pneugineer.logo';
const HIDDEN_KEY = 'pneugineer.logoHidden';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Keeps `value`, or nothing with undefined. Whether that worked. */
function keep(key: string, value: string | undefined): boolean {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export const ownLogo = (): string | undefined => readLogo(read(KEY));
export const keepOwnLogo = (logo: string | undefined): boolean => keep(KEY, logo);

/** Whether new projects have no logo, as the last choice was. */
export const startsWithoutLogo = (): boolean => read(HIDDEN_KEY) === '1';
export const keepWithoutLogo = (hidden: boolean): boolean =>
  keep(HIDDEN_KEY, hidden ? '1' : undefined);

export const Modes = {
  STOP: 'STOP',
  PLAY: 'PLAY',
  PAUSE: 'PAUSE',
} as const;

export type Mode = (typeof Modes)[keyof typeof Modes];

/** The active tab's circuit is locked - a task's given schematic: it can be run, not edited. */
let editLocked = false;
export function setEditLocked(locked: boolean): void {
  editLocked = locked;
}
export function isEditLocked(): boolean {
  return editLocked;
}

export function canEdit(mode: Mode): boolean {
  return mode === Modes.STOP && !editLocked;
}

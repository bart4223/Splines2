// A ship flies on one spline. Ships are not part of the document, so flying never fills the undo history.

export type Ship = {
  spline: string;
  /** Distance travelled from the start of the path, in pixels. */
  s: number;
  /** Length of the path at the last step, to keep the relative place when the path changes. */
  length: number;
  angle: number;
  flying: boolean;
};

export const DEFAULT_SPEED = 150;
export const MIN_SPEED = 1;
export const MAX_SPEED = 2000;

export function checkSpeed(speed: number): number {
  if (!Number.isFinite(speed) || speed < MIN_SPEED || speed > MAX_SPEED) {
    throw new Error(`Speed must be ${MIN_SPEED} to ${MAX_SPEED} pixels per second.`);
  }
  return speed;
}

export const newShip = (spline: string): Ship => ({ spline, s: 0, length: 0, angle: 0, flying: true });

/** Moves the ship by speed * seconds. At the end of a path, open or closed, it continues at the start. */
export function advance(ship: Ship, length: number, speed: number, seconds: number): Ship {
  if (length <= 0) return { ...ship, s: 0, length: 0 };
  let s = ship.length > 0 ? (ship.s * length) / ship.length : ship.s;
  if (ship.flying) s += speed * seconds;
  return { ...ship, s: s % length, length };
}

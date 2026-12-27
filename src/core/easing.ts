// Speed profiles: an easing curve maps the time of one lap to the distance, as JavaFX SplineInterpolator does.

export type Profile = "linear" | "easein" | "easeout" | "easeinout";
export const PROFILES: readonly Profile[] = ["linear", "easein", "easeout", "easeinout"];
export const PROFILE_NAMES: Record<Profile, string> = { linear: "Linear", easein: "EaseIn", easeout: "EaseOut", easeinout: "EaseInOut" };

/** Control points (x1, y1, x2, y2) of the easing curve from (0,0) to (1,1). */
const CURVES: Record<Profile, readonly [number, number, number, number]> = {
  linear: [0, 0, 1, 1],
  easein: [0.42, 0, 1, 1],
  easeout: [0, 0, 0.58, 1],
  easeinout: [0.42, 0, 0.58, 1],
};

const bezier = (a: number, b: number, u: number) => 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u;

/** Share of the distance (0 to 1) after the share `time` of a lap. */
export function ease(profile: Profile, time: number): number {
  const t = Math.min(1, Math.max(0, time));
  if (profile === "linear" || t === 0 || t === 1) return t;
  const [x1, y1, x2, y2] = CURVES[profile];
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (bezier(x1, x2, mid) < t) lo = mid;
    else hi = mid;
  }
  return bezier(y1, y2, (lo + hi) / 2);
}

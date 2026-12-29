import * as c from "./core/index.ts";
import saucerUrl from "./assets/saucer.png";
import saucerOffUrl from "./assets/saucer-off.png";

type Drag = {
  /** "move" drags the points ns, "box" spans a selection rectangle. */
  kind: "move" | "handle" | "box";
  n: number;
  sign: number;
  ns: number[];
  from: c.Vec;
  to: c.Vec;
  /** A click without moving selects only this point. */
  only: number | null;
  base: c.Doc;
  preview: c.Doc;
};
type Win = {
  no: number;
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  title: HTMLElement;
  history: c.History;
  selected: number[]; // ids of the selected points
  drag: Drag | null;
  /** Ships keep flying on their spline; new ones join the active spline. */
  ships: c.Ship[];
  speed: number;
  profile: c.Profile;
  casteljau: boolean;
  curvature: boolean;
  /** Seconds of the construction animation, used while no ship flies on the active spline. */
  clock: number;
  /** Base name of the file the window was opened from or saved to. */
  name: string | null;
  /** The document as it was last loaded or saved; anything else is lost on closing. */
  saved: c.Doc;
  overlay: boolean;
  axes: boolean;
  stars: boolean;
  /** Whether the splines stay visible while the ship flies. */
  showPath: boolean;
  view: c.View;
  /** Set by arranging: the view then follows the size of the window. */
  fitted: boolean;
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const desk = $("desk");
const wins: Win[] = [];
let active: Win | null = null;
let counter = 0;
let zTop = 1;
const saucer = new Image();
saucer.src = saucerUrl;
saucer.onload = () => refresh();
/** The same ship with the light on its antenna switched off. */
const saucerOff = new Image();
saucerOff.src = saucerOffUrl;
/** The antenna blinks like the sprites of NGEngineGames, also while the ship stands. */
const BLINK_MS = 500;
let lamp = true;

/** Curve and arc table of a spline, calculated once per version of the spline. */
const paths = new WeakMap<c.Spline, { curve: c.Cubic[]; table: c.ArcTable }>();
function pathOf(s: c.Spline) {
  let p = paths.get(s);
  if (!p) {
    const curve = c.segments(s);
    paths.set(s, (p = { curve, table: c.arcTable(curve) }));
  }
  return p;
}

/** The same points as another curve type, for the comparison. */
const variants = new WeakMap<c.Spline, Map<c.SplineType, c.Cubic[]>>();
function variantOf(s: c.Spline, type: c.SplineType): c.Cubic[] {
  let all = variants.get(s);
  if (!all) variants.set(s, (all = new Map()));
  let curve = all.get(type);
  if (!curve) all.set(type, (curve = c.segments({ ...s, type })));
  return curve;
}

const TYPE_LABELS: Record<c.SplineType, string> = { catmullrom: "Catmull-Rom", bezier: "Bézier", bspline: "B-Spline", natural: "Natürlich" };

function stroke(g: CanvasRenderingContext2D, curve: c.Cubic[]): void {
  g.beginPath();
  curve.forEach(([a, b, d, e], i) => {
    if (i === 0) g.moveTo(a.x, a.y);
    g.bezierCurveTo(b.x, b.y, d.x, d.y, e.x, e.y);
  });
  g.stroke();
}

function drawOverlay(g: CanvasRenderingContext2D, s: c.Spline, color: (name: string) => string, height: number, k: number): void {
  const dpr = ratio();
  g.lineWidth = 1.5 / k;
  c.SPLINE_TYPES.forEach((type, i) => {
    g.strokeStyle = g.fillStyle = color(`--t-${type}`);
    // Different dash offsets keep curves visible that lie on top of each other.
    if (type !== s.type) {
      g.setLineDash([7 / k, 6 / k]);
      g.lineDashOffset = (i * 3) / k;
      stroke(g, variantOf(s, type));
      g.setLineDash([]);
    }
    // The legend stays in its corner, whatever the view is.
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const y = height - 10 - (c.SPLINE_TYPES.length - 1 - i) * 15;
    g.fillRect(8, y - 5, 16, 3);
    g.font = `${type === s.type ? "bold " : ""}11px system-ui, sans-serif`;
    g.fillText(TYPE_LABELS[type], 30, y);
    g.restore();
  });
}

/** Fits all curves of the window into its canvas. */
function fitView(w: Win): void {
  const all = w.history.doc.splines.flatMap((s) => [...s.points, ...pathOf(s).curve.flat()]);
  w.view = c.fit(all, w.canvas.clientWidth, w.canvas.clientHeight);
}

/** Whoever asks the system for less motion gets no shooting stars. */
const stillness = matchMedia("(prefers-reduced-motion: reduce)");

/** Stars stay where they are on screen, whatever the view is. */
/** Set while a GIF is recorded: the picture then has one pixel per point and its own time. */
let record: { time: number } | null = null;
const ratio = () => (record ? 1 : window.devicePixelRatio || 1);

function drawStars(g: CanvasRenderingContext2D, width: number, height: number, seed: number): void {
  g.fillStyle = "#fff";
  for (const s of c.stars(width, height)) {
    g.globalAlpha = s.light;
    g.fillRect(s.x, s.y, s.size, s.size);
  }
  g.globalAlpha = 1;
  const m = stillness.matches ? null : c.meteor(record?.time ?? performance.now() / 1000, width, height, seed);
  if (!m) return;
  const trail = g.createLinearGradient(m.tailX, m.tailY, m.x, m.y);
  trail.addColorStop(0, "rgba(255,255,255,0)");
  trail.addColorStop(1, `rgba(255,255,255,${m.alpha})`);
  g.strokeStyle = trail;
  g.lineWidth = 2;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(m.tailX, m.tailY);
  g.lineTo(m.x, m.y);
  g.stroke();
  g.lineCap = "butt";
}

/** Grid with numbers at the top and left edge. The origin is top left and y grows downwards. */
function drawAxes(g: CanvasRenderingContext2D, view: c.View, color: (name: string) => string, width: number, height: number): void {
  const { scale, dx, dy } = view;
  g.lineWidth = 1;
  g.font = "10px system-ui, sans-serif";
  g.fillStyle = color("--ink");
  const line = (x1: number, y1: number, x2: number, y2: number, value: number) => {
    g.strokeStyle = color(value === 0 ? "--ink" : "--line");
    g.globalAlpha = value === 0 ? 0.7 : 0.55;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
    g.globalAlpha = 0.75;
  };
  for (const v of c.gridLines(width, scale, dx).values) {
    const x = Math.round(v * scale + dx) + 0.5;
    line(x, 0, x, height, v);
    g.fillText(String(v), x + 3, 11);
  }
  for (const v of c.gridLines(height, scale, dy).values) {
    const y = Math.round(v * scale + dy) + 0.5;
    line(0, y, width, y, v);
    // The top left corner already carries the number of the vertical line.
    if (y > 20) g.fillText(String(v), 3, y - 3);
  }
  g.globalAlpha = 1;
}

/** Distance on the path of a ship: its place in the lap, bent by the speed profile. */
function distanceOf(w: Win, ship: c.Ship, length: number): number {
  const at = ship.length > 0 ? (ship.s * length) / ship.length : ship.s;
  return length > 0 ? c.ease(w.profile, at / length) * length : 0;
}

/** Teeth at right angles to the curve, as long as the curve is bent; they point away from the centre of the bend. */
function drawComb(g: CanvasRenderingContext2D, curve: c.Cubic[], color: string, k: number): number {
  let tightest = 0;
  g.strokeStyle = color;
  g.lineWidth = 1 / k;
  g.globalAlpha = 0.6;
  for (let seg = 0; seg < curve.length; seg++) {
    const tips: c.Vec[] = [];
    for (let i = 0; i <= 24; i++) {
      // Just inside the segment, so that a jump of the curvature at a point stays visible.
      const t = seg + Math.min(0.999, Math.max(0.001, i / 24));
      const bend = c.curvatureAt(curve, t);
      tightest = Math.max(tightest, Math.abs(bend));
      const p = c.positionAt(curve, t), d = c.tangentAt(curve, t);
      const v = Math.hypot(d.x, d.y) || 1;
      const len = Math.max(-60, Math.min(60, bend * 2800)) / k;
      const tip = { x: p.x + (d.y / v) * len, y: p.y - (d.x / v) * len };
      tips.push(tip);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(tip.x, tip.y);
      g.stroke();
    }
    g.beginPath();
    for (const p of tips) g.lineTo(p.x, p.y);
    g.stroke();
  }
  g.globalAlpha = 1;
  return tightest;
}

const constructing = (w: Win) => {
  const s = activeOf(shown(w));
  return w.casteljau && !pathHidden(w) && !!s && s.points.length > 1;
};

/** Construction of De Casteljau: at the first ship on the spline, otherwise running along by itself. */
function drawCasteljau(g: CanvasRenderingContext2D, w: Win, s: c.Spline, color: (name: string) => string, k: number): string {
  const { curve, table } = pathOf(s);
  const ship = w.ships.find((x) => x.spline === s.name && x.flying);
  const t = ship ? c.tAt(table, distanceOf(w, ship, table.length)) : (w.clock / 2.5) % curve.length;
  const seg = Math.min(curve.length - 1, Math.floor(t));
  const levels = c.casteljau(curve[seg], t - seg);
  const colors = [color("--line"), color("--t-bezier"), color("--t-bspline"), color("--handle")];
  levels.forEach((points, level) => {
    g.strokeStyle = g.fillStyle = colors[level];
    g.lineWidth = 1.5 / k;
    g.beginPath();
    for (const p of points) g.lineTo(p.x, p.y);
    g.stroke();
    for (const p of points) {
      g.beginPath();
      g.arc(p.x, p.y, (level === 3 ? 6 : 3) / k, 0, 7);
      g.fill();
    }
  });
  return `Segment ${seg + 1}, t = ${(t - seg).toFixed(2)}`;
}

/** Easing curve in the lower right corner: time of a lap to the right, distance upwards. */
function drawProfile(g: CanvasRenderingContext2D, w: Win, color: (name: string) => string, width: number, height: number): void {
  const size = 72, x = width - size - 10, y = height - size - 10;
  const px = (time: number) => x + time * size;
  const py = (time: number) => y + size - c.ease(w.profile, time) * size;
  g.strokeStyle = color("--line");
  g.lineWidth = 1;
  g.strokeRect(x, y, size, size);
  g.strokeStyle = color("--curve");
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i <= 36; i++) g.lineTo(px(i / 36), py(i / 36));
  g.stroke();
  g.fillStyle = color("--handle");
  for (const ship of w.ships) {
    if (ship.length <= 0) continue;
    g.beginPath();
    g.arc(px(ship.s / ship.length), py(ship.s / ship.length), 3.5, 0, 7);
    g.fill();
  }
  g.fillStyle = color("--ink");
  g.font = "11px system-ui, sans-serif";
  g.textAlign = "right";
  g.fillText(c.PROFILE_NAMES[w.profile], x + size, y - 5);
  g.textAlign = "left";
}

const say = (text: string) => { $("status").textContent = text; };
const shown = (w: Win) => w.drag?.preview ?? w.history.doc;
const activeOf = (doc: c.Doc) => (doc.active === null ? undefined : c.findSpline(doc, doc.active));

/** During a flight without splines only the ship is drawn, and the mouse changes nothing. */
const pathHidden = (w: Win) => !w.showPath && w.ships.some((s) => s.flying);

function draw(w: Win): void {
  const cv = w.canvas;
  const dpr = ratio();
  const width = cv.clientWidth, height = cv.clientHeight;
  const pw = Math.round(width * dpr), ph = Math.round(height * dpr);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, width, height);
  if (w.stars) drawStars(g, width, height, w.no);
  // From here on in document coordinates; k keeps lines, points and labels at their size on screen.
  const { scale: k, dx, dy } = w.view;
  g.translate(dx, dy);
  g.scale(k, k);
  // A starry sky is dark in every theme, so the canvas brings its own colours.
  w.canvas.classList.toggle("sky", w.stars);
  const css = getComputedStyle(w.canvas);
  const color = (name: string) => css.getPropertyValue(name).trim();
  // Screen coordinates are wanted here, the view transform is already set.
  if (w.axes) {
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawAxes(g, w.view, color, width, height);
    g.restore();
  }
  const doc = shown(w);
  const notes: string[] = [];

  for (const s of pathHidden(w) ? [] : doc.splines) {
    const on = s.name === doc.active;
    const { curve } = pathOf(s);
    g.globalAlpha = on ? 1 : 0.45;
    if (on && w.overlay && s.points.length > 1) drawOverlay(g, s, color, height, k);
    // A B-spline does not run through its points, so their polygon shows the order.
    if (on && s.type === "bspline" && s.points.length > 1) {
      g.strokeStyle = color("--line");
      g.lineWidth = 1 / k;
      g.setLineDash([3 / k, 4 / k]);
      g.beginPath();
      for (const p of s.points) g.lineTo(p.x, p.y);
      if (s.closed) g.closePath();
      g.stroke();
      g.setLineDash([]);
    }
    if (on && w.curvature && curve.length) {
      const tightest = drawComb(g, curve, color("--handle"), k);
      notes.push(tightest > 1e-6 ? `kleinster Radius ${Math.round(1 / tightest)} px` : "keine Krümmung");
    }
    g.strokeStyle = color(on && w.overlay ? `--t-${s.type}` : "--curve");
    g.lineWidth = (on && w.overlay ? 3 : 2) / k;
    stroke(g, curve);
    if (!on) continue;
    s.points.forEach((p, i) => {
      if (s.type === "bezier" && s.points.length > 1) {
        const h = c.handleOf(s, i);
        g.strokeStyle = g.fillStyle = color("--handle");
        g.lineWidth = 1 / k;
        g.beginPath();
        g.moveTo(p.x - h.x, p.y - h.y);
        g.lineTo(p.x + h.x, p.y + h.y);
        g.stroke();
        for (const side of [-1, 1]) g.fillRect(p.x + side * h.x - 3 / k, p.y + side * h.y - 3 / k, 6 / k, 6 / k);
      }
      g.fillStyle = color("--point");
      g.beginPath();
      g.arc(p.x, p.y, (w.selected.includes(p.id) ? 7 : 5) / k, 0, 7);
      g.fill();
      // With several points selected a ring makes them stand out.
      if (w.selected.length > 1 && w.selected.includes(p.id)) {
        g.strokeStyle = color("--ink");
        g.lineWidth = 1.5 / k;
        g.beginPath();
        g.arc(p.x, p.y, 10 / k, 0, 7);
        g.stroke();
      }
      g.fillStyle = color("--ink");
      g.font = `${11 / k}px system-ui, sans-serif`;
      g.fillText(String(i + 1), p.x + 8 / k, p.y - 6 / k);
    });
  }
  g.globalAlpha = 1;
  const current = activeOf(doc);
  if (current && constructing(w)) notes.push(drawCasteljau(g, w, current, color, k));
  drawShips(g, w, doc, color("--halo"));
  const box = w.drag?.kind === "box" ? w.drag : null;
  if (box) {
    g.strokeStyle = color("--ink");
    g.lineWidth = 1 / k;
    g.setLineDash([4 / k, 3 / k]);
    g.strokeRect(box.from.x, box.from.y, box.to.x - box.from.x, box.to.y - box.from.y);
    g.setLineDash([]);
  }
  // Corner information in screen coordinates.
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (w.profile !== "linear") drawProfile(g, w, color, width, height);
  g.fillStyle = color("--ink");
  g.font = "11px system-ui, sans-serif";
  g.textAlign = "right";
  notes.forEach((text, i) => g.fillText(text, width - 8, (w.axes ? 28 : 16) + i * 15));
  g.textAlign = "left";
}

function drawShips(g: CanvasRenderingContext2D, w: Win, doc: c.Doc, halo: string): void {
  if (!saucer.complete) return;
  for (const ship of w.ships) {
    const s = c.findSpline(doc, ship.spline);
    if (!s || s.points.length < 2) continue;
    const { curve, table } = pathOf(s);
    const at = distanceOf(w, ship, table.length);
    const { pos, angle } = c.poseAt(curve, table, at, ship.angle);
    ship.angle = angle;
    // The cannon of the saucer points to the right, which is angle 0.
    g.save();
    g.translate(pos.x, pos.y);
    g.rotate(angle);
    g.imageSmoothingEnabled = false;
    // The sprite has a dark outline; in the dark theme a light rim keeps it visible.
    g.shadowColor = halo;
    g.shadowBlur = 4;
    g.drawImage(lamp || !saucerOff.complete ? saucer : saucerOff, -16, -16, 32, 32);
    g.restore();
  }
}

setInterval(() => {
  lamp = !lamp;
  for (const w of wins) if (w.ships.length) draw(w);
}, BLINK_MS);

/** Windows that change from frame to frame. */
const animated = (w: Win) => w.ships.some((s) => s.flying) || constructing(w) || (w.stars && !stillness.matches);

/** One ticker for all windows. Long pauses (hidden tab) are not caught up. */
let frame = 0;
let lastTime = 0;
function tick(time: number): void {
  const seconds = lastTime ? Math.min(0.1, (time - lastTime) / 1000) : 0;
  lastTime = time;
  let flying = false;
  for (const w of wins) {
    if (!animated(w)) continue;
    w.clock += seconds;
    const doc = shown(w);
    w.ships = w.ships.map((ship) => {
      const s = c.findSpline(doc, ship.spline);
      if (!s) return { ...ship, flying: false };
      return c.advance(ship, s.points.length < 2 ? 0 : pathOf(s).table.length, ship.speed ?? w.speed, seconds);
    });
    flying ||= animated(w);
    draw(w);
  }
  frame = flying ? requestAnimationFrame(tick) : 0;
  if (!flying) lastTime = 0;
}
function startTicker(): void {
  if (!frame) frame = requestAnimationFrame(tick);
}

function syncToolbar(): void {
  const select = $<HTMLSelectElement>("sSpline");
  const doc = active ? shown(active) : c.emptyDoc();
  select.replaceChildren(...doc.splines.map((s) => new Option(s.name, s.name, false, s.name === doc.active)));
  const s = activeOf(doc);
  $<HTMLInputElement>("cClosed").checked = !!s?.closed;
  $<HTMLInputElement>("cClosed").disabled = !s;
  select.disabled = !s;
  const type = $<HTMLSelectElement>("sActiveType");
  type.disabled = !s;
  if (s) type.value = c.TYPE_NAMES[s.type];
  $<HTMLButtonElement>("bSaveScript").disabled = !s;
  $<HTMLInputElement>("cOverlay").checked = !!active?.overlay;
  $<HTMLInputElement>("cPath").checked = active?.showPath ?? true;
  $<HTMLInputElement>("cAxes").checked = !!active?.axes;
  $<HTMLInputElement>("cStars").checked = !!active?.stars;
  $<HTMLButtonElement>("bAll").disabled = !s?.points.length;
  $<HTMLButtonElement>("bDelete").disabled = !s?.points.some((p) => active?.selected.includes(p.id));
  $<HTMLButtonElement>("bUndo").disabled = !active?.history.canUndo;
  $<HTMLButtonElement>("bRedo").disabled = !active?.history.canRedo;
  const flying = !!active?.ships.some((x) => x.flying);
  $<HTMLButtonElement>("bFly").textContent = flying ? "Stopp" : "Fliegen";
  $<HTMLButtonElement>("bFly").disabled = !flying && (s?.points.length ?? 0) < 2;
  $<HTMLInputElement>("cDark").checked = isDark();
  $<HTMLInputElement>("cCurvature").checked = !!active?.curvature;
  $<HTMLInputElement>("cCasteljau").checked = !!active?.casteljau;
  $<HTMLSelectElement>("sProfile").value = c.PROFILE_NAMES[active?.profile ?? "linear"];
  $<HTMLButtonElement>("bAddShip").disabled = (s?.points.length ?? 0) < 2 || (active?.ships.length ?? 0) >= c.MAX_SHIPS;
  $<HTMLButtonElement>("bRemoveShip").disabled = !active?.ships.length;
  const speed = $<HTMLInputElement>("iSpeed");
  if (document.activeElement !== speed) speed.value = String(active?.speed ?? c.DEFAULT_SPEED);
}

function refresh(): void {
  if (wins.some(animated)) startTicker();
  for (const w of wins) {
    const s = activeOf(shown(w));
    w.title.textContent = `Fenster ${w.no}` + (w.name ? ` · ${w.name}` : "") + (s ? ` · ${s.name} (${s.points.length})` : "");
    w.el.classList.toggle("active", w === active);
    draw(w);
  }
  syncToolbar();
}

function focus(w: Win): void {
  if (active === w) return;
  active = w;
  w.el.style.zIndex = String(++zTop);
  refresh();
}

/** Runs one command for the toolbar; errors go to the status line. */
function run(line: string): boolean {
  const r = c.execute(app, line);
  say(r.text.split("\n")[0]);
  refresh();
  return r.ok;
}

const local = (w: Win, e: PointerEvent): c.Vec => {
  const r = w.canvas.getBoundingClientRect();
  const { scale, dx, dy } = w.view;
  return { x: Math.round((e.clientX - r.left - dx) / scale), y: Math.round((e.clientY - r.top - dy) / scale) };
};

function pointerDown(w: Win, e: PointerEvent): void {
  if (e.button !== 0) return;
  focus(w);
  if (pathHidden(w)) return say("Die Bahn ist ausgeblendet. Zum Bearbeiten stoppen oder die Bahn einblenden.");
  const at = local(w, e);
  const doc = w.history.doc;
  const s = activeOf(doc);
  const hit = (a: c.Vec, x: number, y: number) => Math.hypot(a.x - x, a.y - y) <= 9 / w.view.scale;
  const start = (kind: Drag["kind"], more: Partial<Drag> = {}) => {
    w.drag = { kind, n: 0, sign: 1, ns: [], from: at, to: at, only: null, base: doc, preview: doc, ...more };
    w.canvas.setPointerCapture(e.pointerId);
    refresh();
  };
  const all = s?.points.map((_p, i) => i + 1) ?? [];
  // Alt drags the whole spline, wherever the pointer is.
  if (e.altKey && s?.points.length) {
    w.selected = s.points.map((p) => p.id);
    return start("move", { ns: all });
  }
  if (s) {
    const i = s.points.findIndex((p) => hit(at, p.x, p.y));
    if (i >= 0) {
      const id = s.points[i].id;
      if (e.shiftKey) {
        w.selected = w.selected.includes(id) ? w.selected.filter((x) => x !== id) : [...w.selected, id];
        return refresh();
      }
      const group = w.selected.includes(id);
      if (!group) w.selected = [id];
      return start("move", { ns: selectedNumbers(w), only: group ? id : null });
    }
    if (s.type === "bezier" && s.points.length > 1) {
      for (let k = 0; k < s.points.length; k++) {
        const h = c.handleOf(s, k), p = s.points[k];
        for (const sign of [1, -1]) {
          if (hit(at, p.x + sign * h.x, p.y + sign * h.y)) return start("handle", { n: k + 1, sign });
        }
      }
    }
  }
  // Shift on empty space spans a rectangle.
  if (e.shiftKey) return start("box");
  // Empty space: append a point, creating the first spline when there is none.
  let next = doc;
  if (!s) next = c.newSpline(next, c.freeName(next), $<HTMLSelectElement>("sType").value === "Bezier" ? "bezier" : "catmullrom");
  w.selected = [next.nextId];
  next = c.addPoint(next, at.x, at.y);
  w.history.commit(next);
  refresh();
}

/** Numbers of the selected points on the active spline. */
function selectedNumbers(w: Win): number[] {
  return activeOf(w.history.doc)?.points.flatMap((p, i) => (w.selected.includes(p.id) ? [i + 1] : [])) ?? [];
}

function pointerMove(w: Win, e: PointerEvent): void {
  const at = local(w, e);
  say(`x ${at.x}  y ${at.y}`);
  const d = w.drag;
  if (!d) return;
  d.to = at;
  if (at.x !== d.from.x || at.y !== d.from.y) d.only = null;
  if (d.kind === "move") {
    d.preview = c.movePoints(d.base, d.ns, at.x - d.from.x, at.y - d.from.y);
  } else if (d.kind === "handle") {
    const p = c.activeSpline(d.base).points[d.n - 1];
    d.preview = c.setHandle(d.base, d.n, { x: d.sign * (at.x - p.x), y: d.sign * (at.y - p.y) });
  }
  draw(w);
}

function pointerUp(w: Win): void {
  const d = w.drag;
  if (!d) return;
  w.drag = null;
  if (d.kind === "box") {
    const inside = (v: number, a: number, b: number) => v >= Math.min(a, b) && v <= Math.max(a, b);
    const found = activeOf(d.base)?.points.filter((p) => inside(p.x, d.from.x, d.to.x) && inside(p.y, d.from.y, d.to.y)) ?? [];
    w.selected = found.map((p) => p.id);
  } else {
    w.history.commit(d.preview);
    if (d.only !== null) w.selected = [d.only];
  }
  refresh();
}

function openWindow(doc: c.Doc = c.emptyDoc(), name: string | null = null): Win {
  const no = ++counter;
  const el = document.createElement("section");
  el.className = "win";
  const step = (no - 1) % 6;
  el.style.cssText = `left:${16 + step * 36}px;top:${14 + step * 30}px;width:min(560px, 90%);height:min(380px, 80%)`;
  el.innerHTML = `<div class="wh"><b></b><button type="button" title="Fenster schließen">×</button></div><canvas></canvas>`;
  const head = el.querySelector<HTMLElement>(".wh")!;
  const close = head.querySelector("button")!;
  const w: Win = { no, el, canvas: el.querySelector("canvas")!, title: head.querySelector("b")!, history: new c.History(doc), selected: [], drag: null, ships: [], speed: c.DEFAULT_SPEED, profile: "linear", casteljau: false, curvature: false, clock: 0, name, saved: doc, overlay: false, axes: false, stars: false, showPath: true, view: c.IDENTITY, fitted: false };
  wins.push(w);
  desk.append(el);
  el.addEventListener("pointerdown", () => focus(w));

  head.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const dx = e.clientX - el.offsetLeft, dy = e.clientY - el.offsetTop;
    head.setPointerCapture(e.pointerId);
    head.onpointermove = (m) => {
      el.style.left = `${Math.min(desk.clientWidth - 60, Math.max(60 - el.offsetWidth, m.clientX - dx))}px`;
      el.style.top = `${Math.min(desk.clientHeight - 30, Math.max(0, m.clientY - dy))}px`;
    };
    head.onpointerup = head.onpointercancel = () => { head.onpointermove = null; };
  });

  // A window with unsaved content asks once more.
  let armed = 0;
  close.addEventListener("click", () => {
    if (w.history.doc.splines.length && w.history.doc !== w.saved && !armed) {
      close.textContent = "Verwerfen?";
      armed = window.setTimeout(() => { close.textContent = "×"; armed = 0; }, 3000);
      return;
    }
    wins.splice(wins.indexOf(w), 1);
    el.remove();
    observer.unobserve(w.canvas);
    if (active === w) active = wins.at(-1) ?? null;
    refresh();
  });

  w.canvas.addEventListener("pointerdown", (e) => pointerDown(w, e));
  w.canvas.addEventListener("pointermove", (e) => pointerMove(w, e));
  w.canvas.addEventListener("pointerup", () => pointerUp(w));
  w.canvas.addEventListener("pointercancel", () => { w.drag = null; refresh(); });
  observer.observe(w.canvas);
  focus(w);
  return w;
}

const observer = new ResizeObserver((entries) => {
  for (const e of entries) {
    const w = wins.find((x) => x.canvas === e.target);
    if (!w) continue;
    if (w.fitted && !w.drag) fitView(w);
    draw(w);
  }
});

const log = $("log");
function print(text: string, cls = ""): void {
  const line = document.createElement("div");
  line.className = cls;
  line.textContent = text;
  log.append(line);
  while (log.childElementCount > 300) log.firstElementChild!.remove();
  log.scrollTop = log.scrollHeight;
}

/** Status line and console, for messages that arrive later than the command. */
function report(text: string, ok = true): void {
  say(text);
  print(text, ok ? "" : "err");
}

let downloads: any = null;

const safeName = (name: string) => name.replace(/[^\p{L}\p{N} ._-]/gu, "_");

/** Saves through Claude; outside Claude as an ordinary browser download. True when it worked. */
async function offer(filename: string, content: string | Blob, type: string): Promise<boolean> {
  try {
    const data = typeof content === "string" ? new Blob([content], { type }) : content;
    if (downloads) await downloads.save({ filename, data });
    else if (!(window as any).claude) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(data);
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else throw new Error("Saving is not available in this view.");
    report(`${filename} saved.`);
    return true;
  } catch (e) {
    report(`${filename} was not saved. ${e instanceof Error ? e.message : (e as any)?.message ?? ""}`, false);
    return false;
  }
}

async function save(w: Win): Promise<void> {
  const doc = w.history.doc;
  const base = safeName(w.name ?? `Fenster${w.no}`);
  if (await offer(base + c.FILE_SUFFIX, c.toJson({ doc, speed: w.speed, profile: w.profile }), "application/json")) {
    w.saved = doc;
    w.name = base;
  }
  refresh();
}

/** Calls handler with every file the person picked. */
function onPick(id: string, handler: (name: string, text: string) => void): void {
  const input = $<HTMLInputElement>(id);
  input.addEventListener("change", async () => {
    for (const file of Array.from(input.files ?? [])) {
      try {
        if (file.size > 5_000_000) throw new Error("The file is too large.");
        handler(file.name, await file.text());
      } catch (e) {
        report(`${file.name}: ${e instanceof Error ? e.message : String(e)}`, false);
      }
    }
    input.value = "";
    refresh();
  });
}

function openContent(name: string, text: string): void {
  const { doc, speed, profile } = c.fromJson(text);
  const w = openWindow(doc, name.replace(/(\.splines)?\.json$/i, ""));
  w.speed = speed;
  w.profile = profile ?? "linear";
  report(`${name} opened.`);
}

function runFile(name: string, text: string): void {
  print(`// ${name}`, "cmd");
  const result = runScript(text);
  say(result ? `${name} finished.` : `${name} stopped with an error.`);
}

/** Runs several lines and writes them to the console. */
function runScript(text: string): boolean {
  const run = c.runScript(app, text);
  for (const step of run.steps) {
    print(`> ${step.command}`, "cmd");
    if (step.text) print(step.text, step.ok ? "" : "err");
    if (!step.ok) print(`Stopped at line ${step.line}.`, "err");
  }
  refresh();
  return run.ok;
}

const systemDark = matchMedia("(prefers-color-scheme: dark)");
let theme: c.Theme = "auto";
const isDark = () => theme === "dark" || (theme === "auto" && systemDark.matches);

function applyTheme(next: c.Theme): void {
  theme = next;
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.classList.toggle("light", theme === "light");
  refresh();
}

function applyModern(on: boolean): void {
  document.documentElement.classList.toggle("modern", on);
  $<HTMLInputElement>("cModern").checked = on;
  refresh();
}

/** Ships whose spline has been deleted are forgotten. */
const living = (w: Win) => w.ships.filter((x) => c.findSpline(w.history.doc, x.spline));
function checkRoom(w: Win): void {
  if (w.ships.length >= c.MAX_SHIPS) throw new Error(`A window has at most ${c.MAX_SHIPS} ships.`);
}

/** The first colour that is not transparent, from the canvas outwards. */
function backgroundOf(w: Win): string {
  for (let el: Element | null = w.canvas; el; el = el.parentElement) {
    const colour = getComputedStyle(el).backgroundColor;
    if (colour !== "transparent" && colour !== "rgba(0, 0, 0, 0)") return colour;
  }
  return "#fff";
}

const FRAME_SECONDS = 0.05;

/** One lap of the first flying ship, else one run of the construction, else a short look at the sky. */
function recordingSeconds(w: Win): number {
  const doc = w.history.doc;
  const ship = w.ships.find((x) => x.flying && c.findSpline(doc, x.spline));
  if (ship) return Math.min(10, Math.max(1, pathOf(c.findSpline(doc, ship.spline)!).table.length / (ship.speed ?? w.speed)));
  if (constructing(w)) return Math.min(10, pathOf(activeOf(doc)!).curve.length * 2.5);
  return w.stars ? 6 : 0;
}

/** Plays the window forward frame by frame, without waiting, and puts it back afterwards. */
function recordGif(w: Win, seconds: number): Uint8Array<ArrayBuffer> {
  const before = { ships: w.ships, clock: w.clock, lamp };
  const width = w.canvas.clientWidth, height = w.canvas.clientHeight;
  const gif = c.makeGif(width, height);
  const picture = document.createElement("canvas");
  picture.width = width;
  picture.height = height;
  const g = picture.getContext("2d", { willReadFrequently: true })!;
  const frames = Math.max(1, Math.round(seconds / FRAME_SECONDS));
  try {
    for (let n = 0; n < frames; n++) {
      const time = n * FRAME_SECONDS;
      record = { time };
      lamp = Math.floor((time * 1000) / BLINK_MS) % 2 === 0;
      draw(w);
      g.fillStyle = backgroundOf(w);
      g.fillRect(0, 0, width, height);
      g.drawImage(w.canvas, 0, 0);
      gif.add(g.getImageData(0, 0, width, height).data);
      w.clock += FRAME_SECONDS;
      w.ships = w.ships.map((ship) => {
        const s = c.findSpline(w.history.doc, ship.spline);
        return s && s.points.length > 1 ? c.advance(ship, pathOf(s).table.length, ship.speed ?? w.speed, FRAME_SECONDS) : ship;
      });
    }
  } finally {
    record = null;
    lamp = before.lamp;
    w.ships = before.ships;
    w.clock = before.clock;
    draw(w);
  }
  return gif.finish(FRAME_SECONDS * 100);
}

async function exportGif(w: Win, seconds: number): Promise<void> {
  report("The GIF is being recorded …");
  await new Promise((done) => setTimeout(done, 30)); // let the message appear first
  if (!wins.includes(w)) return;
  const bytes = recordGif(w, seconds);
  await offer(`${safeName(w.name ?? `Fenster${w.no}`)}.gif`, new Blob([bytes], { type: "image/gif" }), "image/gif");
}

async function exportPng(w: Win): Promise<void> {
  draw(w);
  const picture = document.createElement("canvas");
  picture.width = w.canvas.width;
  picture.height = w.canvas.height;
  const g = picture.getContext("2d")!;
  g.fillStyle = backgroundOf(w);
  g.fillRect(0, 0, picture.width, picture.height);
  g.drawImage(w.canvas, 0, 0);
  const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, "image/png"));
  if (!blob) return report("The picture could not be made.", false);
  await offer(`${safeName(w.name ?? `Fenster${w.no}`)}.png`, blob, "image/png");
}

const app: c.App = {
  history: () => (active ?? openWindow()).history,
  newWindow: () => `Fenster ${openWindow().no} opened.`,
  save: () => {
    const w = active ?? openWindow();
    void save(w);
    return "";
  },
  openFile: () => {
    $<HTMLInputElement>("fileOpen").click();
    return "";
  },
  saveScript: () => {
    const w = active ?? openWindow();
    const s = c.activeSpline(w.history.doc);
    const ships = w.ships.filter((x) => x.spline === s.name).length;
    void offer(`${safeName(s.name)}.txt`, c.scriptOf(s, w.speed, { profile: w.profile, ships }), "text/plain").then(refresh);
    return "";
  },
  openScript: () => {
    $<HTMLInputElement>("fileScript").click();
    return "";
  },
  setShowPath: (on) => {
    (active ?? openWindow()).showPath = on;
    return on ? "Splines stay visible in flight." : "Splines are hidden in flight.";
  },
  setAxes: (on) => {
    (active ?? openWindow()).axes = on;
    return `Coordinate system ${on ? "on" : "off"}.`;
  },
  setStars: (on) => {
    (active ?? openWindow()).stars = on;
    return `Starry sky ${on ? "on" : "off"}.`;
  },
  setOverlay: (on) => {
    (active ?? openWindow()).overlay = on;
    return `Comparison ${on ? "on" : "off"}.`;
  },
  setTheme: (wanted) => {
    applyTheme(wanted === "toggle" ? (isDark() ? "light" : "dark") : wanted);
    try { localStorage.setItem("splines.theme", theme); } catch { /* only a convenience */ }
    return theme === "auto" ? "Colours follow the system." : `Dark mode ${theme === "dark" ? "on" : "off"}.`;
  },
  setModern: (on) => {
    applyModern(on);
    try { localStorage.setItem("splines.modern", on ? "1" : "0"); } catch { /* only a convenience */ }
    return `Modern look ${on ? "on" : "off"}.`;
  },
  selectWindow: (n) => {
    const w = wins.find((x) => x.no === n);
    if (!w) throw new Error(`No window ${n}. Open: ${wins.map((x) => x.no).join(", ") || "none"}`);
    focus(w);
    return `Window ${n} is current.`;
  },
  clearLog: () => log.replaceChildren(),
  arrangeWindows: () => {
    c.tile(wins.length, desk.clientWidth, desk.clientHeight).forEach((b, i) => {
      const el = wins[i].el;
      el.querySelector<HTMLElement>(".wh")!.onpointermove = null; // no drag may survive the new layout
      // Many windows get smaller than the usual minimum; without this they would overlap.
      el.style.minWidth = `${Math.min(240, b.width)}px`;
      el.style.minHeight = `${Math.min(180, b.height)}px`;
      Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.width}px`, height: `${b.height}px` });
      wins[i].fitted = true;
      fitView(wins[i]);
    });
    return `${wins.length} window(s) arranged.`;
  },
  fly: () => {
    const w = active ?? openWindow();
    const s = c.activeSpline(w.history.doc);
    if (s.points.length < 2) throw new Error("The ship needs a path of at least two points.");
    w.ships = living(w);
    if (!w.ships.some((x) => x.spline === s.name)) {
      checkRoom(w);
      w.ships.push(c.newShip(s.name));
    }
    w.ships = w.ships.map((x) => ({ ...x, flying: true }));
    startTicker();
    return w.ships.length > 1 ? `${w.ships.length} ships are flying.` : `The ship flies on ${s.name}.`;
  },
  selectAll: () => {
    const w = active;
    const s = w && activeOf(w.history.doc);
    if (!w || !s?.points.length) return "There are no points.";
    w.selected = s.points.map((p) => p.id);
    return `${w.selected.length} points selected.`;
  },
  showAll: () => {
    const w = active;
    if (!w) return;
    w.fitted = true;
    fitView(w);
  },
  addShip: () => {
    const w = active ?? openWindow();
    const s = c.activeSpline(w.history.doc);
    if (s.points.length < 2) throw new Error("The ship needs a path of at least two points.");
    w.ships = living(w);
    checkRoom(w);
    w.ships = c.spread([...w.ships, c.newShip(s.name)], s.name, pathOf(s).table.length).map((x) => ({ ...x, flying: true }));
    startTicker();
    return `Ship ${w.ships.length} flies on ${s.name}.`;
  },
  removeShip: () => {
    const w = active;
    if (!w?.ships.length) return "There is no ship.";
    const gone = w.ships.at(-1)!;
    const s = c.findSpline(w.history.doc, gone.spline);
    w.ships = w.ships.slice(0, -1);
    if (s && s.points.length > 1) w.ships = c.spread(w.ships, s.name, pathOf(s).table.length);
    return `${w.ships.length} ship(s) left.`;
  },
  setSpeedOf: (n, speed) => {
    const w = active;
    if (!w?.ships[n - 1]) throw new Error(`No ship ${n}. Ships: ${w?.ships.length ?? 0}.`);
    w.ships[n - 1] = { ...w.ships[n - 1], speed: c.checkSpeed(speed) };
    return `Ship ${n}: speed ${speed} px/s.`;
  },
  setProfile: (profile) => {
    (active ?? openWindow()).profile = profile;
    return `Speed profile ${c.PROFILE_NAMES[profile]}.`;
  },
  setCasteljau: (on) => {
    (active ?? openWindow()).casteljau = on;
    return `De Casteljau ${on ? "on" : "off"}.`;
  },
  setCurvature: (on) => {
    (active ?? openWindow()).curvature = on;
    return `Curvature ${on ? "on" : "off"}.`;
  },
  exportPng: () => {
    void exportPng(active ?? openWindow());
    return "";
  },
  exportGif: (seconds) => {
    const w = active ?? openWindow();
    void exportGif(w, seconds ?? recordingSeconds(w));
    return "";
  },
  exportSvg: () => {
    const w = active ?? openWindow();
    draw(w); // makes sure the canvas carries the colours of its current look
    const css = getComputedStyle(w.canvas);
    const color = (name: string) => css.getPropertyValue(name).trim();
    const svg = c.toSvg(w.history.doc, { background: backgroundOf(w), curve: color("--curve"), point: color("--point"), ink: color("--ink") });
    void offer(`${safeName(w.name ?? `Fenster${w.no}`)}.svg`, svg, "image/svg+xml");
    return "";
  },
  stop: () => {
    const w = active;
    if (!w?.ships.some((x) => x.flying)) return "No ship is flying.";
    w.ships = w.ships.map((x) => ({ ...x, flying: false }));
    return "Ship stopped.";
  },
  setSpeed: (speed) => {
    const w = active ?? openWindow();
    w.speed = c.checkSpeed(speed);
    w.ships = w.ships.map(({ speed: _own, ...ship }) => ship);
    return `Speed ${speed} px/s.`;
  },
};

const cmd = $<HTMLInputElement>("cmd");
const lines: string[] = [];
let pos = 0;

function updateProposal(): void {
  const p = c.propose(cmd.value);
  $("typed").textContent = cmd.value;
  $("sug").textContent = p.slice(cmd.value.length);
}
function setInput(value: string): void {
  cmd.value = value;
  updateProposal();
}
function submit(line: string): boolean {
  if (!line.trim()) return true;
  if (lines.at(-1) !== line) lines.push(line);
  pos = lines.length;
  print(`> ${line}`, "cmd");
  const r = c.execute(app, line);
  if (r.text) print(r.text, r.ok ? "" : "err");
  refresh();
  return r.ok;
}

cmd.addEventListener("input", updateProposal);
cmd.addEventListener("keydown", (e) => {
  const atEnd = cmd.selectionStart === cmd.value.length;
  const proposal = c.propose(cmd.value);
  if (e.key === "Enter") {
    const line = cmd.value;
    setInput("");
    submit(line);
  } else if ((e.key === "Tab" || (e.key === "ArrowRight" && atEnd)) && proposal) {
    setInput(proposal);
  } else if (e.key === "ArrowUp") {
    if (pos > 0) setInput(lines[--pos]);
  } else if (e.key === "ArrowDown") {
    if (pos < lines.length) setInput(lines[++pos] ?? "");
  } else return;
  e.preventDefault();
});
// Several pasted lines run one after the other and stop at the first error.
cmd.addEventListener("paste", (e) => {
  const text = e.clipboardData?.getData("text") ?? "";
  if (!/\n/.test(text.trim())) return;
  e.preventDefault();
  runScript(text);
});

$("bFly").addEventListener("click", () => run(active?.ships.some((x) => x.flying) ? "Ship.Stop" : "Ship.Fly"));
$("iSpeed").addEventListener("change", () => {
  const input = $<HTMLInputElement>("iSpeed");
  run(`Ship.SetSpeed ${input.value || 0}`);
  input.value = String(active?.speed ?? c.DEFAULT_SPEED);
});
$("bAddShip").addEventListener("click", () => run("Ship.Add"));
$("bRemoveShip").addEventListener("click", () => run("Ship.Remove"));
$("sProfile").addEventListener("change", () => run(`Ship.SetProfile ${$<HTMLSelectElement>("sProfile").value}`));
$("cCurvature").addEventListener("change", () => run(`Window.Curvature ${$<HTMLInputElement>("cCurvature").checked ? "On" : "Off"}`));
$("cCasteljau").addEventListener("change", () => run(`Window.Casteljau ${$<HTMLInputElement>("cCasteljau").checked ? "On" : "Off"}`));
// The display menu closes on a click elsewhere and on Escape.
const menu = $<HTMLDetailsElement>("mView");
// Placed below its button, but always inside the window.
menu.addEventListener("toggle", () => {
  if (!menu.open) return;
  const box = menu.querySelector<HTMLElement>("div")!, at = menu.getBoundingClientRect();
  box.style.left = `${Math.max(4, Math.min(at.left, document.documentElement.clientWidth - box.offsetWidth - 4))}px`;
  box.style.top = `${at.bottom + 4}px`;
});
document.addEventListener("pointerdown", (e) => { if (!menu.contains(e.target as Node)) menu.open = false; }, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") menu.open = false; });
$("sExport").addEventListener("change", () => {
  const select = $<HTMLSelectElement>("sExport");
  if (select.value) run(`File.Export${select.value}`);
  select.value = "";
});
$("sSample").addEventListener("change", () => {
  const select = $<HTMLSelectElement>("sSample");
  if (select.value) run(`Spline.Sample ${select.value}`);
  select.value = "";
});
$("sActiveType").addEventListener("change", () => run(`Spline.SetType ${$<HTMLSelectElement>("sActiveType").value}`));
$("cPath").addEventListener("change", () => run(`Window.ShowSpline ${$<HTMLInputElement>("cPath").checked ? "On" : "Off"}`));
$("cAxes").addEventListener("change", () => run(`Window.Axes ${$<HTMLInputElement>("cAxes").checked ? "On" : "Off"}`));
$("cStars").addEventListener("change", () => run(`Window.Stars ${$<HTMLInputElement>("cStars").checked ? "On" : "Off"}`));
$("cOverlay").addEventListener("change", () => run(`Window.Overlay ${$<HTMLInputElement>("cOverlay").checked ? "On" : "Off"}`));
$("cDark").addEventListener("change", () => run(`Application.Dark ${$<HTMLInputElement>("cDark").checked ? "On" : "Off"}`));
$("cModern").addEventListener("change", () => run(`Application.ModernLook ${$<HTMLInputElement>("cModern").checked ? "On" : "Off"}`));
$("bOpen").addEventListener("click", () => run("File.Open"));
$("bSave").addEventListener("click", () => run("File.Save"));
$("bSaveScript").addEventListener("click", () => run("File.SaveScript"));
$("bScript").addEventListener("click", () => run("Script.Run"));
onPick("fileOpen", openContent);
onPick("fileScript", runFile);
$("bArrange").addEventListener("click", () => run("Window.Arrange"));
$("bWindow").addEventListener("click", () => run("Window.New"));
$("bSpline").addEventListener("click", () => {
  const doc = app.history().doc;
  run(`Spline.New ${c.freeName(doc)} ${$<HTMLSelectElement>("sType").value}`);
});
$("sSpline").addEventListener("change", () => run(`Spline.Select ${$<HTMLSelectElement>("sSpline").value}`));
$("cClosed").addEventListener("change", () => run($<HTMLInputElement>("cClosed").checked ? "Spline.Close" : "Spline.Open"));
function deleteSelected(): void {
  if (!active || pathHidden(active)) return;
  const ns = selectedNumbers(active);
  if (!ns.length) return;
  if (ns.length === 1) return void run(`Spline.DeletePoint ${ns[0]}`);
  active.history.commit(c.deletePoints(active.history.doc, ns));
  active.selected = [];
  refresh();
}
$("bDelete").addEventListener("click", deleteSelected);
$("bAll").addEventListener("click", () => run("Spline.SelectAll"));
$("bUndo").addEventListener("click", () => run("Edit.Undo"));
$("bRedo").addEventListener("click", () => run("Edit.Redo"));
function toggleConsole(): void {
  const panel = $("console");
  panel.hidden = !panel.hidden;
  if (!panel.hidden) cmd.focus();
}
$("bConsole").addEventListener("click", toggleConsole);

document.addEventListener("keydown", (e) => {
  const mod = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();
  if (mod && !e.shiftKey && (key === "s" || key === "o")) {
    e.preventDefault();
    run(key === "s" ? "File.Save" : "File.Open");
    return;
  }
  if ((e.target as HTMLElement).matches("input[type=text], input[type=number], select")) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    run(e.shiftKey ? "Edit.Redo" : "Edit.Undo");
  } else if (mod && key === "a") {
    e.preventDefault();
    run("Spline.SelectAll");
  } else if (e.key === "Escape") {
    if (active) active.selected = [];
    refresh();
  } else if (e.key.startsWith("Arrow") && !mod && active && !pathHidden(active) && selectedNumbers(active).length) {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    const [dx, dy] = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key] ?? [0, 0];
    active.history.commit(c.movePoints(active.history.doc, selectedNumbers(active), dx, dy));
    refresh();
  } else if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    deleteSelected();
  }
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", refresh);

try {
  const stored = localStorage.getItem("splines.theme");
  if (stored === "dark" || stored === "light") applyTheme(stored);
} catch { /* storage may be blocked */ }
try { applyModern(localStorage.getItem("splines.modern") === "1"); } catch { /* storage may be blocked */ }
openWindow();
print("Welcome to Splines. Click into the window to set points, or try Application.Help");

/** Icon of the installed app: the saucer on its path. */
function icon(): string {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#1c2a4a";
  g.beginPath();
  g.roundRect(8, 8, 240, 240, 52);
  g.fill();
  g.strokeStyle = "#6f9dff";
  g.lineWidth = 10;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(36, 204);
  g.bezierCurveTo(90, 90, 150, 250, 220, 170);
  g.stroke();
  g.imageSmoothingEnabled = false;
  g.shadowColor = "#fff";
  g.shadowBlur = 8;
  g.drawImage(saucer, 56, 40, 144, 144);
  return cv.toDataURL("image/png");
}

(async () => {
  const claude = (window as any).claude;
  if (!claude?.use) return;
  downloads = await claude.use("downloads");
  const desktop = await claude.use("desktop");
  if (!desktop?.Menu) return;
  await saucer.decode().catch(() => {});
  desktop.app?.dock.setIcon(icon()).catch(() => {});
  const item = (label: string, line: string, accelerator?: string) => ({ label, accelerator, click: () => run(line) });
  // Entries with a key in the label are handled by the page itself; an accelerator would run them twice.
  desktop.Menu.setApplicationMenu([
    { label: "Datei", submenu: [
      item("Neues Fenster", "Window.New", "CmdOrCtrl+N"),
      item("Öffnen … (⌘O)", "File.Open"),
      item("Speichern (⌘S)", "File.Save"),
      item("Spline als Skript speichern", "File.SaveScript"),
      item("Als PNG exportieren", "File.ExportPng"),
      item("Als SVG exportieren", "File.ExportSvg"),
      item("Als GIF exportieren", "File.ExportGif"),
      { type: "separator" },
      item("Skript ausführen …", "Script.Run"),
    ] },
    { role: "editMenu" },
    { label: "Spline", submenu: [
      { label: "Alle Punkte auswählen", click: () => run("Spline.SelectAll") },
      item("Rückgängig (⌘Z)", "Edit.Undo"),
      item("Wiederholen (Umschalt+⌘Z)", "Edit.Redo"),
      { type: "separator" },
      item("Schiff hinzufügen", "Ship.Add"),
      item("Schiff entfernen", "Ship.Remove"),
      item("Fliegen", "Ship.Fly"),
      item("Stopp", "Ship.Stop"),
    ] },
    { label: "Ansicht", submenu: [
      item("Fenster anordnen", "Window.Arrange", "CmdOrCtrl+9"),
      { label: "Konsole ein/aus", accelerator: "CmdOrCtrl+Shift+R", click: toggleConsole },
      { label: "Bahn im Flug ein/aus", click: () => run(`Window.ShowSpline ${active?.showPath === false ? "On" : "Off"}`) },
      { label: "Koordinatensystem ein/aus", click: () => run(`Window.Axes ${active?.axes ? "Off" : "On"}`) },
      { label: "Sternenhimmel ein/aus", click: () => run(`Window.Stars ${active?.stars ? "Off" : "On"}`) },
      { label: "Krümmung ein/aus", click: () => run(`Window.Curvature ${active?.curvature ? "Off" : "On"}`) },
      { label: "De Casteljau ein/aus", click: () => run(`Window.Casteljau ${active?.casteljau ? "Off" : "On"}`) },
      { label: "Dunkel ein/aus", click: () => run("Application.Dark") },
      { label: "Vergleich ein/aus", click: () => run(`Window.Overlay ${active?.overlay ? "Off" : "On"}`) },
      { label: "Modern look ein/aus", click: () => run(`Application.ModernLook ${$<HTMLInputElement>("cModern").checked ? "Off" : "On"}`) },
    ] },
  ]).catch(() => {});
})();

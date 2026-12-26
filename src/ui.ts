import * as c from "./core/index.ts";
import saucerUrl from "./assets/saucer.png";

type Drag = { kind: "point" | "handle"; n: number; sign: number; base: c.Doc; preview: c.Doc };
type Win = {
  no: number;
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  title: HTMLElement;
  history: c.History;
  selected: number | null; // id of the selected point
  drag: Drag | null;
  /** Prepared for several ships; for now a window has at most one. */
  ships: c.Ship[];
  speed: number;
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

const say = (text: string) => { $("status").textContent = text; };
const shown = (w: Win) => w.drag?.preview ?? w.history.doc;
const activeOf = (doc: c.Doc) => (doc.active === null ? undefined : c.findSpline(doc, doc.active));

function draw(w: Win): void {
  const cv = w.canvas;
  const dpr = window.devicePixelRatio || 1;
  const width = cv.clientWidth, height = cv.clientHeight;
  const pw = Math.round(width * dpr), ph = Math.round(height * dpr);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, width, height);
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) => css.getPropertyValue(name).trim();
  const doc = shown(w);

  for (const s of doc.splines) {
    const on = s.name === doc.active;
    const { curve } = pathOf(s);
    g.globalAlpha = on ? 1 : 0.45;
    g.strokeStyle = color("--curve");
    g.lineWidth = 2;
    g.beginPath();
    curve.forEach(([a, b, d, e], i) => {
      if (i === 0) g.moveTo(a.x, a.y);
      g.bezierCurveTo(b.x, b.y, d.x, d.y, e.x, e.y);
    });
    g.stroke();
    if (!on) continue;
    s.points.forEach((p, i) => {
      if (s.type === "bezier" && s.points.length > 1) {
        const h = c.handleOf(s, i);
        g.strokeStyle = g.fillStyle = color("--handle");
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(p.x - h.x, p.y - h.y);
        g.lineTo(p.x + h.x, p.y + h.y);
        g.stroke();
        for (const k of [-1, 1]) g.fillRect(p.x + k * h.x - 3, p.y + k * h.y - 3, 6, 6);
      }
      g.fillStyle = color("--point");
      g.beginPath();
      g.arc(p.x, p.y, p.id === w.selected ? 7 : 5, 0, 7);
      g.fill();
      g.fillStyle = color("--ink");
      g.font = "11px system-ui, sans-serif";
      g.fillText(String(i + 1), p.x + 8, p.y - 6);
    });
  }
  g.globalAlpha = 1;
  drawShips(g, w, doc, color("--halo"));
}

function drawShips(g: CanvasRenderingContext2D, w: Win, doc: c.Doc, halo: string): void {
  if (!saucer.complete) return;
  for (const ship of w.ships) {
    const s = c.findSpline(doc, ship.spline);
    if (!s || s.points.length < 2) continue;
    const { curve, table } = pathOf(s);
    const at = ship.length > 0 ? (ship.s * table.length) / ship.length : ship.s;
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
    g.drawImage(saucer, -16, -16, 32, 32);
    g.restore();
  }
}

/** One ticker for all windows. Long pauses (hidden tab) are not caught up. */
let frame = 0;
let lastTime = 0;
function tick(time: number): void {
  const seconds = lastTime ? Math.min(0.1, (time - lastTime) / 1000) : 0;
  lastTime = time;
  let flying = false;
  for (const w of wins) {
    if (!w.ships.some((s) => s.flying)) continue;
    const doc = shown(w);
    w.ships = w.ships.map((ship) => {
      const s = c.findSpline(doc, ship.spline);
      if (!s) return { ...ship, flying: false };
      return c.advance(ship, s.points.length < 2 ? 0 : pathOf(s).table.length, w.speed, seconds);
    });
    flying ||= w.ships.some((s) => s.flying);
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
  $<HTMLButtonElement>("bDelete").disabled = !s?.points.some((p) => p.id === active?.selected);
  $<HTMLButtonElement>("bUndo").disabled = !active?.history.canUndo;
  $<HTMLButtonElement>("bRedo").disabled = !active?.history.canRedo;
  const flying = !!active?.ships.some((x) => x.flying);
  $<HTMLButtonElement>("bFly").textContent = flying ? "Stopp" : "Fliegen";
  $<HTMLButtonElement>("bFly").disabled = !flying && (s?.points.length ?? 0) < 2;
  const speed = $<HTMLInputElement>("iSpeed");
  if (document.activeElement !== speed) speed.value = String(active?.speed ?? c.DEFAULT_SPEED);
}

function refresh(): void {
  for (const w of wins) {
    const s = activeOf(shown(w));
    w.title.textContent = `Fenster ${w.no}` + (s ? ` · ${s.name} (${s.points.length})` : "");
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
  return { x: Math.round(e.clientX - r.left), y: Math.round(e.clientY - r.top) };
};
const hit = (a: c.Vec, x: number, y: number) => Math.hypot(a.x - x, a.y - y) <= 9;

function pointerDown(w: Win, e: PointerEvent): void {
  if (e.button !== 0) return;
  focus(w);
  const at = local(w, e);
  const doc = w.history.doc;
  const s = activeOf(doc);
  const start = (kind: Drag["kind"], n: number, sign = 1) => {
    w.drag = { kind, n, sign, base: doc, preview: doc };
    w.canvas.setPointerCapture(e.pointerId);
  };
  if (s) {
    const i = s.points.findIndex((p) => hit(at, p.x, p.y));
    if (i >= 0) {
      w.selected = s.points[i].id;
      start("point", i + 1);
      return refresh();
    }
    if (s.type === "bezier" && s.points.length > 1) {
      for (let k = 0; k < s.points.length; k++) {
        const h = c.handleOf(s, k), p = s.points[k];
        for (const sign of [1, -1]) {
          if (hit(at, p.x + sign * h.x, p.y + sign * h.y)) return start("handle", k + 1, sign);
        }
      }
    }
  }
  // Empty space: append a point, creating the first spline when there is none.
  let next = doc;
  if (!s) next = c.newSpline(next, c.freeName(next), $<HTMLSelectElement>("sType").value === "Bezier" ? "bezier" : "catmullrom");
  w.selected = next.nextId;
  next = c.addPoint(next, at.x, at.y);
  w.history.commit(next);
  refresh();
}

function pointerMove(w: Win, e: PointerEvent): void {
  const at = local(w, e);
  say(`x ${at.x}  y ${at.y}`);
  const d = w.drag;
  if (!d) return;
  const p = c.activeSpline(d.base).points[d.n - 1];
  if (d.kind === "point") {
    d.preview = at.x === p.x && at.y === p.y ? d.base : c.movePoint(d.base, d.n, at.x, at.y);
  } else {
    d.preview = c.setHandle(d.base, d.n, { x: d.sign * (at.x - p.x), y: d.sign * (at.y - p.y) });
  }
  draw(w);
}

function pointerUp(w: Win): void {
  if (!w.drag) return;
  w.history.commit(w.drag.preview);
  w.drag = null;
  refresh();
}

function openWindow(): Win {
  const no = ++counter;
  const el = document.createElement("section");
  el.className = "win";
  const step = (no - 1) % 6;
  el.style.cssText = `left:${16 + step * 36}px;top:${14 + step * 30}px;width:min(560px, 90%);height:min(380px, 80%)`;
  el.innerHTML = `<div class="wh"><b></b><button type="button" title="Fenster schließen">×</button></div><canvas></canvas>`;
  const head = el.querySelector<HTMLElement>(".wh")!;
  const close = head.querySelector("button")!;
  const w: Win = { no, el, canvas: el.querySelector("canvas")!, title: head.querySelector("b")!, history: new c.History(), selected: null, drag: null, ships: [], speed: c.DEFAULT_SPEED };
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

  // Nothing can be saved yet, so a window with content asks once more.
  let armed = 0;
  close.addEventListener("click", () => {
    if (w.history.doc.splines.length && !armed) {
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
    if (w) draw(w);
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

const app: c.App = {
  history: () => (active ?? openWindow()).history,
  newWindow: () => `Fenster ${openWindow().no} opened.`,
  selectWindow: (n) => {
    const w = wins.find((x) => x.no === n);
    if (!w) throw new Error(`No window ${n}. Open: ${wins.map((x) => x.no).join(", ") || "none"}`);
    focus(w);
    return `Window ${n} is current.`;
  },
  clearLog: () => log.replaceChildren(),
  fly: () => {
    const w = active ?? openWindow();
    const s = c.activeSpline(w.history.doc);
    if (s.points.length < 2) throw new Error("The ship needs a path of at least two points.");
    const old = w.ships.find((x) => x.spline === s.name);
    w.ships = [old ? { ...old, flying: true } : c.newShip(s.name)];
    startTicker();
    return `The ship flies on ${s.name}.`;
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
  const all = text.split(/\r?\n/);
  for (let i = 0; i < all.length; i++) {
    if (!submit(all[i])) {
      print(`Stopped at line ${i + 1}.`, "err");
      break;
    }
  }
});

$("bFly").addEventListener("click", () => run(active?.ships.some((x) => x.flying) ? "Ship.Stop" : "Ship.Fly"));
$("iSpeed").addEventListener("change", () => {
  const input = $<HTMLInputElement>("iSpeed");
  run(`Ship.SetSpeed ${input.value || 0}`);
  input.value = String(active?.speed ?? c.DEFAULT_SPEED);
});
$("sSample").addEventListener("change", () => {
  const select = $<HTMLSelectElement>("sSample");
  if (select.value) run(`Spline.Sample ${select.value}`);
  select.value = "";
});
$("bWindow").addEventListener("click", () => run("Window.New"));
$("bSpline").addEventListener("click", () => {
  const doc = app.history().doc;
  run(`Spline.New ${c.freeName(doc)} ${$<HTMLSelectElement>("sType").value}`);
});
$("sSpline").addEventListener("change", () => run(`Spline.Select ${$<HTMLSelectElement>("sSpline").value}`));
$("cClosed").addEventListener("change", () => run($<HTMLInputElement>("cClosed").checked ? "Spline.Close" : "Spline.Open"));
function deleteSelected(): void {
  if (!active) return;
  const n = (activeOf(active.history.doc)?.points.findIndex((p) => p.id === active!.selected) ?? -1) + 1;
  if (n > 0) run(`Spline.DeletePoint ${n}`);
}
$("bDelete").addEventListener("click", deleteSelected);
$("bUndo").addEventListener("click", () => run("Edit.Undo"));
$("bRedo").addEventListener("click", () => run("Edit.Redo"));
$("bConsole").addEventListener("click", () => {
  const panel = $("console");
  panel.hidden = !panel.hidden;
  if (!panel.hidden) cmd.focus();
});

document.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).matches("input[type=text], input[type=number], select")) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    run(e.shiftKey ? "Edit.Redo" : "Edit.Undo");
  } else if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    deleteSelected();
  }
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", refresh);

openWindow();
print("Welcome to Splines. Click into the window to set points, or try Application.Help");

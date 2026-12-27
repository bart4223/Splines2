// The splines of a document as an SVG picture: the curves and their control points.

import { segments } from "./geometry.ts";
import type { Doc } from "./document.ts";

export type SvgColors = { background: string; curve: string; point: string; ink: string };

const n = (value: number) => String(Math.round(value * 100) / 100);
const attr = (text: string) => text.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

export function toSvg(doc: Doc, colors: SvgColors, margin = 20): string {
  const curves = doc.splines.map((s) => segments(s));
  // Every Bézier curve lies inside the hull of its control points, so these give a safe frame.
  const all = [...doc.splines.flatMap((s) => s.points), ...curves.flat(2)];
  if (!all.length) throw new Error("There is nothing to export yet.");
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const left = Math.floor(Math.min(...xs) - margin), top = Math.floor(Math.min(...ys) - margin);
  const width = Math.ceil(Math.max(...xs) + margin) - left, height = Math.ceil(Math.max(...ys) + margin) - top;
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}">`,
    `  <rect x="${left}" y="${top}" width="${width}" height="${height}" fill="${attr(colors.background)}"/>`,
  ];
  doc.splines.forEach((s, i) => {
    out.push(`  <g>`, `    <title>${attr(s.name)}</title>`);
    const curve = curves[i];
    if (curve.length) {
      const d = curve.map(([, b, c, e]) => `C ${n(b.x)} ${n(b.y)} ${n(c.x)} ${n(c.y)} ${n(e.x)} ${n(e.y)}`).join(" ");
      out.push(`    <path d="M ${n(curve[0][0].x)} ${n(curve[0][0].y)} ${d}" fill="none" stroke="${attr(colors.curve)}" stroke-width="2"/>`);
    }
    for (const p of s.points) out.push(`    <circle cx="${n(p.x)}" cy="${n(p.y)}" r="5" fill="${attr(colors.point)}"/>`);
    out.push(`  </g>`);
  });
  out.push("</svg>");
  return out.join("\n") + "\n";
}

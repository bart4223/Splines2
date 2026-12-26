// Bundles src/ui.ts into one script and inlines it into src/page.html -> dist/Splines.html
import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";

const result = await build({
  entryPoints: ["src/ui.ts"],
  bundle: true,
  format: "iife",
  target: "es2022",
  charset: "utf8",
  loader: { ".png": "dataurl" },
  write: false,
});

const script = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const page = await readFile("src/page.html", "utf8");
if (!page.includes("<!--SCRIPT-->")) throw new Error("src/page.html has no <!--SCRIPT--> marker");
await mkdir("dist", { recursive: true });
await writeFile("dist/Splines.html", page.replace("<!--SCRIPT-->", () => `<script>\n${script}</script>`));
console.log("dist/Splines.html written");

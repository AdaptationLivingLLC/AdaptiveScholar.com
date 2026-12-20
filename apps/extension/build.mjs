import { build, context } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const root = path.dirname(fileURLToPath(import.meta.url));
const outdir = path.join(root, "dist");
const watch = process.argv.includes("--watch");

fs.rmSync(outdir, { recursive: true, force: true });
fs.mkdirSync(path.join(outdir, "content"), { recursive: true });
fs.mkdirSync(path.join(outdir, "popup"), { recursive: true });
fs.mkdirSync(path.join(outdir, "sidepanel"), { recursive: true });
fs.mkdirSync(path.join(outdir, "icons"), { recursive: true });

const entries = [
  { in: "src/background/index.ts", out: "background" },
  { in: "src/content/index.ts", out: "content/content" },
  { in: "src/popup/popup.ts", out: "popup/popup" },
  { in: "src/sidepanel/sidepanel.ts", out: "sidepanel/sidepanel" },
];

const options = {
  entryPoints: entries.map((e) => ({ in: path.join(root, e.in), out: e.out })),
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["chrome116"],
  outdir,
  sourcemap: false,
  logLevel: "info",
  define: { "process.env.NODE_ENV": '"production"' },
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("watching extension sources…");
} else {
  await build(options);
}

// Static files
function copy(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, src), dest);
}
copy("manifest.json", path.join(outdir, "manifest.json"));
copy("src/popup/popup.html", path.join(outdir, "popup.html"));
copy("src/sidepanel/sidepanel.html", path.join(outdir, "sidepanel.html"));
copy("src/popup/popup.css", path.join(outdir, "popup/popup.css"));
copy("src/sidepanel/sidepanel.css", path.join(outdir, "sidepanel/sidepanel.css"));

// Rewrite HTML asset paths
for (const page of [
  { html: "popup.html", js: "popup/popup.js", css: "popup/popup.css" },
  { html: "sidepanel.html", js: "sidepanel/sidepanel.js", css: "sidepanel/sidepanel.css" },
]) {
  let html = fs.readFileSync(path.join(outdir, page.html), "utf8");
  html = html.replace("__JS__", page.js).replace("__CSS__", page.css);
  fs.writeFileSync(path.join(outdir, page.html), html);
}

// ---------- Icons: Adaptive AI "A" mark with red gradient (from assets/icon.svg) ----------
const iconSvg = fs.readFileSync(path.join(root, "assets", "icon.svg"), "utf8");
for (const size of [16, 32, 48, 128, 256]) {
  const resvg = new Resvg(iconSvg, {
    fitTo: { mode: "width", value: size },
    background: "rgba(0,0,0,0)",
  });
  const png = resvg.render().asPng();
  fs.writeFileSync(path.join(outdir, "icons", `icon${size}.png`), png);
}
// Also keep a 512 store-ready copy alongside the source SVG for future Chrome Web Store listings.
fs.writeFileSync(path.join(root, "assets", "icon-512.png"), new Resvg(iconSvg, { fitTo: { mode: "width", value: 512 } }).render().asPng());

console.log("extension built →", outdir);

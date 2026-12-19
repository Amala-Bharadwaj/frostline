import { chromium } from "file:///C:/Users/amala/hackathons-dec2026/_video/node_modules/playwright/index.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

const ROOT = "C:/Users/amala/hackathons-dec2026/builds/codethecure-winter-hackathon/docs";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".bin": "application/octet-stream", ".png": "image/png", ".svg": "image/svg+xml" };
const server = await new Promise(ok => {
  const s = createServer(async (req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
    try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
    catch { res.writeHead(404); res.end(); }
  }).listen(0, () => ok(s));
});
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
page.on("console", m => console.log("console:", m.text()));
page.on("pageerror", e => console.log("pageerror:", e.message));
const steps = JSON.parse(process.argv[2] || "[]");
await page.goto(base + (process.argv[3] || ""));
for (const s of steps) {
  if (s.wait) await page.waitForTimeout(s.wait);
  if (s.click) await page.click(s.click);
  if (s.fill) await page.fill(s.fill[0], s.fill[1]);
  if (s.select) await page.selectOption(s.select[0], s.select[1]);
  if (s.scroll) await page.locator(s.scroll).first().evaluate(e => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 20));
  if (s.eval) await page.evaluate(s.eval);
  if (s.shot) await page.screenshot({ path: s.shot });
}
await browser.close(); server.close();

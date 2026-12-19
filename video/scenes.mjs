const Z = 1.5;
let pos = [960, 540];

async function cursor(page) {
  await page.evaluate(z => {
    if (document.getElementById("vc")) return;
    const c = document.createElement("div");
    c.id = "vc";
    c.style.cssText = "position:fixed;left:0;top:0;width:22px;height:22px;z-index:9999;pointer-events:none;transition:transform .12s;";
    c.innerHTML = '<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2 L3 18 L7.5 14 L10.5 20.5 L13 19.3 L10 13 L16 13 Z" fill="#17212a" stroke="#fff" stroke-width="1.4"/></svg>';
    document.body.appendChild(c);
    window.__vc = (x, y) => { c.style.left = x / z + "px"; c.style.top = y / z + "px"; };
    window.__vclick = () => { c.style.transform = "scale(0.8)"; setTimeout(() => { c.style.transform = ""; }, 160); };
  }, Z);
  await page.evaluate(([x, y]) => window.__vc(x, y), pos);
}

const ease = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

async function glide(page, x, y, ms = 900) {
  const [x0, y0] = pos, n = Math.max(12, Math.round(ms / 16));
  for (let i = 1; i <= n; i++) {
    const f = ease(i / n), px = x0 + (x - x0) * f, py = y0 + (y - y0) * f;
    await page.mouse.move(px, py);
    await page.evaluate(([a, b]) => window.__vc(a, b), [px, py]);
    await page.waitForTimeout(ms / n);
  }
  pos = [x, y];
}

async function center(page, sel) {
  const b = await page.locator(sel).first().boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
}

async function clickOn(page, sel, ms = 900) {
  const [x, y] = await center(page, sel);
  await glide(page, x, y, ms);
  await page.waitForTimeout(250);
  await page.evaluate(() => window.__vclick());
  await page.mouse.click(x, y);
}

async function scrollTo(page, sel, ms = 1400, offset = 20) {
  await page.evaluate(([s, ms, off]) => new Promise(done => {
    const el = s ? document.querySelector(s) : null;
    const y0 = scrollY, y1 = el ? el.getBoundingClientRect().top + scrollY - off : 0, t0 = performance.now();
    const e = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    (function step(now) {
      const f = Math.min(1, (now - t0) / ms);
      scrollTo(0, y0 + (y1 - y0) * e(f));
      f < 1 ? requestAnimationFrame(step) : done();
    })(t0);
  }), [sel, ms, offset]);
}

async function dragSlider(page, to, ms = 1600) {
  const b = await page.locator("#comfort").boundingBox();
  const cur = +(await page.locator("#comfort").inputValue());
  const xAt = v => b.x + 8 + (b.width - 16) * (v - 10) / 50, y = b.y + b.height / 2;
  await glide(page, xAt(cur), y, 700);
  await page.evaluate(() => window.__vclick());
  const n = Math.round(ms / 40);
  for (let i = 1; i <= n; i++) {
    const v = Math.round(cur + (to - cur) * ease(i / n)), x = xAt(v);
    await page.evaluate(([a, c, v]) => {
      window.__vc(a, c);
      const r = document.querySelector("#comfort");
      if (+r.value !== v) { r.value = v; r.dispatchEvent(new Event("input")); }
    }, [x, y, v]);
    await page.waitForTimeout(40);
  }
  pos = [xAt(to), y];
}

const dayCard = n => `.day:nth-child(${n})`;

export default {
  title: "Frostline",
  root: "../docs",
  path: "index.html",
  settle: 2500,
  scenes: [
    {
      seconds: 12,
      say: "The FDA label for oxaliplatin, the drug at the center of most colon cancer chemotherapy, warns that cold air, cold drinks and cold metal can set off nerve pain within hours of every dose. In winter, that is every time you step outside.",
      action: async page => { await cursor(page); await glide(page, 700, 420, 2500); },
    },
    {
      seconds: 16,
      say: "This is Frostline, a winter calendar for people on chemo and the family helping them. You pick your regimen, the date of your last infusion and your town. Here is a patient on FOLFOX in Columbus, Ohio, whose last infusion was four days ago.",
      action: async page => {
        await glide(page, ...(await center(page, "#regimen")), 1200);
        await page.waitForTimeout(1200);
        await glide(page, ...(await center(page, "#town")), 1200);
        await page.waitForTimeout(1200);
        await clickOn(page, "#example", 1200);
        await page.waitForSelector("#result:not([hidden])", { timeout: 20000 });
      },
    },
    {
      seconds: 20,
      say: "In about two seconds it joins three public sources. The line is the real sixteen-day forecast for Columbus. The blue band is the window the FDA label gives for cold-triggered symptoms after the next dose, and frost days are where that window meets weather below the patient's own comfort line. Drag the line and the calendar updates.",
      action: async page => {
        await glide(page, ...(await center(page, "#ribbon")), 1400);
        await page.waitForTimeout(2500);
        await dragSlider(page, 42, 1800);
        await page.waitForTimeout(1500);
        await dragSlider(page, 32, 1500);
      },
    },
    {
      seconds: 20,
      say: "The red days are the second winter danger. The CDC says white cells usually bottom out seven to twelve days after chemo, and for this patient that lands on Christmas week, while the CDC rates Ohio's respiratory illness High. Each day lists the CDC's own steps, including the 100.4 degree fever rule, with a link to the source.",
      action: async page => {
        await scrollTo(page, ".cal-and-detail", 1400);
        await page.waitForTimeout(400);
        await clickOn(page, dayCard(7), 1300);
        await page.waitForTimeout(2500);
        await glide(page, ...(await center(page, ".blk.shield ul")), 1500);
      },
    },
    {
      seconds: 14,
      say: "Click a frost day and you get the label's own instructions, word for word: cover your skin, don't breathe deeply in cold air, wear gloves for cold objects, and no iced drinks.",
      action: async page => {
        await clickOn(page, dayCard(12), 1400);
        await page.waitForTimeout(2000);
        await glide(page, ...(await center(page, ".blk.cold ul")), 1400);
      },
    },
    {
      seconds: 16,
      say: "Below is Ohio's weekly share of emergency visits for respiratory illness, live from the CDC. CDC numbers run about two weeks behind, so the dashed line projects the weeks that are not published yet, and the shaded columns are this patient's low white-cell weeks.",
      action: async page => {
        await scrollTo(page, ".resp", 1600);
        await page.waitForTimeout(500);
        await glide(page, ...(await center(page, "#respChart .now")), 1600);
      },
    },
    {
      seconds: 22,
      say: "For technical execution, I checked that outlook against the CDC's actual ratings on 1,832 state-weeks. This season, several states turned High in November, and Frostline caught 15 of 24 High weeks, against 10 for the usual December to February rule. Last season, which peaked right on schedule, the calendar rule caught more, so the tool always shows the CDC's real rating when one exists.",
      action: async page => {
        await scrollTo(page, null, 1000);
        await clickOn(page, '[data-tab="accuracy"]', 1300);
        await page.waitForTimeout(1500);
        await glide(page, ...(await center(page, ".acc-card:nth-child(2) .acc-row.frostline")), 1500);
        await page.waitForTimeout(4000);
        await glide(page, ...(await center(page, ".acc-card:nth-child(1) .acc-row.calendar")), 1500);
      },
    },
    {
      seconds: 16,
      say: "On pain point and category fit: this is patient experience and support for the two ways winter hurts people in treatment. On feasibility: it is free, needs no login, stores nothing, and runs on public FDA, CDC and weather data that updates itself.",
      action: async page => {
        await clickOn(page, '[data-tab="sources"]', 1300);
        await page.waitForTimeout(2000);
        await glide(page, ...(await center(page, ".src-list article:nth-child(1)")), 1500);
      },
    },
    {
      seconds: 12,
      say: "One limitation: the low-count days come from label averages, so the patient's own care team still knows their exact days. Frostline helps them plan around winter; it never diagnoses.",
      action: async page => {
        await clickOn(page, '[data-tab="plan"]', 1300);
        await page.waitForTimeout(800);
        await glide(page, 960, 700, 1500);
      },
    },
    {
      seconds: 7,
      say: "Frostline is live and free at amala-bharadwaj.github.io/frostline, and the code is on GitHub.",
      action: async page => { await scrollTo(page, null, 800); },
    },
  ],
};

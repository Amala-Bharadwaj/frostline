const $ = s => document.querySelector(s);
const load = f => fetch(`data/${f}`).then(r => r.json());
const [labels, thresholds, snapshot, backtest, btRows] = await Promise.all(
  ["labels.json", "thresholds.json", "ari_snapshot.json", "backtest.json", "backtest_rows.json"].map(load));

const CDC = {
  nadir: { text: "Neutropenia often occurs between 7 and 12 days after you receive chemotherapy.", url: "https://www.cdc.gov/cancer-preventing-infections/patients/neutropenia.html", who: "CDC, Preventing Infections in Cancer Patients" },
  fever: { text: "Call your doctor right away if you have a temperature of 100.4\u00baF (38\u00baC) or higher.", url: "https://www.cdc.gov/cancer-preventing-infections/patients/index.html", who: "CDC, Information for Patients Who Are Getting Chemotherapy" },
  hands: { text: "Wash your hands often.", url: "https://www.cdc.gov/cancer-preventing-infections/patients/index.html", who: "CDC, Information for Patients Who Are Getting Chemotherapy" },
  extra: { text: "If you are, or if you spend time with someone, at higher risk for getting very sick, these prevention strategies are especially important. Additional strategies include wearing masks and physical distancing.", url: "https://www.cdc.gov/respiratory-viruses/prevention/index.html", who: "CDC, Preventing Respiratory Illnesses" },
  household: { text: "It is also important for people who live with or care for cancer patients to be vaccinated against seasonal flu.", url: "https://www.cdc.gov/flu/highrisk/cancer.htm", who: "CDC, Flu and People with Cancer" },
  shot: { text: "Injectable influenza vaccines (or flu shots) are recommended for use in people with cancer and other health conditions.", url: "https://www.cdc.gov/flu/highrisk/cancer.htm", who: "CDC, Flu and People with Cancer" },
};
CDC.nadir.text = CDC.nadir.text.replace("\u00ba", "\u00b0");
CDC.fever.text = CDC.fever.text.replaceAll("\u00ba", "\u00b0");

const REGIMENS = [
  { id: "folfox", name: "FOLFOX (oxaliplatin, fluorouracil)", drugs: ["oxaliplatin"], cycle: 14 },
  { id: "capox", name: "CAPOX (oxaliplatin, capecitabine)", drugs: ["oxaliplatin"], cycle: 21 },
  { id: "ac", name: "AC (doxorubicin, cyclophosphamide)", drugs: ["doxorubicin", "cyclophosphamide"], cycle: 21 },
  { id: "tc", name: "TC (docetaxel, cyclophosphamide)", drugs: ["docetaxel", "cyclophosphamide"], cycle: 21 },
  { id: "cp", name: "Carboplatin and paclitaxel", drugs: ["carboplatin", "paclitaxel"], cycle: 21 },
  { id: "doce", name: "Docetaxel alone", drugs: ["docetaxel"], cycle: 21 },
  { id: "pacl", name: "Paclitaxel alone", drugs: ["paclitaxel"], cycle: 21 },
  { id: "doxo", name: "Doxorubicin alone", drugs: ["doxorubicin"], cycle: 21 },
];
const MEDIAN_ONLY = new Set(["docetaxel", "paclitaxel", "carboplatin"]);
const LEVELS = ["Very Low", "Low", "Moderate", "High", "Very High"];
const DAY = 86400000;
const iso = d => d.toISOString().slice(0, 10);
const parse = s => new Date(s + "T12:00:00Z");
const fmt = (d, o = { weekday: "short", month: "short", day: "numeric" }) => d.toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
const svg = (tag, attrs = {}, text) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
};

const sel = $("#regimen");
REGIMENS.forEach(r => sel.add(new Option(r.name, r.id)));
sel.addEventListener("change", () => { $("#cycle").value = REGIMENS.find(r => r.id === sel.value).cycle; });
$("#cycle").value = REGIMENS[0].cycle;
$("#comfort").addEventListener("input", e => { $("#comfortOut").textContent = e.target.value; if (state) render(); });

document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll(".tabs button").forEach(x => x.setAttribute("aria-selected", x === b));
  document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === b.dataset.tab));
}));

function today() {
  const n = new Date();
  return parse(iso(new Date(n.getTime() - n.getTimezoneOffset() * 60000)));
}

$("#example").addEventListener("click", () => {
  sel.value = "folfox";
  $("#cycle").value = 14;
  $("#infusion").value = iso(new Date(today().getTime() - 4 * DAY));
  $("#town").value = "Columbus, Ohio";
  $("#form").requestSubmit();
});

async function geocode(q) {
  const [name, region] = q.split(",").map(s => s.trim());
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&countryCode=US&language=en`).then(r => r.json());
  const hits = (r.results || []).filter(h => h.admin1 && snapshot[h.admin1]);
  const match = region ? hits.find(h => h.admin1.toLowerCase().startsWith(region.toLowerCase()) || abbr(h.admin1) === region.toUpperCase()) : null;
  return match || hits[0];
}

const ABBR = { Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT", Delaware: "DE", "District of Columbia": "DC", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY" };
const abbr = s => ABBR[s];

async function forecast(lat, lon) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_min,temperature_2m_max,apparent_temperature_min,wind_speed_10m_max&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=16`;
  const d = (await fetch(u).then(r => r.json())).daily;
  return d.time.map((t, i) => ({ date: t, lo: d.temperature_2m_min[i], hi: d.temperature_2m_max[i], feels: d.apparent_temperature_min[i], wind: d.wind_speed_10m_max[i] }));
}

async function respiratory(stateName) {
  try {
    const u = `https://data.cdc.gov/resource/f3zz-zga5.json?geography=${encodeURIComponent(stateName)}&$order=week_end&$limit=500`;
    const rows = await fetch(u).then(r => r.json());
    const weeks = rows.filter(r => r.label !== "Data Unavailable" && r.percent_visits_ari).map(r => [r.week_end.slice(0, 10), +r.percent_visits_ari, r.label]);
    if (weeks.length) return { weeks, live: true };
  } catch {}
  return { weeks: snapshot[stateName], live: false };
}

function outlook(weeks, stateName) {
  const y = weeks.slice(-3).map(w => Math.log(w[1]));
  const n = y.length, mx = (n - 1) / 2, my = y.reduce((a, b) => a + b) / n;
  let slope = y.reduce((s, v, i) => s + (i - mx) * (v - my), 0) / y.reduce((s, _, i) => s + (i - mx) ** 2, 0);
  slope = Math.max(-0.25, Math.min(0.25, slope));
  const thr = thresholds.by_state[stateName] ?? thresholds.pooled;
  const last = parse(weeks.at(-1)[0]);
  const ahead = [];
  for (let k = 1; k <= 5; k++) {
    const pct = Math.exp(y.at(-1) + slope * k);
    ahead.push({ week_end: iso(new Date(last.getTime() + 7 * k * DAY)), pct, high: pct >= thr });
  }
  return { slope, thr, ahead, latest: weeks.at(-1) };
}

const weekEnding = d => iso(new Date(d.getTime() + ((6 - d.getUTCDay()) % 7) * DAY));

function windows(reg) {
  const drugs = reg.drugs.map(d => ({ d, ...labels[d] }));
  const cold = drugs.find(x => x.cold);
  const nadir = drugs.map(x => ({ drug: x.d, from: x.window[0], to: x.window[1], quote: x.nadir_quote, url: x.dailymed, cdc: !x.nadir_quote }));
  return { cold, nadir };
}

function plan(reg, infusion, cycle, days, resp, comfort) {
  const { cold, nadir } = windows(reg);
  const infusions = [];
  for (let k = -3; k <= 3; k++) infusions.push(new Date(infusion.getTime() + k * cycle * DAY));
  const look = outlook(resp.weeks, state.place.admin1);
  return days.map(f => {
    const d = parse(f.date);
    const since = infusions.map(i => Math.round((d - i) / DAY)).filter(x => x >= 0);
    const coldDay = cold && since.find(x => x >= cold.cold[0] && x <= cold.cold[1]);
    const peak = cold && since.some(x => x >= cold.cold_peak[0] && x <= cold.cold_peak[1]);
    const hits = nadir.filter(w => since.some(x => x >= w.from && x <= w.to));
    const wk = weekEnding(d);
    const known = resp.weeks.find(w => w[0] === wk);
    const ahead = look.ahead.find(a => a.week_end === wk);
    const respHigh = known ? LEVELS.indexOf(known[2]) >= 3 : ahead ? ahead.high : LEVELS.indexOf(look.latest[2]) >= 3;
    return {
      ...f, d, infusion: since.includes(0), dayN: Math.min(...since),
      coldWindow: coldDay !== undefined && coldDay !== false, peak,
      frost: peak && f.feels <= comfort,
      nadir: hits, respHigh, respSource: known ? `CDC rating ${known[2]}` : ahead ? `Frostline outlook ${ahead.high ? "High" : "below High"} (${ahead.pct.toFixed(1)}% of ER visits)` : `latest CDC rating ${look.latest[2]}`,
    };
  });
}

let state = null;

$("#form").addEventListener("submit", async e => {
  e.preventDefault();
  const status = $("#status");
  status.textContent = "Finding your town...";
  try {
    const place = await geocode($("#town").value);
    if (!place) { status.textContent = "I could not find that US town. Try the form City, State."; return; }
    status.textContent = `Getting the forecast for ${place.name}, ${place.admin1} and the CDC data for ${place.admin1}...`;
    const [days, resp] = await Promise.all([forecast(place.latitude, place.longitude), respiratory(place.admin1)]);
    state = { place, days, resp, reg: REGIMENS.find(r => r.id === sel.value), infusion: parse($("#infusion").value), cycle: +$("#cycle").value };
    status.textContent = `${place.name}, ${place.admin1}. Forecast from Open-Meteo, issued today. CDC data ${resp.live ? "loaded live from data.cdc.gov" : "from the saved copy (live CDC request failed)"}, latest week ending ${fmt(parse(resp.weeks.at(-1)[0]), { month: "long", day: "numeric", year: "numeric" })}.`;
    render();
  } catch (err) {
    status.textContent = "Something went wrong reaching the forecast or CDC service. Check your connection and try again.";
    console.error(err);
  }
});

let picked = 0;

function render() {
  const comfort = +$("#comfort").value;
  state.plan = plan(state.reg, state.infusion, state.cycle, state.days, state.resp, comfort);
  $("#result").hidden = false;
  const p = state.plan;
  const frost = p.filter(x => x.frost).length, shield = p.filter(x => x.nadir.length && x.respHigh).length, guard = p.filter(x => x.nadir.length).length;
  const cold = state.reg.drugs.includes("oxaliplatin");
  $("#headline").innerHTML = `<div class="big"><b>${frost}</b><span>frost day${frost === 1 ? "" : "s"}</span></div>
    <div class="big ember"><b>${shield}</b><span>of ${guard} low white-cell day${guard === 1 ? "" : "s"} fall in a High respiratory week</span></div>
    <p>${cold ? `Your regimen includes oxaliplatin, so cold can trigger nerve symptoms for days after each dose. ` : `Your regimen does not include oxaliplatin, so Frostline shows no cold-sensitive window. `}The next 16 days in ${state.place.name}, ${abbr(state.place.admin1)}, from ${fmt(p[0].d)} to ${fmt(p.at(-1).d)}.</p>`;
  if (picked >= p.length) picked = 0;
  if (!document.querySelector(".day.sel")) picked = Math.max(0, p.findIndex(x => x.frost || (x.nadir.length && x.respHigh)));
  drawRibbon(comfort);
  drawCal();
  drawDetail();
  drawResp();
}

function dayClass(x) {
  if (x.frost) return "frost";
  if (x.nadir.length && x.respHigh) return "shield";
  if (x.nadir.length) return "guard";
  if (x.coldWindow) return "chill";
  return "";
}

function drawRibbon(comfort) {
  const g = $("#ribbon");
  g.replaceChildren();
  const p = state.plan, W = 1000, L = 46, R = 14, cw = (W - L - R) / p.length;
  const temps = p.flatMap(x => [x.feels, x.hi]).concat(comfort);
  const tmin = Math.floor(Math.min(...temps) / 10) * 10 - 5, tmax = Math.ceil(Math.max(...temps) / 10) * 10;
  const ty = t => 30 + (tmax - t) / (tmax - tmin) * 150;
  const defs = svg("defs");
  defs.innerHTML = `<pattern id="frostPat" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#dcefff"/><path d="M9 2v14M3 5l12 8M3 13l12-8" stroke="#9cc9ee" stroke-width="1" fill="none"/></pattern>
    <linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3b38f" stop-opacity=".55"/><stop offset="1" stop-color="#9cc9ee" stop-opacity=".55"/></linearGradient>`;
  g.append(defs);
  p.forEach((x, i) => {
    const x0 = L + i * cw;
    if (x.coldWindow) g.append(svg("rect", { x: x0, y: 22, width: cw, height: 166, fill: x.frost ? "url(#frostPat)" : "#eef6fc", class: "colband" }));
    if (x.nadir.length) g.append(svg("rect", { x: x0 + 2, y: 214, width: cw - 4, height: 26, rx: 5, fill: x.respHigh ? "#c8402e" : "#f1c9b8" }));
    if (x.infusion) {
      g.append(svg("line", { x1: x0 + cw / 2, x2: x0 + cw / 2, y1: 16, y2: 246, stroke: "#18222b", "stroke-width": 1.5, "stroke-dasharray": "3 3" }));
      g.append(svg("text", { x: x0 + cw / 2, y: 12, "text-anchor": "middle", class: "rib-lbl" }, "infusion"));
    }
    const hit = svg("rect", { x: x0, y: 16, width: cw, height: 270, fill: "transparent", class: "hit" });
    hit.addEventListener("click", () => { picked = i; drawCal(); drawDetail(); markRibbon(); });
    g.append(hit);
    g.append(svg("text", { x: x0 + cw / 2, y: 262, "text-anchor": "middle", class: "rib-day" }, fmt(x.d, { weekday: "narrow" })));
    g.append(svg("text", { x: x0 + cw / 2, y: 280, "text-anchor": "middle", class: "rib-date" }, x.d.getUTCDate()));
  });
  for (let t = tmin + 5; t <= tmax; t += 10) {
    g.append(svg("line", { x1: L, x2: W - R, y1: ty(t), y2: ty(t), class: "grid" }));
    g.append(svg("text", { x: L - 8, y: ty(t) + 4, "text-anchor": "end", class: "axis" }, `${t}\u00b0`));
  }
  const band = p.map((x, i) => `${L + (i + .5) * cw},${ty(x.hi)}`).concat(p.map((x, i) => `${L + (i + .5) * cw},${ty(x.lo)}`).reverse());
  g.append(svg("polygon", { points: band.join(" "), fill: "url(#band)" }));
  g.append(svg("line", { x1: L, x2: W - R, y1: ty(comfort), y2: ty(comfort), class: "comfort" }));
  g.append(svg("text", { x: L + 6, y: ty(comfort) - 6, class: "comfort-lbl" }, `your line ${comfort}\u00b0F`));
  g.append(svg("polyline", { points: p.map((x, i) => `${L + (i + .5) * cw},${ty(x.feels)}`).join(" "), class: "feels" }));
  p.forEach((x, i) => g.append(svg("circle", { cx: L + (i + .5) * cw, cy: ty(x.feels), r: x.frost ? 6 : 4, class: x.frost ? "dot frostdot" : "dot" })));
  g.append(svg("text", { x: L, y: 208, class: "rib-lbl" }, "low white-cell window"));
  g.append(svg("rect", { id: "ribSel", x: 0, y: 16, width: cw, height: 272, rx: 6, class: "ribsel" }));
  g.dataset.cw = cw; g.dataset.l = L;
  markRibbon();
}

function markRibbon() {
  const r = $("#ribSel"), g = $("#ribbon");
  r.setAttribute("x", +g.dataset.l + picked * +g.dataset.cw);
}

function drawCal() {
  const c = $("#cal");
  c.replaceChildren();
  state.plan.forEach((x, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `day ${dayClass(x)} ${i === picked ? "sel" : ""}`;
    const tags = [];
    if (x.infusion) tags.push("Infusion");
    if (x.frost) tags.push("Frost day");
    else if (x.coldWindow) tags.push(x.peak ? "Cold-sensitive" : "Cold care");
    if (x.nadir.length) tags.push(x.respHigh ? "Shield day" : "Low counts");
    b.innerHTML = `<span class="dw">${fmt(x.d, { weekday: "short" })}</span><span class="dd">${fmt(x.d, { month: "short", day: "numeric" })}</span>
      <span class="dt">${Math.round(x.feels)}\u00b0<small>feels-like low</small></span><span class="tags">${tags.map(t => `<em>${t}</em>`).join("")}</span>`;
    b.setAttribute("aria-label", `${fmt(x.d, { weekday: "long", month: "long", day: "numeric" })}. Feels-like low ${Math.round(x.feels)} degrees. ${tags.join(", ") || "No flags"}.`);
    b.addEventListener("click", () => { picked = i; drawCal(); drawDetail(); markRibbon(); });
    b.addEventListener("keydown", e => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        picked = Math.max(0, Math.min(state.plan.length - 1, picked + (e.key === "ArrowRight" ? 1 : -1)));
        drawCal(); drawDetail(); markRibbon(); c.children[picked].focus();
      }
    });
    c.append(b);
  });
}

const quote = (q, url, who) => `<blockquote><p>${q}</p><a href="${url}" target="_blank" rel="noopener">${who}</a></blockquote>`;

function drawDetail() {
  const x = state.plan[picked], el = $("#detail"), ox = labels.oxaliplatin;
  const comfort = +$("#comfort").value;
  let h = `<h3>${fmt(x.d, { weekday: "long", month: "long", day: "numeric" })}</h3>
    <p class="meta">Low ${Math.round(x.lo)}\u00b0F, feels like ${Math.round(x.feels)}\u00b0F, high ${Math.round(x.hi)}\u00b0F, wind up to ${Math.round(x.wind)} mph. ${Number.isFinite(x.dayN) ? `Day ${x.dayN} after your last infusion.` : ""}</p>`;
  if (x.coldWindow) {
    h += `<div class="blk cold"><h4>${x.frost ? "Frost day" : "Cold-sensitive window"}</h4>
      <p>${x.frost ? `The forecast feels-like low of ${Math.round(x.feels)}\u00b0F is below your line of ${comfort}\u00b0F, and this is within 2 days of an oxaliplatin dose, when the label says symptoms start.` : x.peak ? `This is within 2 days of an oxaliplatin dose. The air stays above your line today, but cold drinks and cold objects still count.` : `Symptoms can last up to 14 days after an oxaliplatin dose${x.feels <= comfort ? `, and the feels-like low of ${Math.round(x.feels)}\u00b0F is below your line` : ""}. Keep covering up if you still feel them.`}</p>
      <ul>${(x.feels <= comfort ? ox.cold_steps : ox.cold_steps.slice(2)).concat(ox.cold_quotes[2]).map(s => `<li>${s}</li>`).join("")}</ul>
      ${quote(ox.cold_quotes[0], ox.dailymed, "FDA label, oxaliplatin, Warnings and Precautions")}</div>`;
  }
  if (x.nadir.length) {
    h += `<div class="blk ${x.respHigh ? "shield" : "guard"}"><h4>${x.respHigh ? "Shield day" : "Low white-cell window"}</h4>
      <p>Your white cells are likely to be near their lowest. ${abbr(state.place.admin1)} respiratory illness for this week: ${x.respSource}.</p>
      <ul><li>${CDC.fever.text}</li><li>${CDC.hands.text}</li>${x.respHigh ? `<li>${CDC.extra.text}</li>` : ""}<li>${CDC.household.text}</li></ul>
      ${x.nadir.map(w => w.cdc ? quote(CDC.nadir.text, CDC.nadir.url, CDC.nadir.who) : quote(w.quote, w.url, `FDA label, ${w.drug}`)).join("")}
      ${x.nadir.some(w => MEDIAN_ONLY.has(w.drug)) ?`<p class="fine">The label gives a single median day; Frostline marks 2 days either side of it. Your care team knows your exact low-count days.</p>` : ""}</div>`;
  }
  if (!x.coldWindow && !x.nadir.length) h += `<div class="blk calm"><h4>No flags</h4><p>Outside your cold-sensitive and low white-cell windows on this schedule. ${x.infusion ? "Infusion day: the oxaliplatin label also advises covering yourself with a blanket during the infusion." : ""}</p></div>`;
  el.innerHTML = h;
}

function drawResp() {
  const g = $("#respChart"), name = state.place.admin1, weeks = state.resp.weeks.filter(w => w[0] >= "2025-09-01");
  const look = outlook(state.resp.weeks, name);
  g.replaceChildren();
  const all = weeks.map(w => w[1]).concat(look.ahead.map(a => a.pct), look.thr);
  const W = 1000, L = 46, R = 20, ymax = Math.ceil(Math.max(...all) / 5) * 5, ymin = Math.max(0, Math.floor(Math.min(...all) / 5) * 5);
  const t0 = parse(weeks[0][0]).getTime(), t1 = parse(look.ahead.at(-1).week_end).getTime();
  const X = s => L + (parse(s).getTime() - t0) / (t1 - t0) * (W - L - R), Y = v => 20 + (ymax - v) / (ymax - ymin) * 200;
  for (let v = ymin; v <= ymax; v += 5) {
    g.append(svg("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "grid" }));
    g.append(svg("text", { x: L - 8, y: Y(v) + 4, "text-anchor": "end", class: "axis" }, `${v}%`));
  }
  g.append(svg("line", { x1: L, x2: W - R, y1: Y(look.thr), y2: Y(look.thr), class: "thr" }));
  g.append(svg("text", { x: L + 6, y: Y(look.thr) - 6, class: "thr-lbl" }, `${abbr(name)} High line, ${look.thr.toFixed(1)}%`));
  ["2025-12-01", "2026-03-01", "2026-06-01", "2026-09-01", "2026-12-01"].forEach(s => {
    if (parse(s).getTime() < t0) return;
    g.append(svg("text", { x: X(s), y: 246, "text-anchor": "middle", class: "axis" }, fmt(parse(s), { month: "short", year: "numeric" })));
  });
  const nadirWeeks = new Set(state.plan.filter(x => x.nadir.length).map(x => weekEnding(x.d)));
  nadirWeeks.forEach(wk => g.append(svg("rect", { x: X(wk) - 9, y: 20, width: 18, height: 200, class: "nadir-col" })));
  g.append(svg("polyline", { points: weeks.map(w => `${X(w[0])},${Y(w[1])}`).join(" "), class: "ari" }));
  weeks.forEach(w => { if (LEVELS.indexOf(w[2]) >= 3) g.append(svg("circle", { cx: X(w[0]), cy: Y(w[1]), r: 3.4, class: "hi-dot" })); });
  const last = weeks.at(-1);
  g.append(svg("polyline", { points: [[last[0], last[1]], ...look.ahead.map(a => [a.week_end, a.pct])].map(([s, v]) => `${X(s)},${Y(v)}`).join(" "), class: "proj" }));
  g.append(svg("circle", { cx: X(last[0]), cy: Y(last[1]), r: 5, class: "now" }));
  $("#respTitle").textContent = `Respiratory illness in ${name}`;
  const trend = look.slope > 0.03 ? "rising" : look.slope < -0.03 ? "falling" : "flat";
  $("#respNote").innerHTML = `Share of emergency department visits for acute respiratory illness, from the CDC. Red dots are weeks the CDC rated High or Very High. Latest week (ending ${fmt(parse(last[0]), { month: "short", day: "numeric" })}): <b>${last[1].toFixed(1)}%</b>, rated <b>${last[2]}</b>, ${trend} over the last three weeks. The dashed line is Frostline's outlook; shaded columns are your low white-cell weeks.`;
}

$("#print").addEventListener("click", () => window.print());

function drawAccuracy() {
  const grid = $("#accGrid");
  const seasons = Object.entries(backtest).filter(([k]) => k.includes("season"));
  const names = { calendar: "Calendar rule: warn every week from December to February", persistence: "Last known rating: warn if the latest published week was High", frostline: "Frostline outlook: three-week trend against the state's High line" };
  grid.innerHTML = seasons.map(([k, v]) => {
    const max = Math.max(...["calendar", "persistence", "frostline"].map(m => v[m].caught + v[m].missed + v[m].false_alarms));
    return `<div class="acc-card"><h3>${k.replace(/\(.*\)/, "")}</h3><p class="fine">${v.n} state-weeks, ${v.high_weeks} rated High or Very High by the CDC</p>
    ${["calendar", "persistence", "frostline"].map(m => {
      const s = v[m], w = n => (n / max * 100).toFixed(1);
      return `<div class="acc-row ${m}"><p>${names[m]}</p><div class="bar"><span class="c" style="width:${w(s.caught)}%"></span><span class="m" style="width:${w(s.missed)}%"></span><span class="f" style="width:${w(s.false_alarms)}%"></span></div>
      <p class="nums">caught <b>${s.caught}</b> of ${s.caught + s.missed} High weeks, false alarms <b>${s.false_alarms}</b></p></div>`;
    }).join("")}</div>`;
  }).join("") + `<div class="acc-key"><span><i class="sw c"></i>High week warned in time</span><span><i class="sw m"></i>High week missed</span><span><i class="sw f"></i>Warning, but the week was not High</span></div>`;
  const s = $("#accState");
  Object.keys(btRows).sort().forEach(k => s.add(new Option(k, k)));
  s.value = "Ohio";
  s.addEventListener("change", drawStrip);
  drawStrip();
  const both = backtest.both;
  $("#accNote").textContent = `Across both seasons, the calendar rule caught ${both.calendar.caught} of ${both.high_weeks} High weeks with ${both.calendar.false_alarms} false alarms; Frostline's outlook caught ${both.frostline.caught} with ${both.frostline.false_alarms}. ${backtest.high_weeks_outside_dec_feb} High weeks fell outside December to February, which the calendar rule cannot see. Neither rule is good enough to relax on: Frostline shows the CDC's actual rating whenever one exists and the outlook only for weeks not yet published. Thresholds for each season were set from the other season. CDC data is revised after first release, and this test used the revised numbers.`;
}

function drawStrip() {
  const g = $("#accStrip"), rows = btRows[$("#accState").value];
  g.replaceChildren();
  const L = 190, W = 1000, cw = (W - L - 10) / rows.length;
  const lanes = [["CDC rating High", 1], ["Calendar rule", 2], ["Last known rating", 3], ["Frostline outlook", 4]];
  lanes.forEach(([lab, j], r) => {
    const y = 10 + r * 36;
    g.append(svg("text", { x: L - 10, y: y + 19, "text-anchor": "end", class: "axis lane" }, lab));
    rows.forEach((row, i) => {
      const on = row[j], truth = row[1];
      const cls = r === 0 ? (truth ? "t" : "o") : on && truth ? "c" : !on && truth ? "m" : on ? "f" : "o";
      g.append(svg("rect", { x: L + i * cw + 1, y, width: Math.max(cw - 2, 1), height: 28, rx: 3, class: `cell ${cls}` }));
    });
  });
  let prev = "";
  rows.forEach((row, i) => {
    const m = row[0].slice(0, 7);
    if (m !== prev && (row[0].slice(8) <= "07")) g.append(svg("text", { x: L + i * cw, y: 172, class: "axis" }, fmt(parse(row[0]), { month: "short", year: "2-digit" })));
    prev = m;
  });
}

function drawSources() {
  const items = [
    ["Oxaliplatin cold-sensitive window and steps", "FDA drug label, retrieved through openFDA", labels.oxaliplatin.dailymed, labels.oxaliplatin.cold_quotes.concat(labels.oxaliplatin.cold_steps)],
    ...["docetaxel", "paclitaxel", "doxorubicin", "cyclophosphamide", "carboplatin"].map(d => [`${d[0].toUpperCase() + d.slice(1)} low white-cell timing (Frostline window: days ${labels[d].window[0]} to ${labels[d].window[1]})`, "FDA drug label, retrieved through openFDA", labels[d].dailymed, [labels[d].nadir_quote]]),
    ["Low white-cell timing for oxaliplatin regimens (days 7 to 12)", CDC.nadir.who, CDC.nadir.url, [CDC.nadir.text]],
    ["Fever rule and hand washing", CDC.fever.who, CDC.fever.url, [CDC.fever.text, CDC.hands.text]],
    ["Extra steps in High weeks", CDC.extra.who, CDC.extra.url, [CDC.extra.text]],
    ["Flu shots", CDC.shot.who, CDC.shot.url, [CDC.shot.text, CDC.household.text]],
    ["State respiratory illness levels", "CDC, Level of Acute Respiratory Illness (ARI) Activity by State, data.cdc.gov dataset f3zz-zga5, updated weekly", "https://data.cdc.gov/Public-Health-Surveillance/Level-of-Acute-Respiratory-Illness-ARI-Activity-by/f3zz-zga5", ["Percent of emergency department visits for acute respiratory illness and the CDC activity level for each state and week."]],
    ["Forecast", "Open-Meteo forecast API (built on NOAA and other national weather models)", "https://open-meteo.com/en/docs", ["Daily minimum, maximum and feels-like minimum temperature and maximum wind for 16 days."]],
  ];
  $("#srcList").innerHTML = items.map(([t, who, url, qs]) => `<article><h3>${t}</h3>${qs.map(q => `<p class="q">${q}</p>`).join("")}<a href="${url}" target="_blank" rel="noopener">${who}</a></article>`).join("");
}

drawAccuracy();
drawSources();
$("#infusion").value = iso(new Date(today().getTime() - 4 * DAY));

const params = new URLSearchParams(location.search);
if (params.has("example")) $("#example").click();

(function snow() {
  const c = $("#snow"), ctx = c.getContext("2d");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let flakes = [];
  const size = () => { c.width = innerWidth; c.height = 220; flakes = Array.from({ length: Math.round(innerWidth / 18) }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: .6 + Math.random() * 1.8, v: .15 + Math.random() * .45, s: Math.random() * 6 })); };
  size(); addEventListener("resize", size);
  (function tick(t) {
    if (!document.hidden) {
      ctx.clearRect(0, 0, c.width, c.height);
      for (const f of flakes) {
        f.y += f.v; f.x += Math.sin(t / 1600 + f.s) * .25;
        if (f.y > c.height) { f.y = -4; f.x = Math.random() * c.width; }
        ctx.globalAlpha = 1 - f.y / c.height;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fillStyle = "#8fbfe3"; ctx.fill();
      }
    }
    requestAnimationFrame(tick);
  })(0);
})();

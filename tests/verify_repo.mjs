#!/usr/bin/env node
// Checks for the polished Barnaby repo build, served under a subpath.
// Usage: node tests/verify_repo.mjs [baseURL]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const BASE = process.argv[2] || "http://127.0.0.1:4188/barnaby-time/";
const require = createRequire(import.meta.url);
let chromium;
const tries = [];
if (process.env.PLAYWRIGHT_CORE) tries.push(process.env.PLAYWRIGHT_CORE);
tries.push("playwright-core");
tries.push("playwright");
for (const dir of (process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean)) {
  tries.push(path.join(dir, "playwright-core"), path.join(dir, "playwright"));
}
for (const t of tries) {
  if (chromium) break;
  try { chromium = require(t).chromium; } catch {}
}
if (!chromium) {
  console.error("playwright-core not found. Set PLAYWRIGHT_CORE.");
  process.exit(2);
}
const chrome = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((f) => fs.existsSync(f));
const results = [];
function pass(name, detail = "") { results.push({ name, ok: true, detail }); console.log("PASS:", name, detail); }
function fail(name, detail = "") { results.push({ name, ok: false, detail }); console.log("FAIL:", name, detail); }
function check(name, ok, detail = "") { (ok ? pass : fail)(name, detail); }

function lum(hex) {
  const h = hex.replace("#", "");
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function rgbToHex(s) {
  const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return null;
  return "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("").toUpperCase();
}

const browser = await chromium.launch({ ...(chrome ? { executablePath: chrome } : {}), headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const opened = [];

async function openPage(viewport, scheme = "light") {
  const ctx = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  const bad = [];
  const external = [];
  const origin = new URL(BASE).origin;
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });
  page.on("request", (r) => {
    const u = r.url();
    if (u.startsWith("data:") || u.startsWith("blob:")) return;
    if (!u.startsWith(origin) || !u.startsWith(BASE.replace(/\/$/, ""))) external.push(u);
  });
  page.on("requestfailed", (r) => bad.push("failed " + r.url()));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="cover-screen"]');
  const session = { ctx, page, errors, bad, external };
  opened.push(session);
  return session;
}

async function click(page, id) {
  await page.waitForTimeout(560);
  await page.click('[data-testid="' + id + '"]');
  await page.waitForTimeout(160);
}

async function measure(page) {
  return page.evaluate(() => {
    const ids = ["intro-next-btn", "next-page-btn", "timer-start-pause-btn", "end-next-level-btn"];
    const main = ids.map((id) => document.querySelector('[data-testid="' + id + '"]')).find(Boolean);
    const r = main ? main.getBoundingClientRect() : null;
    const cards = [...document.querySelectorAll('button[data-testid^="level-card-"]')].map((c) => c.getBoundingClientRect());
    const art = document.querySelector("[data-cover-art] img");
    const ar = art ? art.getBoundingClientRect() : null;
    const img = art;
    return {
      scrollH: document.documentElement.scrollHeight,
      vh: innerHeight,
      main: r ? { top: r.top, bottom: r.bottom, text: main.textContent.trim() } : null,
      cards: cards.length,
      cardsVisible: cards.length ? cards.every((c) => c.top >= -0.5 && c.bottom <= innerHeight + 0.5) : null,
      art: ar ? { w: ar.width, h: ar.height, fit: getComputedStyle(img).objectFit, naturalW: img.naturalWidth, naturalH: img.naturalHeight } : null,
      h1: document.querySelectorAll("h1").length,
      mainLandmarks: document.querySelectorAll("main").length,
    };
  });
}

const viewports = [[375, 667], [390, 844], [768, 1024], [1280, 800], [1440, 900]];

for (const [w, h] of viewports) {
  for (const scheme of ["light", "dark"]) {
    const s = await openPage({ width: w, height: h }, scheme);
    const { page } = s;
    const label = w + "x" + h + " " + scheme;
    const problems = [];
    const cover = await measure(page);
    if (cover.scrollH > h + 1) problems.push("cover scrolls " + cover.scrollH);
    if (!cover.cardsVisible || cover.cards !== 5) problems.push("cover cards " + cover.cards + " visible=" + cover.cardsVisible);
    if (!cover.art || cover.art.fit !== "contain" || Math.abs(cover.art.w / cover.art.h - 4 / 3) > 0.03) problems.push("cover art " + JSON.stringify(cover.art));
    if (cover.h1 < 1 || cover.mainLandmarks < 1) problems.push("cover landmarks h1=" + cover.h1 + " main=" + cover.mainLandmarks);
    const hint = await page.locator('[data-testid="cover-hint"]').innerText().catch(() => "");
    if (!hint.includes("For ages 4–6. A grown-up reads aloud. Start with Level 1.")) problems.push("hint missing: " + hint);
    if (w === 768 && h === 1024) {
      const leftW = await page.evaluate(() => document.querySelector("[data-cover-art]").parentElement.getBoundingClientRect().width);
      const ratio = cover.art.w / leftW;
      if (ratio < 0.82) problems.push("tablet art ratio " + ratio.toFixed(2));
    }
    if (w === 1440) {
      const cardW = await page.evaluate(() => document.querySelector('[data-testid="level-card-1"]').getBoundingClientRect().width);
      if (cardW > 721) problems.push("1440 card width " + Math.round(cardW));
    }

    for (let l = 1; l <= 5; l++) {
      await click(page, "level-card-" + l);
      const home = await page.locator('[data-testid="top-home-btn"]').innerText();
      if (!home.includes("← Cover")) problems.push("home label " + home);
      if (l < 5) {
        const pages = l === 2 ? 2 : l === 4 ? 3 : 1;
        for (let i = 0; i < pages; i++) {
          const m = await measure(page);
          const name = "L" + l + " intro " + (i + 1);
          if (m.scrollH > h + 1) problems.push(name + " scroll " + m.scrollH);
          if (!m.main || m.main.top < 0 || m.main.bottom > h + 0.5) problems.push(name + " button " + JSON.stringify(m.main));
          if (m.h1 < 1 || m.mainLandmarks < 1) problems.push(name + " missing h1/main");
          await click(page, "intro-next-btn");
        }
      }
      const n = l === 5 ? 4 : 5;
      const scenes = [];
      for (let i = 0; i < n; i++) {
        const m = await measure(page);
        const name = "L" + l + " practice " + (i + 1);
        if (m.scrollH > h + 1) problems.push(name + " scroll " + m.scrollH);
        if (!m.main || m.main.top < 0 || m.main.bottom > h + 0.5) problems.push(name + " button " + JSON.stringify(m.main));
        if (m.h1 < 1 || m.mainLandmarks < 1) problems.push(name + " missing h1/main");
        if (l < 5) {
          const scene = await page.locator('[data-testid="practice-l' + l + '"]').getAttribute("data-scene");
          scenes.push(scene);
          const nextText = (await page.locator('[data-testid="next-page-btn"]').innerText()).trim();
          if (nextText !== "Skip") problems.push(name + " unanswered next is " + nextText);
          const answer = await page.locator('[data-testid="practice-l' + l + '"]').getAttribute("data-answer");
          await page.waitForTimeout(560);
          await page.click('[data-testid="choice-' + answer + '"]');
          await page.waitForTimeout(120);
          const checks = await page.locator('[data-testid="correct-check"]').count();
          if (checks < 1) problems.push(name + " no check mark");
          const after = (await page.locator('[data-testid="next-page-btn"]').innerText()).trim();
          const expect = i === n - 1 ? "Great! Finish" : "Great! Next →";
          if (after !== expect) problems.push(name + " answered next is " + after + " expected " + expect);
        } else if (i === 0) {
          const nextText = (await page.locator('[data-testid="next-page-btn"]').innerText()).trim();
          if (nextText !== "Skip") problems.push("L5 skip label " + nextText);
        }
        await click(page, "next-page-btn");
      }
      if (l < 5 && new Set(scenes).size !== scenes.length) problems.push("L" + l + " duplicate scenes " + scenes.join(","));
      const end = await measure(page);
      if (end.scrollH > h + 1) problems.push("L" + l + " end scroll " + end.scrollH);
      if (!end.main || end.main.top < 0 || end.main.bottom > h + 0.5) problems.push("L" + l + " end button " + JSON.stringify(end.main));
      if (end.h1 < 1 || end.mainLandmarks < 1) problems.push("L" + l + " end missing h1/main");
      await click(page, "end-cover-btn");
    }
    if (s.errors.length) problems.push("console " + s.errors.join(" | "));
    if (s.bad.length) problems.push("http " + s.bad.join(" | "));
    if (s.external.length) problems.push("external " + s.external.join(" | "));
    check("layout and flow " + label, problems.length === 0, problems.slice(0, 8).join("; "));
    await s.ctx.close();
  }
}

// Contrast of the listed tokens, read from computed styles in both schemes.
for (const scheme of ["light", "dark"]) {
  const s = await openPage({ width: 390, height: 844 }, scheme);
  const { page } = s;
  const issues = [];
  const coverColors = await page.evaluate(() => {
    const badge = [...document.querySelectorAll('[data-testid="level-card-1"] div')].find((d) => d.textContent.trim() === "L1");
    const cs = getComputedStyle(badge);
    const arrow = [...document.querySelectorAll('[data-testid="level-card-1"] span')].find((el) => el.textContent.trim() === "→");
    return {
      badgeBg: cs.backgroundColor,
      badgeFg: cs.color,
      arrow: arrow ? getComputedStyle(arrow).color : null,
      arrowBg: getComputedStyle(document.querySelector('[data-testid="level-card-1"]')).backgroundColor,
    };
  });
  const badge = contrast(rgbToHex(coverColors.badgeFg), rgbToHex(coverColors.badgeBg));
  if (badge < 4.5) issues.push("L1 badge " + badge.toFixed(2));
  const arrow = contrast(rgbToHex(coverColors.arrow), rgbToHex(coverColors.arrowBg));
  if (arrow < 4.5) issues.push("ochre arrow " + arrow.toFixed(2));

  await click(page, "level-card-1");
  const kicker = await page.evaluate(() => {
    const el = [...document.querySelectorAll("div")].find((d) => /^LEVEL\s*1/i.test(d.textContent.trim()) && d.children.length === 0);
    if (!el) return null;
    let bg = el.parentElement;
    let bgc = getComputedStyle(bg).backgroundColor;
    while (bg && (bgc === "rgba(0, 0, 0, 0)" || bgc === "transparent")) { bg = bg.parentElement; bgc = getComputedStyle(bg).backgroundColor; }
    return { fg: getComputedStyle(el).color, bg: bgc, text: el.textContent.trim() };
  });
  if (!kicker) issues.push("kicker not found");
  else {
    const c = contrast(rgbToHex(kicker.fg), rgbToHex(kicker.bg));
    if (c < 4.5) issues.push("ochre kicker " + c.toFixed(2) + " " + rgbToHex(kicker.fg) + "/" + rgbToHex(kicker.bg));
  }
  await click(page, "intro-next-btn");
  const answer = await page.locator('[data-testid="practice-l1"]').getAttribute("data-answer");
  const wrong = await page.evaluate((ans) => {
    const btns = [...document.querySelectorAll('button[data-testid^="choice-"]')];
    return btns.map((b) => b.getAttribute("data-testid")).find((id) => id !== "choice-" + ans);
  }, answer);
  await page.waitForTimeout(560);
  await page.click('[data-testid="' + wrong + '"]');
  await page.waitForTimeout(120);
  const hint = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="practice-feedback"]');
    let bg = el;
    let bgc = getComputedStyle(bg).backgroundColor;
    while (bg && (bgc === "rgba(0, 0, 0, 0)" || bgc === "transparent")) { bg = bg.parentElement; bgc = getComputedStyle(bg).backgroundColor; }
    return { fg: getComputedStyle(el).color, bg: bgc };
  });
  const hintC = contrast(rgbToHex(hint.fg), rgbToHex(hint.bg));
  if (hintC < 4.5) issues.push("wrong hint " + hintC.toFixed(2));
  await page.waitForTimeout(560);
  await page.click('[data-testid="choice-' + answer + '"]');
  await page.waitForTimeout(120);
  const ok = await page.evaluate((ans) => {
    const el = document.querySelector('[data-testid="choice-' + ans + '"]');
    const cs = getComputedStyle(el);
    const next = document.querySelector('[data-testid="next-page-btn"]');
    const ns = getComputedStyle(next);
    return { fg: cs.color, bg: cs.backgroundColor, check: !!el.querySelector('[data-testid="correct-check"]'), nextFg: ns.color, nextBg: ns.backgroundColor };
  }, answer);
  const okC = contrast(rgbToHex(ok.fg), rgbToHex(ok.bg));
  if (okC < 4.5) issues.push("correct answer " + okC.toFixed(2) + " " + rgbToHex(ok.fg) + "/" + rgbToHex(ok.bg));
  if (!ok.check) issues.push("correct answer has no check");
  const nextC = contrast(rgbToHex(ok.nextFg), rgbToHex(ok.nextBg));
  if (nextC < 4.5) issues.push("ochre next button " + nextC.toFixed(2));
  check("contrast " + scheme, issues.length === 0, issues.join("; ") || ["badge", badge.toFixed(2), "arrow", arrow.toFixed(2), "hint", hintC.toFixed(2), "correct", okC.toFixed(2), "button", nextC.toFixed(2)].join(" "));
  await s.ctx.close();
}

// L4 watch demo text matches the clock, and the clock stays on the new time.
{
  const s = await openPage({ width: 390, height: 844 });
  const { page } = s;
  await click(page, "level-card-4");
  for (let i = 0; i < 3; i++) await click(page, "intro-next-btn");
  const issues = [];
  const before = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="practice-l4"]');
    return { hour: Number(el.dataset.hour), minute: Number(el.dataset.minute), label: document.querySelector('[data-testid="forest-clock"]').getAttribute("aria-label") };
  });
  const beforeAnswer = await page.locator('[data-testid="gear-spin-btn"]').count();
  if (beforeAnswer !== 0) issues.push("watch button is shown before the answer");
  const answer = await page.locator('[data-testid="practice-l4"]').getAttribute("data-answer");
  await page.waitForTimeout(560);
  await page.click('[data-testid="choice-' + answer + '"]');
  await page.waitForTimeout(150);
  const btnH = await page.locator('[data-testid="gear-spin-btn"]').evaluate((el) => el.getBoundingClientRect().height);
  if (btnH < 47.5) issues.push("watch button height " + btnH);
  await page.waitForTimeout(560);
  await page.click('[data-testid="gear-spin-btn"]');
  await page.waitForTimeout(250);
  const during = await page.locator('[data-testid="practice-feedback"]').innerText();
  if (!during.includes("Watch: one hour goes by…")) issues.push("during text: " + during);
  await page.waitForFunction(() => (document.querySelector('[data-testid="practice-feedback"]')?.textContent || "").includes("One hour went by"), null, { timeout: 8000 });
  const after = await page.evaluate(() => {
    const clock = document.querySelector('[data-testid="forest-clock"]');
    return {
      text: document.querySelector('[data-testid="practice-feedback"]').textContent,
      label: clock.getAttribute("aria-label"),
      hour: clock.getAttribute("data-hour"),
      minute: clock.getAttribute("data-minute"),
    };
  });
  const expectHour = ((before.hour % 12) + 1);
  const expectMin = before.minute;
  const expectLabel = expectHour + ":" + String(expectMin).padStart(2, "0");
  if (!after.text.includes("Now the clock shows " + expectLabel)) issues.push("after text " + after.text + " expected " + expectLabel);
  if (!after.label || !after.label.includes(expectLabel)) issues.push("clock label " + after.label + " expected " + expectLabel);
  await page.waitForTimeout(800);
  const stayed = await page.locator('[data-testid="forest-clock"]').getAttribute("aria-label");
  if (!stayed.includes(expectLabel)) issues.push("clock did not stay: " + stayed);
  // After the demo, tapping the original correct answer must not change the solved state or the demo text.
  await page.waitForTimeout(560);
  await page.locator('[data-testid="choice-' + answer + '"]').click({ force: true });
  await page.waitForTimeout(150);
  const post = await page.evaluate((ans) => ({
    text: document.querySelector('[data-testid="practice-feedback"]').textContent,
    check: !!document.querySelector('[data-testid="choice-' + ans + '"] [data-testid="correct-check"]'),
    disabled: document.querySelector('[data-testid="choice-' + ans + '"]').getAttribute("aria-disabled"),
    label: document.querySelector('[data-testid="forest-clock"]').getAttribute("aria-label"),
  }), answer);
  if (!post.text.includes("One hour went by. Now the clock shows " + expectLabel)) issues.push("text changed after tapping the answer: " + post.text);
  if (!post.check || post.disabled !== "true") issues.push("answer state not final after demo: " + JSON.stringify(post));
  if (!post.label.includes(expectLabel)) issues.push("clock moved after tapping the answer: " + post.label);
  check("L4 demo text matches the clock", issues.length === 0, issues.join("; ") || (before.label + " -> " + after.label));
  await s.ctx.close();
}

// 12:00 hour hand remains visible: wider outline on the hour hand when both hands are shown.
{
  const s = await openPage({ width: 390, height: 844 });
  const { page } = s;
  // A fixed random sequence makes the first Level 4 question 12:00.
  await page.evaluate(() => {
    let seed = 8;
    Math.random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  });
  await click(page, "level-card-4");
  await click(page, "intro-skip-btn");
  const info = await page.evaluate(() => {
    const p = document.querySelector('[data-testid="practice-l4"]');
    const hour = document.querySelector('[data-testid="hour-hand"]');
    return { h: p.dataset.hour, m: p.dataset.minute, stroke: hour ? hour.getAttribute("stroke-width") : null, order: hour ? hour.getAttribute("paint-order") : null };
  });
  check("12:00 hour hand outline", info.h === "12" && info.m === "0" && Number(info.stroke) >= 3 && info.order === "stroke", JSON.stringify(info));
  await s.ctx.close();
}

// L5 resume, timer persistence, labels, chime toggle.
{
  const s = await openPage({ width: 390, height: 844 });
  const { page } = s;
  const issues = [];
  await click(page, "level-card-5");
  const total = await page.locator('[data-testid="timer-total"]').innerText();
  if (!/about 23 minutes/.test(total) || !/split it across sessions/.test(total)) issues.push("total text: " + total);
  const chime = await page.locator('[data-testid="timer-chime-toggle"]').getAttribute("aria-label");
  if (!/Chime off/.test(chime)) issues.push("chime default: " + chime);
  await page.click('[data-testid="timer-chime-toggle"]');
  const chime2 = await page.locator('[data-testid="timer-chime-toggle"]').getAttribute("aria-label");
  if (!/Chime on/.test(chime2)) issues.push("chime toggle: " + chime2);

  // Start the 1 minute timer, let it run briefly, go next and back, remaining time should be kept.
  await page.click('[data-testid="timer-start-pause-btn"]');
  await page.waitForTimeout(2200);
  await page.click('[data-testid="timer-start-pause-btn"]'); // pause
  const left1 = await page.locator('[data-testid="timer-countdown-text"]').innerText();
  await click(page, "next-page-btn");
  const grown = await page.locator('[data-testid="timer-grown-up"]').innerText().catch(() => "");
  if (grown !== "Grown-up sings") issues.push("2 min label: " + grown);
  await click(page, "prev-page-btn");
  const left2 = await page.locator('[data-testid="timer-countdown-text"]').innerText();
  if (left1.replace(/\s+/g, " ") !== left2.replace(/\s+/g, " ")) issues.push("timer changed after back: " + left1 + " vs " + left2);
  if (/1 min\s*0 sec/.test(left2)) issues.push("timer was reset to full: " + left2);

  const gap = await page.evaluate(() => {
    const a = document.querySelector('[data-testid="timer-start-pause-btn"]').getBoundingClientRect();
    const b = document.querySelector('[data-testid="timer-reset-btn"]').getBoundingClientRect();
    return b.left - a.right;
  });
  if (gap < 24) issues.push("Reset is too close to Start/Pause: " + gap);
  check("L5 timer persistence, labels and chime toggle", issues.length === 0, issues.join("; ") || left2.replace(/\s+/g, " "));
  await s.ctx.close();
}

// L5 completion path with fake timers is hard. Use Playwright clock if available.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const issues = [];
  await page.clock.install();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="cover-screen"]');
  async function c(id) {
    await page.clock.runFor(600);
    await page.click('[data-testid="' + id + '"]');
    await page.clock.runFor(200);
  }
  await c("level-card-5");
  await page.click('[data-testid="timer-start-pause-btn"]');
  await page.clock.runFor(61000);
  await page.waitForTimeout(50);
  const story = await page.locator('[data-testid="timer-story"]').innerText();
  if (/Press Start/.test(story)) issues.push("done story still says Press Start: " + story);
  const doneNext = (await page.locator('[data-testid="next-page-btn"]').innerText()).trim();
  if (!/Next|Finish/.test(doneNext)) issues.push("after completion next: " + doneNext);
  await c("next-page-btn");
  // skip remaining three without completing
  await c("next-page-btn");
  await c("next-page-btn");
  await c("next-page-btn");
  const heading = await page.locator('[data-testid="end-screen"] h1').innerText();
  if (!heading.includes("Nice work! 1 of 4 done today.")) issues.push("partial heading: " + heading);
  const btn = (await page.locator('[data-testid="end-next-level-btn"]').innerText()).trim();
  if (!btn.startsWith("Finish the ") || !btn.includes("min activity")) issues.push("resume button: " + btn);
  await c("end-next-level-btn");
  const title = await page.locator("[data-testid=\"practice-l5\"] h1").innerText();
  if (!title.startsWith("2 Minutes")) issues.push("resume landed on " + title);
  const reads = await page.evaluate(() => {
    return [...document.querySelectorAll('[data-testid="timer-grown-up"]')].map((e) => e.textContent);
  });
  check("L5 resume and completion text", issues.length === 0, issues.join("; ") || heading + " / " + btn + " / " + title);

  // grown-up reads on 15 min
  await c("next-page-btn");
  await c("next-page-btn");
  const g = await page.locator('[data-testid="timer-grown-up"]').innerText().catch(() => "");
  check("L5 grown-up reads label", g === "Grown-up reads", g);
  await ctx.close();
}

// L5 done state: the main button is fully in the first screen.
for (const [w, h] of [[375, 667], [390, 844], [768, 1024], [1280, 800], [1440, 900]]) {
  for (const scheme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, isMobile: w < 768, hasTouch: w < 768 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.clock.install();
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="cover-screen"]');
    const c = async (id) => {
      await page.clock.runFor(600);
      await page.locator('[data-testid="' + id + '"]').dispatchEvent("click");
      await page.clock.runFor(250);
    };
    await c("level-card-5");
    const issues = [];
    const totalBefore = await page.locator('[data-testid="timer-total"]').count();
    if (totalBefore !== 1) issues.push("23-minute note missing before start");
    for (let i = 0; i < 4; i++) {
      await page.locator('[data-testid="timer-start-pause-btn"]').dispatchEvent("click");
      await page.clock.runFor(16 * 60 * 1000);
      await page.waitForTimeout(80);
      await page.evaluate(() => window.scrollTo(0, 0));
      const m = await page.evaluate(() => {
        const n = document.querySelector('[data-testid="next-page-btn"]');
        const r = n.getBoundingClientRect();
        return {
          sh: document.documentElement.scrollHeight,
          top: r.top,
          bottom: r.bottom,
          text: n.textContent.trim(),
          celebrate: !!document.querySelector('[data-testid="timer-celebrate"]'),
          total: !!document.querySelector('[data-testid="timer-total"]'),
        };
      });
      if (!m.celebrate) issues.push("activity " + (i + 1) + " did not finish");
      if (m.total) issues.push("activity " + (i + 1) + " still shows the total note after the timer");
      if (!(m.top >= 0 && m.bottom <= h + 0.5 && m.sh <= h + 1)) issues.push("activity " + (i + 1) + " button " + Math.round(m.top) + "-" + Math.round(m.bottom) + " scrollH " + m.sh);
      if (i < 3) await c("next-page-btn");
    }
    if (errors.length) issues.push("console " + errors.join(" | "));
    const required = (w === 375 && h === 667) || (w === 390 && h === 844);
    check((required ? "L5 done state main button fully in viewport, all 4 activities, " : "L5 done state main button fully in viewport, all 4 activities, ") + scheme + ", " + w + "x" + h, issues.length === 0, issues.join("; "));
    await ctx.close();
  }
}

// Storage: unknown ids do not inflate the badge, old keys are pruned, saved data has v: 1.
{
  const s = await openPage({ width: 390, height: 844 });
  const { page } = s;
  const issues = [];
  const keys = await page.evaluate(() => {
    const d = new Date();
    const today = "barnaby_time_progress_" + d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    localStorage.setItem("barnaby_time_progress_2000-01-01", JSON.stringify({ l1: ["morning"] }));
    localStorage.setItem(today, JSON.stringify({ l1: ["morning", "not-a-scene", "<b>x</b>"], l2: [], l3: [], l4: [], l5: [] }));
    return today;
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="cover-screen"]');
  const state = await page.evaluate((today) => {
    const badge = document.querySelector('[data-testid="cover-progress-badge"]');
    const card = document.querySelector('[data-testid="level-card-stars-1"]');
    return {
      badge: badge ? badge.textContent : null,
      card: card ? card.textContent : null,
      old: localStorage.getItem("barnaby_time_progress_2000-01-01"),
      today: localStorage.getItem(today),
    };
  }, keys);
  if (state.old !== null) issues.push("old key kept");
  if (state.badge && !state.badge.includes("1")) issues.push("badge " + state.badge);
  if (state.card && state.card.replace(/\s/g, "") !== "★1/5") issues.push("card " + state.card);
  if (state.badge && state.card && state.badge.replace(/\D/g, "") !== "1") issues.push("badge mismatch " + state.badge);
  await click(page, "level-card-1");
  await click(page, "intro-next-btn");
  const answer = await page.locator('[data-testid="practice-l1"]').getAttribute("data-answer");
  await page.waitForTimeout(560);
  await page.click('[data-testid="choice-' + answer + '"]');
  const saved = await page.evaluate((today) => localStorage.getItem(today), keys);
  if (!saved || !saved.includes('"v":1')) issues.push("saved version missing: " + saved);
  check("storage version, known ids, prune old keys", issues.length === 0, issues.join("; ") || JSON.stringify(state));
  await s.ctx.close();
}

// Font is local.
{
  const s = await openPage({ width: 390, height: 844 });
  const loaded = await s.page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check("16px Nunito");
  });
  check("self-hosted Nunito loads", loaded, "");
  check("no external requests on font page", s.external.length === 0, s.external.join(", "));
  await s.ctx.close();
}

{
  const problems = opened.flatMap((s) => [...s.errors.map((e) => "console: " + e), ...s.bad.map((e) => "http: " + e), ...s.external.map((e) => "external: " + e)]);
  check("no console errors, failed requests or external requests", problems.length === 0, problems.join(" | "));
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(failed.length ? failed.length + " FAILED" : "ALL REPO CHECKS PASSED");
process.exit(failed.length ? 1 : 0);

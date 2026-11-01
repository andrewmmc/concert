// Renders the Open Graph share cards and app icons into public/ with headless Chrome.
// Run `npm run og:images` after changing venue names, layouts or side colours, then
// commit the PNGs. Set CHROME_BIN when Chrome is not on PATH as `google-chrome`.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { ENGLISH, TRADITIONAL_CHINESE, getVenueText, translate } from '../src/lib/i18n.js';
import {
  APPLE_TOUCH_ICON,
  BRAND_COLOR,
  DEFAULT_OG_IMAGE,
  ICONS,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  SITE_URL,
  publishedLayouts,
  venueOgImagePath,
} from '../src/lib/seo.js';
import { venues } from '../src/venues/index.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = join(ROOT, 'public');
const CHROME = process.env.CHROME_BIN || 'google-chrome';
const FAVICON = readFileSync(join(PUBLIC, 'favicon.svg'), 'utf8');

const PAPER = '#fffdf8';
const INK = '#171714';
const MUTED = '#6e706a';
const ACID = '#d9ff43';
const FLOOR = '#e9e6dc';

/* Plan shape drawn on each venue card, matching its default layout. */
const PLAN_SHAPES = {
  hkc: 'ring',
  kts: 'stadium',
  'awe-halls': 'rows',
};

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const round = (value) => Math.round(value * 10) / 10;

function seatColors(venue) {
  const colors = venue.sides.map((side) => side.color).filter(Boolean);
  return colors.length ? colors : [BRAND_COLOR];
}

/* Lift charcoal seat colours so they stay visible on the dark plan panel. */
function onDark(hex) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const luminance = (0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]) / 255;
  if (luminance >= 0.4 || Math.max(...channels) - Math.min(...channels) > 48) return hex;
  const mix = 0.4 + (0.4 - luminance);
  return `#${channels.map((c) => Math.round(c + (255 - c) * mix).toString(16).padStart(2, '0')).join('')}`;
}

function dot(x, y, color, r = 4.2) {
  return `<circle cx="${round(x)}" cy="${round(y)}" r="${r}" fill="${color}"/>`;
}

/* Concentric seat rows around (cx, cy); `gap` leaves the stage end open. */
function bowl({ cx, cy, rx, ry, rows, pitch, colors, from = 0, to = Math.PI * 2, aisles = 12 }) {
  const seats = [];
  for (let row = 0; row < rows; row += 1) {
    const ax = rx + row * pitch;
    const ay = ry + row * pitch;
    const count = Math.floor(((to - from) * (ax + ay)) / 2 / 11);
    for (let i = 0; i < count; i += 1) {
      const angle = from + ((to - from) * (i + 0.5)) / count;
      const turn = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const block = (turn / (Math.PI * 2)) * aisles;
      if (block - Math.floor(block) < 0.07) continue;
      const color = colors[Math.floor((turn / (Math.PI * 2)) * colors.length) % colors.length];
      seats.push(dot(cx + Math.cos(angle) * ax, cy + Math.sin(angle) * ay, color));
    }
  }
  return seats.join('');
}

function grid({ x, y, cols, rows, pitch, color, gapEvery = 0 }) {
  const seats = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const gaps = gapEvery ? Math.floor(col / gapEvery) * pitch : 0;
      seats.push(dot(x + col * pitch + gaps, y + row * pitch, color, 3.6));
    }
  }
  return seats.join('');
}

function stage(x, y, w, h) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${INK}" stroke="${BRAND_COLOR}" stroke-width="5"/>`
    + `<rect x="${x + 10}" y="${y + h / 2 - 2}" width="${w - 20}" height="4" rx="2" fill="${ACID}" opacity=".85"/>`;
}

function pin(x, y) {
  return `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="${BRAND_COLOR}" stroke-width="5"/>`
    + `<circle cx="${x}" cy="${y}" r="8" fill="${ACID}" stroke="${INK}" stroke-width="2"/>`;
}

function planSvg(shape, colors) {
  const c = 260;
  let body;
  if (shape === 'ring') {
    body = stage(c - 46, c - 46, 92, 92)
      + bowl({ cx: c, cy: c, rx: 96, ry: 96, rows: 11, pitch: 13, colors, aisles: 16 })
      + pin(c + 150, c - 104);
  } else if (shape === 'stadium') {
    body = `<rect x="${c - 112}" y="${c - 70}" width="224" height="140" rx="22" fill="#2f8f5b"/>`
      + `<rect x="${c - 96}" y="${c - 56}" width="192" height="112" rx="4" fill="none" stroke="${PAPER}" stroke-width="2" opacity=".7"/>`
      + `<line x1="${c}" y1="${c - 56}" x2="${c}" y2="${c + 56}" stroke="${PAPER}" stroke-width="2" opacity=".7"/>`
      + bowl({ cx: c, cy: c, rx: 140, ry: 96, rows: 10, pitch: 11, colors, aisles: 40 })
      + pin(c + 168, c + 92);
  } else if (shape === 'rows') {
    const [floor, riser = floor] = colors;
    body = stage(c - 130, 40, 260, 54)
      + grid({ x: c - 160, y: 130, cols: 28, rows: 11, pitch: 11.5, color: floor, gapEvery: 7 })
      + grid({ x: c - 160, y: 280, cols: 28, rows: 14, pitch: 11.5, color: riser, gapEvery: 14 })
      + pin(c + 72, 360);
  } else {
    const floorColor = colors.find((_, i, list) => i === list.length - 1) || FLOOR;
    body = stage(c - 80, c - 170, 160, 50)
      + grid({ x: c - 74, y: c - 82, cols: 14, rows: 14, pitch: 11, color: floorColor, gapEvery: 7 })
      + bowl({ cx: c, cy: c - 10, rx: 150, ry: 150, rows: 9, pitch: 12.5, colors: colors.slice(0, -1).length ? colors.slice(0, -1) : colors, from: -Math.PI * 0.18, to: Math.PI * 1.18, aisles: 14 })
      + pin(c - 176, c + 80);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 520" width="520" height="520">${body}</svg>`;
}

function cardHtml({ kicker, title, titleZh, chips = [], stripe, footnote, shape, colors, titleSize }) {
  return `<!doctype html>
<html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Familjen+Grotesk:wght@600;700&family=IBM+Plex+Mono:wght@500;600&family=Noto+Sans+TC:wght@500;700&display=block">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${OG_IMAGE_WIDTH}px; height: ${OG_IMAGE_HEIGHT}px; overflow: hidden; }
  body { position: relative; background: ${PAPER}; color: ${INK}; font-family: "Familjen Grotesk", "Noto Sans TC", "WenQuanYi Micro Hei", sans-serif; }
  .stripe { position: absolute; inset: 0 0 auto 0; height: 14px; display: flex; }
  .stripe i { flex: 1; }
  .copy { position: absolute; left: 72px; top: 76px; width: 600px; bottom: 64px; display: flex; flex-direction: column; }
  .kicker { color: ${BRAND_COLOR}; font: 600 20px/1 "IBM Plex Mono", monospace; letter-spacing: .16em; text-transform: uppercase; }
  h1 { margin-top: 26px; font-size: ${titleSize}px; line-height: 1.02; font-weight: 700; letter-spacing: -.025em; }
  .zh { margin-top: 18px; font: 700 40px/1.2 "Noto Sans TC", "WenQuanYi Micro Hei", sans-serif; color: ${MUTED}; }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 28px; }
  .chip { border: 2px solid ${INK}; border-radius: 999px; padding: 8px 16px; font: 600 19px/1 "Familjen Grotesk", "Noto Sans TC", sans-serif; }
  .chip small { color: ${MUTED}; font: 500 17px/1 "Noto Sans TC", sans-serif; margin-left: 6px; }
  .brand { margin-top: auto; display: flex; align-items: center; gap: 16px; }
  .brand svg { width: 56px; height: 56px; }
  .brand b { display: block; font-size: 26px; font-weight: 700; }
  .brand span { display: block; margin-top: 4px; color: ${MUTED}; font: 500 18px/1 "IBM Plex Mono", monospace; }
  .foot { position: absolute; right: 44px; bottom: 30px; color: #b4b6b0; font: 600 15px/1 "IBM Plex Mono", monospace; letter-spacing: .14em; text-transform: uppercase; z-index: 2; }
  .stage { position: absolute; right: 0; top: 0; width: 470px; height: 100%; background: ${INK}; overflow: hidden; }
  .stage::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle at 50% 42%, rgba(217,255,67,.16), transparent 62%); }
  .plan { position: absolute; left: 50%; top: 50%; width: 520px; height: 520px; margin: -280px 0 0 -260px;
    transform: perspective(1100px) rotateX(52deg) rotateZ(-24deg); filter: drop-shadow(0 30px 30px rgba(0,0,0,.45)); }
</style></head>
<body>
  <div class="stripe">${stripe.map((color) => `<i style="background:${color}"></i>`).join('')}</div>
  <div class="copy">
    <div class="kicker">${escapeHtml(kicker)}</div>
    <h1>${escapeHtml(title)}</h1>
    ${titleZh ? `<div class="zh"${titleZh.length > 12 ? ' style="font-size:32px"' : ''}>${escapeHtml(titleZh)}</div>` : ''}
    ${chips.length ? `<div class="chips">${chips.map(([en, zh]) => `<span class="chip">${escapeHtml(en)}${zh ? `<small>${escapeHtml(zh)}</small>` : ''}</span>`).join('')}</div>` : ''}
    <div class="brand">${FAVICON}<div><b>${escapeHtml(translate(ENGLISH, 'siteName'))}</b><span>${escapeHtml(new URL(SITE_URL).host)}</span></div></div>
  </div>
  <div class="stage"><div class="plan">${planSvg(shape, colors)}</div><div class="foot">${escapeHtml(footnote)}</div></div>
</body></html>`;
}

function iconHtml(size) {
  return `<!doctype html><html><head><style>
  html, body { margin: 0; width: ${size}px; height: ${size}px; overflow: hidden; background: ${BRAND_COLOR}; }
  svg { display: block; width: ${size}px; height: ${size}px; }
</style></head><body>${FAVICON}</body></html>`;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function render(html, width, height, outPath, workDir) {
  const htmlPath = join(workDir, 'page.html');
  writeFileSync(htmlPath, html);
  rmSync(outPath, { force: true });
  // Headless Chrome can keep running after it saves the screenshot, so wait for
  // the file to settle and then stop the whole process group.
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${join(workDir, 'profile')}`,
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${width},${height}`,
    '--virtual-time-budget=10000',
    `--screenshot=${outPath}`,
    pathToFileURL(htmlPath).href,
  ], { stdio: 'ignore', detached: true });
  let exited = false;
  chrome.on('exit', () => { exited = true; });
  let lastSize = -1;
  for (let waited = 0; waited < 60_000; waited += 250) {
    await sleep(250);
    const size = existsSync(outPath) ? statSync(outPath).size : -1;
    if (size > 0 && size === lastSize) break;
    lastSize = size;
    if (exited && size <= 0) break;
  }
  if (!exited) {
    try { process.kill(-chrome.pid, 'SIGKILL'); } catch { /* already gone */ }
  }
  await sleep(250);
  if (!existsSync(outPath)) throw new Error(`Chrome did not write ${outPath}`);
  console.log(`wrote ${outPath.replace(ROOT, '')}`);
}

const titleSize = (text) => (text.length > 26 ? 56 : text.length > 18 ? 66 : 78);

const workDir = mkdtempSync(join(tmpdir(), 'og-images-'));
try {
  mkdirSync(join(PUBLIC, 'og'), { recursive: true });
  mkdirSync(join(PUBLIC, 'icons'), { recursive: true });

  const layoutCount = venues.reduce((total, venue) => total + publishedLayouts(venue).length, 0);
  await render(cardHtml({
    kicker: translate(ENGLISH, 'homeKicker'),
    title: translate(ENGLISH, 'homeTitle'),
    titleZh: translate(TRADITIONAL_CHINESE, 'homeTitle'),
    chips: [...new Set(venues.map((venue) => getVenueText(TRADITIONAL_CHINESE, venue).name.replace(/（.*）$/, '')))]
      .map((name) => [name]),
    stripe: [BRAND_COLOR, ACID, '#1b4dff', INK],
    footnote: `${venues.length} venues · ${layoutCount} layouts`,
    shape: 'ring',
    colors: [BRAND_COLOR, ACID, '#1b4dff', '#f1a321'],
    titleSize: 70,
  }), OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT, join(PUBLIC, DEFAULT_OG_IMAGE), workDir);

  for (const venue of venues) {
    const text = getVenueText(ENGLISH, venue);
    const zh = getVenueText(TRADITIONAL_CHINESE, venue).name;
    const layouts = publishedLayouts(venue);
    await render(cardHtml({
      kicker: '3D seating plan',
      title: text.name,
      titleZh: zh !== text.name ? zh : '',
      chips: layouts.map((layout) => [
        getVenueText(ENGLISH, venue, layout).layoutName,
        getVenueText(TRADITIONAL_CHINESE, venue, layout).layoutName,
      ]),
      stripe: seatColors(venue),
      footnote: `${layouts.length} layout${layouts.length === 1 ? '' : 's'} · search any seat`,
      shape: PLAN_SHAPES[venue.id] || 'horseshoe',
      colors: seatColors(venue).map(onDark),
      titleSize: titleSize(text.name),
    }), OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT, join(PUBLIC, venueOgImagePath(venue.id)), workDir);
  }

  for (const icon of [...ICONS, { src: APPLE_TOUCH_ICON, sizes: '180x180' }]) {
    const size = Number(icon.sizes.split('x')[0]);
    await render(iconHtml(size), size, size, join(PUBLIC, icon.src), workDir);
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

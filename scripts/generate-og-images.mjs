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
/* English short forms shown large on each card; a caption separates venues sharing a code. */
const SHORT_FORMS = {
  hkc: { code: 'HKC' },
  qes: { code: 'QES' },
  kta: { code: 'KTA' },
  kts: { code: 'KTS' },
  hks: { code: 'HKS', caption: 'So Kon Po' },
  awe: { code: 'AWE', caption: 'Hall 1' },
  'awe-halls': { code: 'AWE', caption: 'Halls 6 · 8 · 10' },
  hkcec: { code: 'CEC', caption: 'Hall 5BC' },
  'galaxy-arena': { code: 'GA', caption: 'Galaxy Macau' },
  'cotai-arena': { code: 'CA', caption: 'The Venetian Macao' },
  'studio-city': { code: 'SCEC', caption: 'Studio City Macau' },
  'macao-forum': { code: 'MF', caption: 'Macao Forum · ZAPE' },
};

const shortForm = (venue) => SHORT_FORMS[venue.id] || { code: venue.id.toUpperCase() };

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function seatColors(venue) {
  const colors = venue.sides.map((side) => side.color).filter(Boolean);
  return colors.length ? colors : [BRAND_COLOR];
}

function venueBadge({ code, caption }, colors) {
  return `<div class="badge">
    <div class="code"${code.length > 3 ? ' style="font-size:148px"' : ''}>${escapeHtml(code)}</div>
    ${caption ? `<div class="caption">${escapeHtml(caption)}</div>` : ''}
    <div class="swatches">${colors.map((color) => `<i style="background:${color}"></i>`).join('')}</div>
  </div>`;
}

/* The list must end above the footnote, so codes shrink once more than seven venues share it. */
function codeList(entries) {
  const size = Math.min(76, Math.floor(520 / entries.length));
  return `<ul class="codes" style="--code-size:${size}px">${entries.map(({ code, caption }, index) => `<li${index % 2 ? ' class="alt"' : ''}>
    <b>${escapeHtml(code)}</b>${caption ? `<span>${escapeHtml(caption)}</span>` : ''}</li>`).join('')}</ul>`;
}

function cardHtml({ kicker, title, titleZh, chips = [], stripe, footnote, panel, titleSize }) {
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
  .stage::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle at 50% 42%, rgba(217,255,67,.14), transparent 62%); }
  .badge { position: absolute; left: 56px; right: 40px; top: 50%; transform: translateY(-58%); }
  .code { color: ${ACID}; font-size: 196px; line-height: .86; font-weight: 700; letter-spacing: -.04em; }
  .caption { margin-top: 18px; color: ${PAPER}; font: 600 30px/1.1 "Familjen Grotesk", sans-serif; }
  .swatches { display: flex; gap: 8px; margin-top: 30px; }
  .swatches i { width: 44px; height: 12px; border-radius: 6px; box-shadow: inset 0 0 0 1px rgba(255,253,248,.25); }
  .codes { position: absolute; left: 56px; right: 40px; top: 54px; list-style: none; }
  .codes li { display: flex; align-items: baseline; gap: 14px; color: ${PAPER}; }
  .codes li.alt { color: ${ACID}; }
  .codes b { font-size: var(--code-size, 76px); line-height: .98; font-weight: 700; letter-spacing: -.035em; }
  .codes span { color: #b4b6b0; font: 600 17px/1 "IBM Plex Mono", monospace; letter-spacing: .08em; text-transform: uppercase; }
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
  <div class="stage">${panel}<div class="foot">${escapeHtml(footnote)}</div></div>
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
    panel: codeList(venues.map(shortForm)),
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
      panel: venueBadge(shortForm(venue), seatColors(venue)),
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

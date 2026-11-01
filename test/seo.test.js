import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { ENGLISH, getVenueText, TRADITIONAL_CHINESE, translate } from '../src/lib/i18n.js';
import {
  APPLE_TOUCH_ICON,
  DEFAULT_OG_IMAGE,
  SITE_URL,
  absoluteUrl,
  homeSeo,
  jsonLdScript,
  robotsTxt,
  sitemapUrls,
  sitemapXml,
  venueOgImagePath,
  viewerRoutes,
  viewerSeo,
  webManifest,
} from '../src/lib/seo.js';
import { venues } from '../src/venues/index.js';

const publicUrl = (path) => new URL(`../public${path}`, import.meta.url);

async function pngSize(path) {
  const data = await readFile(publicUrl(path));
  assert.equal(data.subarray(1, 4).toString('ascii'), 'PNG', `${path} is a PNG`);
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

const allPages = () => [
  homeSeo(venues),
  ...viewerRoutes(venues).map(({ venue, layout }) => viewerSeo(venue, layout)),
];

test('viewer routes cover every published layout of every registered venue', () => {
  const routes = viewerRoutes(venues).map(({ path }) => path);
  const expected = venues.flatMap((venue) => venue.layouts
    .filter((layout) => !layout.comingSoon)
    .map((layout) => `/viewer/${venue.id}/${layout.id}/`));

  assert.deepEqual(routes, expected);
  assert.ok(routes.includes('/viewer/hkc/center-stage/'));
  assert.ok(routes.includes('/viewer/awe-halls/th5600/'));
});

test('every page has a unique title, description and canonical URL', () => {
  const pages = allPages();
  for (const key of ['title', 'titleZh', 'description', 'descriptionZh', 'canonical']) {
    const values = pages.map((page) => page[key]);
    assert.equal(new Set(values).size, values.length, `${key} values are unique`);
  }
  for (const page of pages) {
    assert.ok(page.title.length <= 110, `title is concise: ${page.title}`);
    assert.ok(page.description.length >= 70 && page.description.length <= 200, `description length: ${page.description}`);
    assert.ok(page.canonical.startsWith(`${SITE_URL}/`));
    assert.ok(page.canonical.endsWith('/'));
  }
});

test('viewer metadata names the venue in English and Chinese, plus the layout when there is a choice', () => {
  const hkc = venues.find((venue) => venue.id === 'hkc');
  const endStage = hkc.layouts.find((layout) => layout.id === 'end-stage');
  const seo = viewerSeo(hkc, endStage);

  assert.equal(seo.title, 'Hong Kong Coliseum 香港體育館 · End Stage 3D Seating Plan | HK & Macau Seats');
  assert.match(seo.description, /End Stage seating plan at Hong Kong Coliseum \(香港體育館\)/);
  assert.match(seo.titleZh, /^香港體育館 · 三面台 3D 座位表/);
  assert.equal(seo.canonical, 'https://concert.mmc.dev/viewer/hkc/end-stage/');

  const kts = venues.find((venue) => venue.id === 'kts');
  const stadium = viewerSeo(kts, kts.layouts[0]);
  assert.equal(stadium.title, 'Kai Tak Stadium 啟德主場館 · 3D Seating Plan | HK & Macau Seats');

  for (const { venue, layout } of viewerRoutes(venues)) {
    const page = viewerSeo(venue, layout);
    assert.ok(page.title.includes(venue.name));
    assert.ok(page.title.includes(getVenueText(TRADITIONAL_CHINESE, venue).name));
  }
});

test('Open Graph images exist at 1200×630 for the home page and every venue', async () => {
  const paths = [DEFAULT_OG_IMAGE, ...venues.map((venue) => venueOgImagePath(venue.id))];
  for (const path of paths) {
    assert.deepEqual(await pngSize(path), { width: 1200, height: 630 }, path);
  }
  for (const page of allPages()) {
    assert.equal(page.image.url, absoluteUrl(page.image.path));
    assert.ok(paths.includes(page.image.path));
    assert.ok(page.image.alt);
  }
});

test('home and site-wide metadata cover Hong Kong and Macau venues', () => {
  const home = homeSeo(venues);
  assert.equal(home.title, `${translate(ENGLISH, 'siteName')} — Interactive 3D Seating Plans for Hong Kong & Macau Concert Venues`);
  assert.match(home.description, /^Interactive 3D seating plans for \d+ Hong Kong and Macau concert venues and \d+ layouts\./);
  assert.match(home.titleZh, /— 香港及澳門演唱會場館互動 3D 座位表$/);
  assert.match(home.descriptionZh, /^香港及澳門演唱會場地互動 3D 座位表/);
  assert.match(home.image.alt, /interactive 3D seating plans for Hong Kong and Macau concert venues$/);
  assert.match(webManifest().description, /Hong Kong and Macau concert venues\.$/);

  const site = home.jsonLd['@graph'].find((node) => node['@type'] === 'WebSite');
  assert.equal(site.description, translate(ENGLISH, 'siteDescription'));
  assert.match(site.description, /Hong Kong and Macau/);
});

test('JSON-LD places the Macau venues in Macau', () => {
  const galaxy = venues.find((venue) => venue.id === 'galaxy-arena');
  const place = viewerSeo(galaxy, galaxy.layouts[0]).jsonLd['@graph'].find((node) => node['@type'] === 'EventVenue');
  assert.deepEqual(place.address, { '@type': 'PostalAddress', addressLocality: 'Macau', addressCountry: 'MO' });
  assert.equal(place.alternateName, '銀河綜藝館');
});

test('JSON-LD describes the site and each venue as an EventVenue', () => {
  const home = homeSeo(venues).jsonLd['@graph'];
  assert.ok(home.some((node) => node['@type'] === 'WebSite' && node.url === `${SITE_URL}/`));
  const list = home.find((node) => node['@type'] === 'CollectionPage').mainEntity;
  assert.equal(list.numberOfItems, viewerRoutes(venues).length);
  assert.equal(home.filter((node) => node['@type'] === 'EventVenue').length, venues.length);

  for (const { venue, layout } of viewerRoutes(venues)) {
    const graph = viewerSeo(venue, layout).jsonLd['@graph'];
    const place = graph.find((node) => node['@type'] === 'EventVenue');
    const page = graph.find((node) => node['@type'] === 'WebPage');
    assert.equal(place.name, venue.name);
    assert.equal(place.address.addressCountry, venue.region?.country ?? 'HK');
    assert.equal(place.address.addressLocality, venue.region?.name ?? 'Hong Kong');
    assert.equal(page.about['@id'], place['@id']);
    assert.equal(page.breadcrumb.itemListElement.at(-1).item, page.url);
  }
});

test('JSON-LD serialisation cannot close its script tag', () => {
  const script = jsonLdScript({ name: '</script><script>alert(1)</script>' });
  assert.doesNotMatch(script, /<\/script/i);
  assert.deepEqual(JSON.parse(script), { name: '</script><script>alert(1)</script>' });
});

test('the sitemap lists the home page and every viewer route exactly once', () => {
  const xml = sitemapXml(venues);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.deepEqual(locs, sitemapUrls(venues));
  assert.equal(locs[0], 'https://concert.mmc.dev/');
  assert.equal(new Set(locs).size, locs.length);
  for (const { path } of viewerRoutes(venues)) assert.ok(locs.includes(absoluteUrl(path)), path);
  assert.ok(!locs.some((loc) => loc.includes('/venues/') || loc.includes('/guide')));
});

test('robots.txt allows crawling and points at the sitemap', () => {
  assert.equal(robotsTxt(), 'User-agent: *\nAllow: /\n\nSitemap: https://concert.mmc.dev/sitemap.xml\n');
});

test('the web manifest references icons that exist at their declared sizes', async () => {
  const manifest = webManifest();
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.name, 'Hong Kong & Macau Concert Seats View');
  for (const icon of manifest.icons.filter((entry) => entry.type === 'image/png')) {
    const [width, height] = icon.sizes.split('x').map(Number);
    assert.deepEqual(await pngSize(icon.src), { width, height }, icon.src);
  }
  assert.deepEqual(await pngSize(APPLE_TOUCH_ICON), { width: 180, height: 180 });
});

test('the base layout renders canonical, social and structured-data tags from the page SEO', async () => {
  const layout = await readFile(new URL('../src/layouts/BaseLayout.astro', import.meta.url), 'utf8');
  const viewerPage = await readFile(new URL('../src/pages/viewer/[venue]/[layout].astro', import.meta.url), 'utf8');

  for (const tag of [
    '<link rel="canonical" href={canonical} />',
    '<link rel="manifest" href="/site.webmanifest" />',
    '<meta property="og:url" content={canonical} />',
    '<meta property="og:image" content={image.url} />',
    '<meta name="twitter:card" content="summary_large_image" />',
    '<script type="application/ld+json" is:inline set:html={jsonLdScript(seo.jsonLd)}></script>',
  ]) {
    assert.ok(layout.includes(tag), tag);
  }
  assert.match(viewerPage, /seo=\{viewerSeo\(venue, layout\)\}/);
  assert.match(viewerPage, /viewerRoutes\(venues\)\.map/);
});

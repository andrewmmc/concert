import { ENGLISH, TRADITIONAL_CHINESE, getVenueText, translate } from './i18n.js';

export const SITE_URL = 'https://concert.mmc.dev';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const DEFAULT_OG_IMAGE = '/og/default.png';
export const THEME_COLOR = '#fffdf8';
export const BRAND_COLOR = '#ef3e2f';

const TITLE_SUFFIX = translate(ENGLISH, 'shortBrand');
const TITLE_SUFFIX_ZH = translate(TRADITIONAL_CHINESE, 'siteName');

export function absoluteUrl(path = '/') {
  return new URL(path, SITE_URL).href;
}

export function viewerPath(venueId, layoutId) {
  return `/viewer/${venueId}/${layoutId}/`;
}

export function venueOgImagePath(venueId) {
  return `/og/${venueId}.png`;
}

/**
 * Layouts that have a built viewer page, i.e. everything not marked coming soon.
 * @template {{ layouts: Array<{ id: string }> }} V
 * @param {V} venue
 * @returns {V['layouts']}
 */
export function publishedLayouts(venue) {
  return venue.layouts.filter((layout) => !('comingSoon' in layout && layout.comingSoon));
}

/**
 * @template {{ id: string, layouts: Array<{ id: string }> }} V
 * @param {V[]} venues
 * @returns {Array<{ venue: V, layout: V['layouts'][number], path: string }>}
 */
export function viewerRoutes(venues) {
  return venues.flatMap((venue) => publishedLayouts(venue).map((layout) => ({
    venue,
    layout,
    path: viewerPath(venue.id, layout.id),
  })));
}

function websiteNode() {
  return {
    '@type': 'WebSite',
    '@id': `${absoluteUrl('/')}#website`,
    url: absoluteUrl('/'),
    name: translate(ENGLISH, 'siteName'),
    alternateName: translate(TRADITIONAL_CHINESE, 'siteName'),
    description: translate(ENGLISH, 'siteDescription'),
    inLanguage: [ENGLISH, TRADITIONAL_CHINESE],
  };
}

function venueId(venue) {
  return `${absoluteUrl(viewerPath(venue.id, venue.defaultLayout))}#venue`;
}

function venueNode(venue) {
  const zh = getVenueText(TRADITIONAL_CHINESE, venue).name;
  return {
    '@type': 'EventVenue',
    '@id': venueId(venue),
    name: venue.name,
    ...(zh !== venue.name ? { alternateName: zh } : {}),
    description: venue.subtitle,
    url: absoluteUrl(viewerPath(venue.id, venue.defaultLayout)),
    image: absoluteUrl(venueOgImagePath(venue.id)),
    address: {
      '@type': 'PostalAddress',
      addressLocality: venue.region?.name ?? 'Hong Kong',
      addressCountry: venue.region?.country ?? 'HK',
    },
    ...(venue.planUrl ? { hasMap: venue.planUrl } : {}),
  };
}

function imageMeta(path, alt) {
  return {
    url: absoluteUrl(path),
    path,
    alt,
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
    type: 'image/png',
  };
}

export function homeSeo(venues) {
  const routes = viewerRoutes(venues);
  const title = `${translate(ENGLISH, 'siteName')} — Interactive 3D Seating Plans for Hong Kong & Macau Concert Venues`;
  const description = `Interactive 3D seating plans for ${venues.length} Hong Kong and Macau concert venues and ${routes.length} layouts. Search any section, row and seat and preview the stage view before you buy.`;
  const canonical = absoluteUrl('/');

  return {
    title,
    titleZh: `${TITLE_SUFFIX_ZH} — 香港及澳門演唱會場館互動 3D 座位表`,
    description,
    descriptionZh: translate(TRADITIONAL_CHINESE, 'siteDescription'),
    canonical,
    image: imageMeta(DEFAULT_OG_IMAGE, `${translate(ENGLISH, 'siteName')}: interactive 3D seating plans for Hong Kong and Macau concert venues`),
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        websiteNode(),
        {
          '@type': 'CollectionPage',
          '@id': `${canonical}#webpage`,
          url: canonical,
          name: title,
          description,
          isPartOf: { '@id': `${canonical}#website` },
          primaryImageOfPage: absoluteUrl(DEFAULT_OG_IMAGE),
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: routes.length,
            itemListElement: routes.map(({ venue, layout, path }, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              url: absoluteUrl(path),
              name: `${venue.name} — ${layout.label}`,
            })),
          },
        },
        ...venues.map(venueNode),
      ],
    },
  };
}

export function viewerSeo(venue, layout) {
  const text = getVenueText(ENGLISH, venue, layout);
  const zhText = getVenueText(TRADITIONAL_CHINESE, venue, layout);
  const zhName = zhText.name !== text.name ? zhText.name : '';
  const multiLayout = publishedLayouts(venue).length > 1;
  const nameWithZh = zhName ? `${text.name} ${zhName}` : text.name;
  const plan = multiLayout ? `${text.layoutName} 3D Seating Plan` : '3D Seating Plan';
  const planZh = multiLayout ? `${zhText.layoutName} 3D 座位表` : '3D 座位表';
  const title = `${nameWithZh} · ${plan} | ${TITLE_SUFFIX}`;
  const subject = multiLayout
    ? `the ${text.layoutName} seating plan at ${text.name}${zhName ? ` (${zhName})` : ''}`
    : `the ${text.name}${zhName ? ` (${zhName})` : ''} seating plan`;
  const description = `Explore ${subject} in 3D. Search any section, row and seat and preview the stage view before you buy concert tickets.`;
  const canonical = absoluteUrl(viewerPath(venue.id, layout.id));
  const imagePath = venueOgImagePath(venue.id);
  const homeUrl = absoluteUrl('/');

  return {
    title,
    titleZh: `${zhText.name} · ${planZh} | ${TITLE_SUFFIX_ZH}`,
    description,
    descriptionZh: `${zhText.name}${multiLayout ? zhText.layoutName : ''}互動 3D 座位表。搜尋任何區域、行及座位，購票前先查看舞台視角。`,
    canonical,
    image: imageMeta(imagePath, `${text.name} 3D seating plan preview`),
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        websiteNode(),
        {
          '@type': 'WebPage',
          '@id': `${canonical}#webpage`,
          url: canonical,
          name: title,
          description,
          isPartOf: { '@id': `${homeUrl}#website` },
          about: { '@id': venueId(venue) },
          primaryImageOfPage: absoluteUrl(imagePath),
          breadcrumb: {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: translate(ENGLISH, 'venues'), item: homeUrl },
              { '@type': 'ListItem', position: 2, name: text.name, item: absoluteUrl(viewerPath(venue.id, venue.defaultLayout)) },
              ...(multiLayout ? [{ '@type': 'ListItem', position: 3, name: text.layoutName, item: canonical }] : []),
            ],
          },
        },
        venueNode(venue),
      ],
    },
  };
}

/** Serialise JSON-LD for an inline script, escaping `<` so content cannot close the tag. */
export function jsonLdScript(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function escapeXml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function sitemapUrls(venues) {
  return [absoluteUrl('/'), ...viewerRoutes(venues).map(({ path }) => absoluteUrl(path))];
}

export function sitemapXml(venues) {
  const entries = sitemapUrls(venues).map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

export function robotsTxt() {
  return `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('/sitemap.xml')}\n`;
}

export const ICONS = [
  { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
  { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
];
export const APPLE_TOUCH_ICON = '/icons/apple-touch-icon.png';

export function webManifest() {
  return {
    name: translate(ENGLISH, 'siteName'),
    short_name: translate(ENGLISH, 'shortBrand'),
    description: translate(ENGLISH, 'siteDescription'),
    lang: ENGLISH,
    start_url: '/',
    scope: '/',
    display: 'browser',
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
      ...ICONS,
    ],
  };
}

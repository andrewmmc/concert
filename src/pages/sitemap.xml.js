import { sitemapXml } from '../lib/seo.js';
import { venues } from '../venues/index.js';

export function GET() {
  return new Response(sitemapXml(venues), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}

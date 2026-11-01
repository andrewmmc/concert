import { webManifest } from '../lib/seo.js';

export function GET() {
  return new Response(JSON.stringify(webManifest(), null, 2), {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' },
  });
}

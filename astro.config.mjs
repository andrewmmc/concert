import { defineConfig } from 'astro/config';
import { legacyRedirects } from './src/lib/redirects.js';
import { SITE_URL } from './src/lib/seo.js';
import { venues } from './src/venues/index.js';

export default defineConfig({
  site: SITE_URL,
  devToolbar: {
    enabled: false,
  },
  output: 'static',
  redirects: legacyRedirects(venues),
});

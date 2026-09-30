import { defineConfig } from 'astro/config';
import { legacyRedirects } from './src/lib/redirects.js';
import { venues } from './src/venues/index.js';

export default defineConfig({
  devToolbar: {
    enabled: false,
  },
  output: 'static',
  redirects: legacyRedirects(venues),
});

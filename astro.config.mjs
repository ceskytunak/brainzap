// @ts-check
import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { draftGate } from './src/integrations/draftGate.ts';

// Static output only: every route is prerendered and served as a flat file by
// Firebase Hosting. The domain is temporary, so it lives here and nowhere else.
export default defineConfig({
  site: process.env.BRAINZAP_SITE_URL ?? 'https://brainzap.cybrainia.cz',
  output: 'static',
  trailingSlash: 'never',
  integrations: [react(), draftGate()],
  i18n: {
    defaultLocale: 'cs',
    locales: ['cs'],
    routing: { prefixDefaultLocale: false },
  },
  build: { format: 'directory', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
});

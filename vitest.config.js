import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['tests/**/*.test.js'],
      // Pin the public settings so a developer's local .env can't change test results.
      env: {
        VITE_API_BASE_URL: '',
        VITE_SITE_URL: 'https://www.rayrealtysl.com',
        VITE_WHATSAPP_NUMBER: '94777727527',
        VITE_PHONE_NUMBER: '+94777727527',
        VITE_HASH_ROUTER: 'false',
      },
    },
  }),
);

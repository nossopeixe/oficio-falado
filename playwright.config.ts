import { defineConfig, devices } from '@playwright/test';

// Ponta a ponta com voz simulada (PROMPT_MESTRE, seção 17, marco 7).
// Usa o Chrome instalado no sistema (channel "chrome"); no CI, `npx playwright install --with-deps chromium` e troque para o Chromium.
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  fullyParallel: false,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:4173${process.env.VITE_BASE || '/oficio-falado/'}`,
    acceptDownloads: true,
    permissions: ['microphone'],
    locale: 'pt-BR',
    ...devices['Pixel 7'],
    channel: process.env.PW_CHANNEL ?? 'chrome',
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: {
    command: 'npx vite build && npx vite preview --port 4173 --strictPort',
    url: `http://localhost:4173${process.env.VITE_BASE || '/oficio-falado/'}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});

import { chromium, devices } from '@playwright/test';

const browser = await chromium.launch({
  executablePath: process.env.FINFIELD_CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
});
const url = process.env.FINFIELD_URL || 'http://127.0.0.1:4173';

try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 910 } });
  await desktop.goto(url);
  await desktop.locator('[data-view="hero"][data-renderer="webgl"]').waitFor();
  await desktop.evaluate(() => document.fonts.ready);
  await desktop.screenshot({ path: 'docs/desktop.png' });
  await desktop.evaluate(() => scrollTo({ top: 2680, behavior: 'instant' }));
  await desktop.getByText('03 / TEMPERATURE FIELD').waitFor();
  await desktop.screenshot({ path: 'docs/thermal-tour.png' });
  await desktop.getByRole('link', { name: 'Open the lab' }).click();
  await desktop.locator('.lab-view[data-renderer="webgl"]').waitFor();
  await desktop.getByRole('button', { name: 'Save baseline' }).click();
  await desktop.getByRole('button', { name: 'Long steel' }).click();
  await desktop.locator('#lab').screenshot({ path: 'docs/fin-bench.png' });

  const mobile = await browser.newPage({ ...devices['iPhone 13'], viewport: { width: 390, height: 780 }, deviceScaleFactor: 1 });
  await mobile.goto(url);
  await mobile.locator('[data-view="hero"][data-renderer="webgl"]').waitFor();
  await mobile.evaluate(() => document.fonts.ready);
  await mobile.screenshot({ path: 'docs/mobile.png' });
  await mobile.getByRole('link', { name: 'Open the lab' }).click();
  await mobile.getByRole('button', { name: 'Long steel' }).click();
  await mobile.locator('.lab-view[data-renderer="webgl"]').waitFor();
  await mobile.locator('.measurements').screenshot({ path: 'docs/mobile-lab.png' });
} finally {
  await browser.close();
}

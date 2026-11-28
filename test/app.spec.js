import { test, expect, devices } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('desktop WebGL, scroll chapters, model controls, comparison, rotation, and CSV', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Heat has a shape.' })).toBeVisible();
  await expect(page.locator('[data-view="hero"]')).toHaveAttribute('data-renderer', 'webgl');
  await page.evaluate(() => scrollTo({ top: 1300, behavior: 'instant' }));
  await expect(page.locator('[data-stage-title]')).toContainText('ONE FIN');
  await page.evaluate(() => scrollTo({ top: 2050, behavior: 'instant' }));
  await expect(page.locator('[data-stage-title]')).toContainText('TEMPERATURE FIELD');
  await page.getByRole('link', { name: 'Open the lab' }).click();
  await expect(page).toHaveURL(/#lab$/);
  await expect(page.locator('#heat')).toHaveText('7.44 W');
  await expect(page.locator('#tip-temp')).toHaveText('76.2 °C');

  const rotate = page.getByRole('button', { name: 'Rotate view' });
  await expect(rotate).toBeEnabled();
  await rotate.click();
  await page.getByRole('button', { name: 'Save baseline' }).click();
  await page.getByRole('button', { name: 'Fan-cooled' }).click();
  await expect(page.locator('#heat')).toHaveText('12.80 W');
  await expect(page.locator('#comparison-status')).toHaveText('+5.35 W vs. baseline');
  await page.locator('#probe').focus();
  await page.keyboard.press('Home');
  await expect(page.locator('#probe-temp')).toHaveText('90.0 °C');
  await page.keyboard.press('End');
  await expect(page.locator('#probe-temp')).toHaveText('65.0 °C');
  await expect(page.locator('#probe')).toHaveAttribute('aria-valuetext', /55.0 millimeters/);
  await page.locator('#plot').click({ position: { x: 45, y: 100 } });
  await expect(page.locator('#probe-temp')).toHaveText(/8[89]|90/);

  await page.getByText('Insulated', { exact: true }).click();
  await expect(page.locator('#tip-equation')).toHaveText('θ′(L) = 0');
  await expect(page.locator('#model-tip')).toHaveText('0.000 W leaves through the tip');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  const download = await downloadPromise;
  const csv = await readFile(await download.path(), 'utf8');
  expect(download.suggestedFilename()).toBe('finfield-profile.csv');
  expect(csv).toMatch(/^distance_from_base_mm,temperature_c\n0.000,90.000\n/);
  expect(csv.trim().split('\n')).toHaveLength(102);
  await page.getByRole('button', { name: 'Clear baseline' }).click();
  await expect(page.locator('#baseline-key')).toBeHidden();
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('#probe')).toHaveValue('50');
  await expect(page.locator('#heat')).toHaveText('7.44 W');
  expect(errors).toEqual([]);
});

test('mobile layout and all lab measurements with reduced motion and WebGL unavailable', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
  await context.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
      return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...options);
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4173/');
  await expect(page.locator('[data-view="hero"]')).toHaveAttribute('data-renderer', 'canvas');
  await expect(page.locator('[data-stage-title]')).toContainText('TEMPERATURE FIELD');
  await expect(page.getByRole('heading', { name: 'Heat has a shape.' })).toBeVisible();
  const size = await page.locator('.hero-track').boundingBox();
  expect(size.height).toBeLessThan(950);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('link', { name: 'Open the lab' }).click();
  await expect(page.getByRole('heading', { name: 'The fin bench.' })).toBeVisible();
  await page.getByRole('button', { name: 'Long steel' }).click();
  await expect(page.locator('#tip-temp')).toHaveText('25.3 °C');
  await expect(page.locator('.lab-view')).toHaveAttribute('data-renderer', 'canvas');
  await expect(page.getByRole('button', { name: 'Rotate view' })).toBeDisabled();
  await page.locator('#material').selectOption('copper');
  await expect(page.locator('#tip-temp')).not.toHaveText('25.3 °C');
  await page.getByText('Model assumptions and sources').click();
  await expect(page.getByText('The transverse Biot number', { exact: false })).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});

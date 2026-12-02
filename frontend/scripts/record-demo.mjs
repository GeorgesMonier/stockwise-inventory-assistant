import { mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const videoSize = { width: 1600, height: 900 };
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(scriptDir, '..');
const baseUrl = process.env.DEMO_BASE_URL ?? 'http://localhost:4200';
const outputDir = path.resolve(process.env.DEMO_OUTPUT_DIR ?? path.join(frontendDir, 'demo-recordings'));
const outputFile = path.join(outputDir, 'stockwise-demo.webm');
const question = '¿Qué productos están por debajo del stock mínimo?';

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: videoSize,
  recordVideo: { dir: outputDir, size: videoSize },
});
const page = await context.newPage();
const video = page.video();
let demoError;

try {
  const healthResponse = await page.request.get(new URL('/api/health', baseUrl).toString(), { timeout: 10_000 });
  if (!healthResponse.ok()) {
    throw new Error(`La API respondió con HTTP ${healthResponse.status()}.`);
  }
  const health = await healthResponse.json();
  if (!health.spark) {
    throw new Error('Spark aún no está listo. Espera a que el backend termine de arrancar.');
  }

  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.getByText('¡Hola! Soy tu asistente inteligente de inventario.', { exact: false }).waitFor();
  await page.waitForTimeout(1200);

  await page.getByRole('button', { name: question }).click();
  await page.locator('app-chat-page app-data-table tbody tr').first().waitFor({ timeout: 240_000 });
  await page.waitForTimeout(1800);

  await page.getByRole('link', { name: 'Panel de control' }).click();
  await page.getByRole('heading', { name: 'Panel de control', exact: true }).waitFor();
  await page.locator('.kpis .kpi').first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1800);

  await page.getByRole('link', { name: 'Inventario' }).click();
  await page.getByRole('heading', { name: 'Inventario', exact: true }).waitFor();
  await page.locator('app-data-table tbody tr').first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1800);

  await page.getByRole('link', { name: 'Historial de conversaciones' }).click();
  await page.getByRole('heading', { name: 'Historial de conversaciones', exact: true }).waitFor();
  const conversation = page.locator('.item .open').filter({ hasText: question }).first();
  await conversation.waitFor();
  await page.waitForTimeout(1200);
  await conversation.click();
  await page.locator('app-chat-page app-data-table tbody tr').first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2000);
} catch (error) {
  demoError = error;
} finally {
  await context.close();
  await browser.close();
}

const recordedFile = await video.path();
await rm(outputFile, { force: true });
await rename(recordedFile, outputFile);

if (demoError) {
  console.error(`Se guardó una grabación parcial en: ${outputFile}`);
  throw demoError;
}

console.log(`Demo grabada en: ${outputFile}`);

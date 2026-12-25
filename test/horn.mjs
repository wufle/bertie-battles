// Real button presses with sound switched on: hold, release, and leaving mid-honk.
export default async ({ page, run }) => {
  await page.click('text=Just drive'); await run(0.3); await page.click('.card .btn.primary'); await run(1); const b = await page.locator('.act.horn').boundingBox(); await page.mouse.move(b.x + 30, b.y + 20);
  for (const ms of [40, 900]) { await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); await run(0.2); } await page.locator('.power').click(); await run(1); console.log('ev', await page.evaluate(() => G.cur.power.ev)); await page.mouse.move(b.x + 30, b.y + 20); await page.mouse.down(); await page.evaluate(() => G.go('menu')); await page.mouse.up(); console.log('horn ok');
};

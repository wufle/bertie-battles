export default async ({ page, shot, run }) => {
  const st = () => page.evaluate(() => JSON.stringify({ cash: G.cash, own: G.own, off: G.off, ls: localStorage.getItem('bertie.own'), n: G.name }));
  await run(0.3); await shot('menu'); await page.click('.shedbtn'); await run(2); await shot('shed0'); await page.click('.mbuy >> nth=0'); await run(1); console.log('broke', await st()); await shot('shed1');
  await page.evaluate(() => { G.earn(2000); G.cur.shed(); }); const n = await page.locator('.mod').count(); console.log('rows', n);
  for (let i = 0; i < n; i++) { await page.locator('.minfo').nth(i).click(); await run(2.5); await page.waitForTimeout(100); if ([1, 5, 9].includes(i)) await shot('shedsel' + i); }
  await page.locator('.mbuy').nth(1).click(); await page.locator('.mbuy').nth(9).click(); console.log('bought 2', await st()); await page.locator('.mbuy').nth(1).click(); console.log('unfit', await st(), await page.evaluate(() => [G.has('bullbar'), G.has('flamingos')])); await page.locator('.mbuy').nth(1).click();
  await page.click('.sback'); await run(1); await shot('menu2'); console.log(await page.textContent('.shedbtn')); await page.click('.shedbtn'); console.log('android back', await page.evaluate(() => [gameBack(), G.cur.inShed, gameBack()]));
};

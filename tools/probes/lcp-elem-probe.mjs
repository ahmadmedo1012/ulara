import { chromium } from 'playwright-core';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
for (let run = 0; run < 3; run++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6*1024*1024/8, uploadThroughput: 750*1024/8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(() => {
    window.__lcps = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcps.push({ t: Math.round(e.startTime), tag: e.element?.tagName, id: e.element?.id, cls: (e.element?.className||'').toString().slice(0,60), size: e.size, url: e.url }); }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const lcps = await page.evaluate(() => window.__lcps);
  console.log('run', run, JSON.stringify(lcps.filter((_,i,a)=>i===a.length-1)[0]), '| chain:', lcps.map(x=>`${x.t}:${x.tag}.${x.cls}`).join(' → '));
  await ctx.close();
}
await browser.close();

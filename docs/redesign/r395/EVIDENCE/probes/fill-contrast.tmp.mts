import { chromium } from 'playwright';
const browser = await chromium.launch();
for (const theme of ['light', 'dark'] as const) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', colorScheme: theme });
  const { installMockApi, seedSession } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/mock-transport.ts');
  const { ROLE_USERS } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/api-fixtures.ts');
  await installMockApi(ctx, { sessionUser: ROLE_USERS.STUDENT, selectedInstitution: false });
  await seedSession(ctx, ROLE_USERS.STUDENT, { theme, selectedInstitution: false });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:5312/student/profile', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2600);
  const r = await page.evaluate(`(function(){
    function parse(c){var m=c.match(/rgba?\\(([\\d.]+),\\s*([\\d.]+),\\s*([\\d.]+)(?:[\/, ]+([\\d.]+))?\\)/);if(m)return{r:+m[1],g:+m[2],b:+m[3],a:m[4]===undefined?1:+m[4]};m=c.match(/color\\(srgb\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)(?:\\s*\\/\\s*([\\d.]+))?\\)/);if(m)return{r:Math.round(+m[1]*255),g:Math.round(+m[2]*255),b:Math.round(+m[3]*255),a:m[4]===undefined?1:+m[4]};return null;}
    function lum(c){var f=function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b);}
    function blend(top,over){var a=top.a+over.a*(1-top.a);return {r:(top.r*top.a+over.r*over.a*(1-top.a))/a,g:(top.g*top.a+over.g*over.a*(1-top.a))/a,b:(top.b*top.a+over.b*over.a*(1-top.a))/a,a:a};}
    function ratio(a,b){var l1=lum(a),l2=lum(b);return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);}
    var fill=document.querySelector('.r305p-hero-meter .progress-fill');
    var rail=document.querySelector('.r305p-hero-meter .progress');
    var band=fill.closest('.r305p-hero')||rail;
    var fillC=parse(getComputedStyle(fill).backgroundColor);
    var railRaw=parse(getComputedStyle(rail).backgroundColor);
    var over=null,el=rail.parentElement;
    while(el){var c=parse(getComputedStyle(el).backgroundColor);if(c&&c.a>0){over=c;break;}el=el.parentElement;}
    var railEff=railRaw.a<1?blend(railRaw,over||{r:255,g:255,b:255,a:1}):railRaw;
    var fillEff=fillC.a<1?blend(fillC,railEff):fillC;
    return {theme:document.documentElement.getAttribute('data-theme'),fill:getComputedStyle(fill).backgroundColor,rail:getComputedStyle(rail).backgroundColor,fillVsRail:+ratio(fillEff,railEff).toFixed(2)};
  })()`);
  console.log(JSON.stringify(r));
  await ctx.close();
}
await browser.close();

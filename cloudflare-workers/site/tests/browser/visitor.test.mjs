import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const root = new URL('../../../../', import.meta.url);
const types = {html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',ttf:'font/ttf',woff2:'font/woff2',png:'image/png',webp:'image/webp'};

test('dealership visitor paths', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({reducedMotion:'reduce'});
  const errors = [], requests = [];
  page.on('pageerror', error=>errors.push(error.message));
  await page.route('**/*', async route => {
    const req = route.request();
    const {hostname, pathname} = new URL(req.url());
    if (req.method() !== 'GET') requests.push(req.url());
    if (hostname !== 'postiqo.io') return route.abort();
    const file = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
    const body = await readFile(new URL('.' + file, root));
    return route.fulfill({body,contentType:types[file.split('.').pop()] || 'application/octet-stream'});
  });
  const go = path=>page.goto('https://postiqo.io'+path);
  await t.test('the sample ad shows a new price, removal and a fresh listing',async()=>{
    await go('/');
    for(const [key,cost,badge] of [['price','C$31,995','Price updated'],['sold','Sold','Listing removed'],['new','C$32,995','Listed']]){
      await page.locator('[data-sample="'+key+'"]').click();
      assert.equal(await page.locator('[data-price]').innerText(),cost);
      assert.equal(await page.locator('[data-badge]').innerText(),badge);
      assert.equal(await page.locator('[data-sample][aria-pressed=true]').count(),1);
    }
  });
  await t.test('subscription tiers agree on the homepage and comparison page',async()=>{
    for (const path of ['/','/products/']){
      await go(path);
      const input = page.locator('.team-adjust input');
      for (const [accounts,cost] of [[1,'C$129'],[2,'C$258'],[4,'C$516'],[5,'C$595'],[10,'C$1,190']]){
        await input.fill(String(accounts));
        assert.equal(await page.locator('.team-total strong').innerText(),cost);
        assert.equal((await page.locator('.team-includes').textContent()).includes('Digital Cards'),accounts>=2);
      }
      await input.fill('1.5');
      assert.equal(await input.getAttribute('aria-invalid'),'true');
      await input.fill('4');
      await page.locator('[data-adjust="1"]').click();
      assert.equal(await page.locator('.team-total strong').innerText(),'C$595');
    }
  });
  await t.test('the guide shows the Windows UI with visible highlights even on narrow screens',async()=>{
    await go('/try/');
    assert.equal(await page.locator('iframe,video,a[href*="youtu"]').count(),0);
    assert.match(await page.locator('#explore').innerText(),/Launch[\s\S]*Add from Facebook[\s\S]*Start instance/);
    assert.match(await page.locator('#request-trial').innerText(),/Welcome[\s\S]*Request a free trial[\s\S]*Request my 7-day trial/);
    for (const width of [320,390,1366]) {
      await page.setViewportSize({width,height:830});
      for (const link of await page.locator('[data-shot]').all()) {
        await link.click();
        await page.locator('dialog[open] img').evaluate(img=>img.decode());
        const inside = await page.locator('dialog .shot-ring').evaluateAll(nodes=>nodes.every(n=>{
          const box = n.getBoundingClientRect();
          return box.left>=0 && box.right<=innerWidth;
        }));
        assert.ok(inside,'highlight outside the viewport at '+width);
        await page.keyboard.press('Escape');
        await page.locator('dialog').waitFor({state:'hidden'});
      }
    }
  });
  await t.test('generator formats accurate text, validates numbers and copies locally',async()=>{
    await go('/tools/car-listing-generator/');
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copied=value;}}}));
    const form = page.locator('#listing-form'), draft=page.locator('#draft-copy'), copy=page.locator('#copy-listing');
    assert.ok(await copy.isDisabled());
    await page.locator('#listing-example').click();
    assert.match(await draft.inputValue(),/Toyota RAV4 XLE AWD[\s\S]*C\$32,995[\s\S]*38,450 km/);
    await form.locator('[name="currency"]').selectOption('USD');
    await form.locator('[name="unit"]').selectOption('mi');
    await form.locator('[name=price]').fill('0');
    assert.ok(await copy.isDisabled());
    await form.locator('[name=price]').fill('23995.5');
    await form.locator('[name=mileage]').fill('10,22');
    assert.ok(await copy.isDisabled());
    await form.locator('[name=mileage]').fill('10000');
    await form.locator('[name=features]').fill('Heated seats, Heated seats\nCamera');
    await page.locator('.listing-format label').last().click();
    const short = await draft.inputValue();
    assert.match(short,/US\$23,995\.50.*10,000 mi/);
    assert.equal(short.match(/Heated seats/g).length,1);
    assert.doesNotMatch(short,/Asking price/);
    await copy.click();
    assert.equal(await page.evaluate(()=>window.copied),short);
    await form.locator('[type=reset]').click();
    await draft.waitFor({state:'hidden'});
    assert.ok(await copy.isDisabled());
  });
  await t.test('every form uses the demo field focus ring, including grouped units', async () => {
    const focusStyle = async selector => {
      const field = page.locator(selector);
      await field.focus();
      return field.evaluate(async input => {
        await Promise.all(input.getAnimations().map(animation => animation.finished));
        const style = getComputedStyle(input);
        return [input === document.activeElement, style.borderColor, style.boxShadow, style.outlineStyle];
      });
    };
    await go('/demo/');
    const demo = await focusStyle('#contact-name');
    assert.deepEqual(demo, [true, 'rgb(115, 174, 234)', 'rgba(8, 104, 203, 0.24) 0px 0px 0px 4px', 'none']);
    assert.deepEqual(await focusStyle('#contact-product'), demo);
    for (const [url, selectors] of [
      ['/', ['#team-count', '#contact-email']],
      ['/try/', ['#trial-name', '#trial-message']],
      ['/tools/vin-decoder/', ['#vin-input']],
      ['/tools/car-payment-calculator/', ['#loan-price']],
      ['/tools/car-listing-generator/', ['[name=price]', '[name=currency]', '[name=mileage]', '[name=unit]', '[name=notes]']]
    ]) {
      await go(url);
      if (url === '/try/') await page.locator('#website-trial-request summary').click();
      for (const selector of selectors) assert.deepEqual(await focusStyle(selector), demo, url + ' ' + selector);
    }
    for (const width of [320, 390, 930, 1366]) {
      await page.setViewportSize({width, height:900});
      for (const select of await page.locator('.builder-units select').all()) {
        const fits = await select.evaluate(el => {
          const style = getComputedStyle(el);
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.font = style.font;
          const available = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          const field = el.closest('.builder-units').querySelector('input').getBoundingClientRect();
          const box = el.getBoundingClientRect();
          return style.appearance === 'none' && style.backgroundImage !== 'none'
            && style.backgroundPositionY === '50%' && parseFloat(style.paddingRight) >= 32
            && [...el.options].every(option => ctx.measureText(option.text).width <= available)
            && Math.abs(field.top-box.top) < 1 && field.height === box.height;
        });
        assert.ok(fits, 'amount and unit should align with room for the chevron at width ' + width);
      }
    }
  });
  await t.test('product and photography pages share price typography and a primary action', async () => {
    for (const width of [390, 1366]) {
      await page.setViewportSize({width,height:900});
      let expected;
      for (const product of ['publisher','cards','website','pages','photography']) {
        await go('/products/postiqo-' + product + '/');
        const price = page.locator('#pricing .plan-amount').first();
        const demo = page.locator('#pricing .site-button').first();
        if (product === 'photography') assert.ok((await demo.getAttribute('href')).startsWith('mailto:support@postiqo.io?'));
        else assert.equal(await demo.getAttribute('href'), '/demo/?product=' + product);
        const style = await price.evaluate(el => {
          const s = getComputedStyle(el);
          return [s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight,s.color,s.letterSpacing];
        });
        assert.equal(style[2],'900');
        style.push(...await demo.evaluate(el => {
          const s = getComputedStyle(el);
          return [s.fontFamily,s.fontSize,s.fontWeight,s.borderRadius,s.backgroundColor,s.minHeight];
        }));
        expected ??= style;
        assert.deepEqual(style,expected,product + ' at width ' + width);
      }
    }
  });
  await t.test('the Publisher illustration keeps its links and respects motion preferences', async () => {
    await go('/');
    const art = page.locator('.listing-flow');
    const replay = page.locator('.flow-replay');
    assert.deepEqual(await page.locator('.product-shortcuts a').evaluateAll(links=>links.map(a=>a.pathname)),
      ['publisher','cards','website','pages','photography'].map(key=>'/products/postiqo-'+key+'/'));
    assert.ok(await replay.isHidden());
    assert.equal(await art.evaluate(el=>el.getAnimations({subtree:true}).length),0);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await replay.waitFor({state:'visible'});
    const frames = await art.evaluate(el=>{
      const animations = el.getAnimations({subtree:true});
      const covers = [...el.querySelectorAll('.listing-cover')];
      animations.forEach(a=>{a.pause(); a.currentTime=1800;});
      const mid = covers.map(c=>Number(getComputedStyle(c).opacity)>0);
      animations.forEach(a=>a.finish());
      return {mid,done:covers.every(c=>getComputedStyle(c).opacity==='0')};
    });
    assert.deepEqual(frames,{mid:[false,true,true,true],done:true});
    await replay.click();
    assert.ok(await art.evaluate(el=>el.getAnimations({subtree:true}).some(a=>a.playState==='running')));
    await page.emulateMedia({reducedMotion:'reduce'});
  });
  await t.test('Products shares a text baseline with its neighbours and opens on mobile', async () => {
    for (const width of [992, 1366]) {
      await page.setViewportSize({width,height:810});
      await go('/');
      for (const open of [false, true]) {
        await page.locator('.site-products').evaluate((el, state)=>el.open=state, open);
        const positions = await page.locator('.site-nav > ul > li > a, .site-products > summary').evaluateAll(nodes => nodes.map(el=>{
          const range=document.createRange();
          range.selectNodeContents(el.firstChild);
          const text=range.getBoundingClientRect();
          return text.top + text.height / 2;
        }));
        assert.ok(positions.length >= 5);
        assert.ok(Math.max(...positions)-Math.min(...positions) < .5, 'uneven header at '+width);
      }
    }
    await page.setViewportSize({width:360,height:670});
    await go('/');
    await page.locator('.site-menu-toggle').click();
    await page.locator('.site-products summary').click();
    await page.locator('.site-products a[href$="postiqo-photography/"]').click();
    assert.equal(new URL(page.url()).pathname,'/products/postiqo-photography/');
  });
  await t.test('Loan and lease fields have room to paint all four sides of the focus ring', async () => {
    for (const width of [320, 390, 768, 1366]) {
      await page.setViewportSize({width,height:895});
      await go('/tools/car-payment-calculator/');
      for (const id of ['loan','lease']) {
        await page.locator('#tab-'+id).click();
        const panel = page.locator('#panel-'+id);
        await panel.locator('.finance-options summary').click();
        for (const field of await panel.locator('input:not([type=radio]):visible, select:visible').all()) {
          const clipped = await field.evaluate(input=>{
            input.focus({preventScroll:true});
            const r=input.getBoundingClientRect();
            for (let p=input.parentElement; p && p!==document.body; p=p.parentElement) {
              const s=getComputedStyle(p), b=p.getBoundingClientRect();
              if ((s.overflowX!=='visible' && (r.left-4 < b.left || r.right+4 > b.right))
                || (s.overflowY!=='visible' && (r.top-4 < b.top || r.bottom+4 > b.bottom))) return input.id;
            }
            return null;
          });
          assert.equal(clipped,null,'clipped field '+clipped+' at '+width);
        }
      }
    }
  });
  await t.test('photography gallery and CAD minimums work without a booking API', async () => {
    for (const width of [390, 1366]) {
      await page.setViewportSize({width,height:860});
      await go('/products/');
      await page.locator('.photo-tile .text-link').click();
      await page.locator('.shoot-thumbs a').last().click();
      assert.match(await page.locator('#shoot-featured').getAttribute('src'), /interior\.webp$/);
      await page.locator('.shoot-enlarge').click();
      await page.keyboard.press('ArrowRight');
      assert.match(await page.locator('dialog[open] img').getAttribute('src'), /exterior\.webp$/);
      await page.keyboard.press('Escape');
      await page.locator('.photo-lead a[href="#pricing"]').click();
      const cost = page.locator('#shoot-cost'), count=page.locator('#shoot-count');
      const region=page.locator('.shoot-regions label'), email=page.locator('#shoot-email');
      assert.equal(await cost.innerText(),'C$75');
      assert.equal(await count.inputValue(),'3');
      await region.last().click();
      assert.equal(await count.inputValue(),'5');
      assert.equal(await cost.innerText(),'C$125');
      await page.locator('[data-count-step="1"]').click();
      assert.equal(await cost.innerText(),'C$150');
      const draft = new URL(await email.getAttribute('href'));
      assert.equal(draft.protocol,'mailto:');
      assert.equal(draft.pathname,'support@postiqo.io');
      assert.match(draft.searchParams.get('body'),/6 vehicles in Greater Toronto Area[\s\S]*C\$150/);
      for (const invalid of ['4','5.5','0','']) {
        await count.fill(invalid);
        assert.equal(await count.getAttribute('aria-invalid'),'true');
        assert.equal(await email.getAttribute('href'),null);
        assert.ok(await page.locator('#shoot-error').isVisible());
      }
      await count.fill('9');
      await region.first().click();
      assert.equal(await count.inputValue(),'9');
      assert.equal(await cost.innerText(),'C$225');
      assert.match(decodeURIComponent(await email.getAttribute('href')),/Simcoe County/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
});

// Run from cloudflare-workers/site after installing the browser test dependencies.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = new URL('../../../', import.meta.url);
const data = async path => (await readFile(new URL(path, root))).toString('base64');
const font = await data('assets/fonts/Nunito-VariableFont_wght.ttf');
const plane = await data('postiqo-favicon-96.png');
const photographySample = await data('assets/img/cards-demo/exterior.webp');
const cards = [
  ['photography', 'SIMCOE COUNTY &amp; GTA', 'Photos at<br><em>your dealership.</em>', 'C$25 per car. Next-day delivery.', [], '/products/postiqo-photography/'],
  ['products', 'POSTIQO PRODUCTS', 'Dealer tools<br><em>and pricing.</em>', 'Software, websites and photography.', ['Publisher + Cards', 'Website + Pages', 'Photography'], '/products/'],
  ['download', 'POSTIQO PUBLISHER', 'Download<br><em>for Windows.</em>', 'Try Publisher with your own vehicles.', ['Install the app', 'Preview your cars', 'Request a trial'], '/download/'],
  ['blog', 'POSTIQO BLOG', 'Dealer stories<br><em>and guides.</em>', 'How dealers use Postiqo on the lot.', ['Dealer stories', 'Product news', 'Setup tips'], '/blog/'],
  ['setup', 'PUBLISHER FOR WINDOWS', 'Post your first<br>car with <em>Postiqo.</em>', 'A step-by-step guide to your free trial.', ['Install Publisher', 'Sign in to Facebook', 'Request a 7-day trial'], '/try/'],
  ['help', 'POSTIQO PUBLISHER', 'Get help with<br><em>Publisher.</em>', 'Find answers for your Windows app.', ['Facebook login', 'Windows setup', 'Remote support'], '/products/postiqo-publisher/docs/'],
  ['demo', 'LIVE PRODUCT WALKTHROUGH', 'See Postiqo<br><em>in action.</em>', 'Request a demo for your business.', ['Choose a product', 'Share your website', 'Arrange a time'], '/demo/'],
  ['terms', 'POSTIQO PUBLISHER', 'Publisher<br><em>terms of use.</em>', 'Subscription and platform terms.', ['Your account', 'Billing and renewal', 'Platform policies'], '/products/postiqo-publisher/terms/'],
  ['tools', 'FREE TOOLS', 'Buying or<br><em>selling a car?</em>', 'Three free tools. No account needed.', ['Payment calculator', 'VIN decoder', 'Car listing generator'], '/tools/'],
  ['car-listing-generator', 'FREE CAR LISTING GENERATOR', 'Write a listing<br><em>for your car.</em>', 'Ready to copy into Marketplace.', ['Enter vehicle details', 'Pick a format', 'Copy your listing'], '/tools/car-listing-generator/'],
];
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1200,height:630}});
  for (const [slug, label, headline, subhead, steps, route] of cards) {
    await page.setContent(`<!doctype html><html lang="en"><style>
      @font-face{font-family:Nunito;src:url(data:font/ttf;base64,${font});font-weight:200 1000}
      *{box-sizing:border-box}body{margin:0;color:#18354d;font:700 26px Nunito;padding:54px 68px;height:630px;background:radial-gradient(ellipse at 90% 55%,#d6ebff,transparent 59%),#f4f9ff}
      header{display:flex;align-items:center;font-size:43px;font-weight:950;letter-spacing:-2px;gap:12px}
      main{height:410px;display:flex;align-items:center;justify-content:space-between}
      small{font-weight:900;font-size:18px;letter-spacing:3px;color:#0868cb}
      h1{margin:20px 0;font-size:76px;font-weight:950;letter-spacing:-3px;line-height:1.06}
      em{color:#0868cb;font-style:normal}p{margin:0;color:#4c6477}
      aside{display:grid;gap:15px;position:relative;width:410px}
      section{background:white;border-radius:23px;box-shadow:0 8px 21px #194a7210;display:flex;align-items:center;gap:18px;padding:23px;font-size:25px;font-weight:850}
      span{border-radius:50%;background:#e6f2ff;color:#0868cb;width:46px;line-height:46px;text-align:center;font-size:22px}
      footer{border-top:2px solid #d7e5f3;padding-top:20px;font-size:21px;color:#45627a}
    </style><header><img width="50" height="50" src="data:image/png;base64,${plane}" alt="">postiqo</header>
    <main><div><small>${label}</small><h1>${headline}</h1><p>${subhead}</p></div>
    <aside>${slug === 'photography'
      ? '<img style="width:100%;border-radius:24px" alt="" src="data:image/webp;base64,' + photographySample + '">'
      : steps.map((v,i)=>'<section><span>'+(i+1)+'</span>'+v+'</section>').join('')}</aside></main>
    <footer>postiqo.io${route}</footer></html>`);
    await page.evaluate(()=>Promise.all([document.fonts.ready, ...Array.from(document.images, img=>img.decode())]));
    if (await page.locator('section').evaluateAll(nodes=>nodes.some(n=>n.offsetHeight>99))) throw Error(slug+' overflowed');
    await page.screenshot({path: fileURLToPath(new URL('public/og-'+slug+'.png', root))});
  }
  // Only the original stories with the default image get a dedicated preview.
  // Later editorial changes in the CMS always take precedence.
  const articles = JSON.parse(await readFile(new URL('cloudflare-workers/content/seed/articles.json',root),'utf8'));
  const covers = {};
  for(const {slug,title,category,image_url} of articles) {
    if(image_url!=='https://postiqo.io/public/og-home.png?v=3') continue;
    const path = 'public/og-blog-'+slug+'.png';
    await page.evaluate(({title,category})=>{
      const main = document.querySelector('main');
      main.innerHTML = '<div><small></small><h1></h1></div>';
      document.querySelector('small').textContent=category.toUpperCase();
      document.querySelector('h1').textContent=title;
      document.querySelector('h1').style.cssText='text-wrap:balance;max-width:1050px;margin-top:29px';
      document.querySelector('footer').textContent='postiqo.io/blog/';
    },{title,category});
    if (await page.locator('h1').evaluate(node=>node.offsetHeight>300)) throw Error(slug+' title overflowed');
    await page.screenshot({path:fileURLToPath(new URL(path,root))});
    covers[slug]=title;
  }
  await writeFile(new URL('cloudflare-workers/content/src/article-covers.js',root),
    '// Generated by the site social preview script from the six original headlines.\nexport default ' + JSON.stringify(covers,null,2)+';\n');
} finally {
  await browser.close();
}

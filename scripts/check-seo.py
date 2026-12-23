"""Check the static site's crawlable pages without a build or third-party packages."""
from collections import Counter
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from urllib.robotparser import RobotFileParser
import json
import re
import struct
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://postiqo.io'
PUBLISHER = '/products/postiqo-publisher/'
PUBLISHER_DOCS = PUBLISHER + 'docs/'
PUBLISHER_TERMS = PUBLISHER + 'terms/'
CARDS = '/products/postiqo-cards/'
WEBSITE = '/products/postiqo-website/'
LOCAL_PAGES = '/products/postiqo-pages/'
PHOTOGRAPHY = '/products/postiqo-photography/'
PRODUCTS = (PUBLISHER, CARDS, WEBSITE, LOCAL_PAGES, PHOTOGRAPHY)
DEMO = CARDS + 'demo/'
PAGES = {
    '/': 'index.html',
    '/products/': 'products/index.html',
    '/tools/': 'tools/index.html',
    '/tools/car-listing-generator/': 'tools/car-listing-generator/index.html',
    '/tools/car-payment-calculator/': 'tools/car-payment-calculator/index.html',
    '/tools/vin-decoder/': 'tools/vin-decoder/index.html',
    '/blog/': 'blog/index.html',
    PUBLISHER: 'products/postiqo-publisher/index.html',
    PUBLISHER_DOCS: 'products/postiqo-publisher/docs/index.html',
    PUBLISHER_TERMS: 'products/postiqo-publisher/terms/index.html',
    CARDS: 'products/postiqo-cards/index.html',
    WEBSITE: 'products/postiqo-website/index.html',
    LOCAL_PAGES: 'products/postiqo-pages/index.html',
    PHOTOGRAPHY: 'products/postiqo-photography/index.html',
    '/demo/': 'demo/index.html',
    '/try/': 'try/index.html',
    '/download/': 'download/index.html',
}


# Only completed articles belong in the public blog folder; drafts stay in docs/.
for article in sorted((ROOT / 'blog').glob('*.html')):
    if article.name != 'index.html':
        PAGES['/blog/' + article.name] = article.relative_to(ROOT).as_posix()


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.elements = []
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, dict(attrs)))


def text(value):
    return ' '.join(unescape(re.sub('<[^>]+>', ' ', value)).split())


def prices(value):
    return set(re.findall(r'C\$\d+(?:,\d{3})*(?:\.\d+)?', value))


parsed = {}
products = {}
all_titles, all_descriptions = [], []
social_images = set()
for route, filename in PAGES.items():
    source = (ROOT / filename).read_text(encoding='utf-8')
    page = Page(source)
    parsed[route] = page
    assert '{{' not in source, f'{filename}: unpublished placeholder'
    assert '\u2014' not in source and '\u2013' not in source, f'{filename}: long dash'
    assert not re.search(r'C?\$(?:100|90)(?![\d,.])', source), f'{filename}: outdated Publisher pricing'
    assert len(re.findall(r'<h1\b', source)) == 1, f'{filename}: one H1 required'
    titles = re.findall(r'<title>(.*?)</title>', source)
    assert len(titles) == 1 and 15 < len(text(titles[0])) < 75, f'{filename}: title'
    all_titles.append(text(titles[0]))
    metas = [(attrs.get('name', attrs.get('property')), attrs.get('content', '')) for tag, attrs in page.elements if tag == 'meta']
    keys = [key for key, _ in metas if key]
    assert len(keys) == len(set(keys)), f'{filename}: duplicate metadata'
    meta = dict(metas)
    assert 80 < len(meta['description']) < 180, f'{filename}: description'
    all_descriptions.append(meta['description'])
    assert meta['robots'].startswith('index, follow'), f'{filename}: indexing disabled'
    assert 'keywords' not in meta
    for key in ('og:title', 'og:description', 'og:image', 'og:image:alt', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt'):
        assert meta.get(key), f'{filename}: missing {key}'
    assert meta['og:url'] == ORIGIN + route
    assert meta['twitter:card'] == 'summary_large_image'
    for key in ('og:image', 'twitter:image'):
        image_url = urlsplit(meta[key])
        assert image_url.scheme == 'https' and image_url.netloc == 'postiqo.io'
        social_images.add(ROOT / image_url.path.lstrip('/'))
    assert [attrs.get('href') for tag, attrs in page.elements if tag == 'link' and attrs.get('rel') == 'canonical'] == [ORIGIN + route]
    identifiers = [attrs['id'] for _, attrs in page.elements if 'id' in attrs]
    assert not [key for key, count in Counter(identifiers).items() if count > 1], f'{filename}: duplicate IDs'
    for tag, attrs in page.elements:
        if tag == 'img':
            assert 'alt' in attrs, f'{filename}: image alt missing'
        if tag == 'video':
            assert 'autoplay' not in attrs and attrs.get('preload') == 'none', f'{filename}: video downloads eagerly'
        if tag == 'label' and 'for' in attrs:
            assert attrs['for'] in identifiers, f'{filename}: label target missing'
    schemas = [json.loads(block) for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', source, re.S)]
    assert schemas
    nodes = [node for schema in schemas for node in schema.get('@graph', [schema])]
    for landmark in ('header', 'footer'):
        shared = re.search(r'<' + landmark + r'\b.*?</' + landmark + '>', source, re.S)[0]
        shared_links = {attrs.get('href') for tag, attrs in Page(shared).elements if tag == 'a'}
        assert '/blog/' in shared_links, f'{filename}: missing Blog & News {landmark}'
        assert '/tools/' in shared_links, f'{filename}: missing Free Tools {landmark}'
        assert set(PRODUCTS) <= shared_links, f'{filename}: incomplete product {landmark}'
    if route == '/try/':
        guide = next(node for node in nodes if node.get('@type') == 'HowTo')
        assert [item['url'] for item in guide['step']] == [ORIGIN + route + '#' + key for key in ('download', 'explore', 'request-trial')]
        assert 'youtube' not in source.lower() and '<iframe' not in source
        for label in ('Launch', 'Add from Facebook', 'Start instance', 'Welcome', 'Request a free trial', 'Request my 7-day trial'):
            assert label in source.split('<main')[1], label
    if route.startswith('/blog/'):
        breadcrumb = next(node for node in nodes if node.get('@type') == 'BreadcrumbList')
        expected = ['/', '/blog/'] + ([route] if route != '/blog/' else [])
        assert [item['item'] for item in breadcrumb['itemListElement']] == [ORIGIN + item for item in expected]
        if route != '/blog/':
            article = next(node for node in nodes if node.get('@type') == 'BlogPosting')
            assert article['url'] == ORIGIN + route
            assert article['headline'] == text(re.search(r'<h1[^>]*>(.*?)</h1>', source, re.S)[1])
            assert article.get('author') and article.get('datePublished') and article.get('dateModified')
            assert article['mainEntityOfPage']['@id'] == ORIGIN + route + '#webpage'
            assert article['isPartOf']['@id'] == ORIGIN + '/blog/#blog'
            assert any(tag == 'a' and attrs.get('href') == route for tag, attrs in parsed['/blog/'].elements), f'{filename}: article missing from listing'
    if route.startswith('/tools/'):
        breadcrumb = next(node for node in nodes if node.get('@type') == 'BreadcrumbList')
        expected = ['/', '/tools/'] + ([route] if route != '/tools/' else [])
        assert [item['item'] for item in breadcrumb['itemListElement']] == [ORIGIN + item for item in expected]
        if route != '/tools/':
            app = next(node for node in nodes if node.get('@type') == 'WebApplication')
            assert app['url'] == ORIGIN + route and app['isAccessibleForFree'] is True
            assert app['offers']['price'] == '0'
            assert not any(key in app for key in ('aggregateRating', 'review'))
    if route.startswith('/products/'):
        breadcrumb = next(node for node in nodes if node.get('@type') == 'BreadcrumbList')
        trail = breadcrumb['itemListElement']
        expected = ['/', '/products/'] + ([route] if route != '/products/' else [])
        if route in (PUBLISHER_DOCS, PUBLISHER_TERMS):
            expected = ['/', '/products/', PUBLISHER, route]
        assert [item['item'] for item in trail] == [ORIGIN + item for item in expected]
        assert [item['position'] for item in trail] == list(range(1, len(trail) + 1))
    if route in ('/', '/products/'):
        listing = next(node for node in nodes if node.get('@type') == 'ItemList')
        items = [entry['item'] for entry in listing['itemListElement']]
        assert [item['url'] for item in items] == [ORIGIN + path for path in PRODUCTS]
        assert all(item['@id'] == item['url'] + '#product' and item['description'] for item in items)
        assert [item['position'] for item in listing['itemListElement']] == list(range(1, len(PRODUCTS) + 1))
        tiles = re.findall(r'<article class="product-tile [^"]+">(.*?)</article>', source, re.S)
        assert len(tiles) == len(PRODUCTS), f'{filename}: incomplete product catalog'
        for target, tile in zip(PRODUCTS, tiles):
            assert f'href="{target}"' in tile
        assert 'C$899' in text(tiles[PRODUCTS.index(LOCAL_PAGES)])
        assert all(price in text(tiles[PRODUCTS.index(PHOTOGRAPHY)]) for price in ('C$25', 'C$75', 'C$125'))
    if route in PRODUCTS:
        product = next(item for item in nodes if item.get('@id') == ORIGIN + route + '#product')
        products[route] = product
        webpage = next(item for item in nodes if item.get('@id') == ORIGIN + route + '#webpage')
        assert product['mainEntityOfPage']['@id'] == webpage['@id']
        assert webpage['mainEntity']['@id'] == product['@id']
        assert product['audience']['audienceType']
    if route == PHOTOGRAPHY:
        assert product['@type'] == 'Service' and product['url'] == ORIGIN + PHOTOGRAPHY
        assert product['areaServed'] == ['Simcoe County', 'Greater Toronto Area']
        assert [offer['eligibleRegion'] for offer in product['offers']] == product['areaServed']
        for offer, minimum in zip(product['offers'], (3, 5)):
            assert offer['priceCurrency'] == 'CAD' and offer['price'] == '25.00'
            assert offer['eligibleQuantity']['minValue'] == minimum
            assert f'C${25 * minimum}' in text(source) and f'data-min="{minimum}"' in source
            assert offer['url'] == ORIGIN + PHOTOGRAPHY + '#pricing'
        assert 'mailto:support@postiqo.io' in source and 'id="pricing"' in source
    if route == LOCAL_PAGES:
        service = products[route]
        assert service['@type'] == 'Service' and service['url'] == ORIGIN + LOCAL_PAGES
        assert service['provider']['@id'] == ORIGIN + '/#organization'
        assert 'Starting at C$899 CAD' in service['description'] and 'Hosting is free.' in service['description']
        assert 'no Postiqo markup or commission' in service['description']
        assert not any(key in service for key in ('offers', 'aggregateRating', 'review')), 'Pages uses a starting quote, with no invented offers or ratings'
        assert 'Starting at C$899' in text(source) and 'Free hosting' in text(source)
        assert 'We add no markup and take no commission.' in text(source)
        headings = [int(tag[1]) for tag, _ in page.elements if re.fullmatch(r'h[1-6]', tag)]
        assert all(next_level <= level + 1 for level, next_level in zip(headings, headings[1:])), 'Pages heading hierarchy skips a level'
        links = {attrs.get('href') for tag, attrs in page.elements if tag == 'a'}
        assert '/demo/?product=pages' in links
    if route == WEBSITE:
        service = products[route]
        assert service['@type'] == 'Service' and service['url'] == ORIGIN + WEBSITE
        assert service['provider']['@id'] == ORIGIN + '/#organization'
        assert 'C$3,499 CAD' in service['description'] and 'C$299 CAD per month' in service['description']
        assert 'offers' not in service, 'Do not turn setup plus recurring pricing into one fixed Offer'
        assert 'aggregateRating' not in service and 'review' not in service
        assert 'Starting at C$3,499' in text(source)
        assert 'Complex or custom DMS integrations may require additional setup work and will be quoted separately.' in text(source)
        headings = [int(tag[1]) for tag, _ in page.elements if re.fullmatch(r'h[1-6]', tag)]
        assert all(next_level <= level + 1 for level, next_level in zip(headings, headings[1:])), 'Website heading hierarchy skips a level'
        links = {attrs.get('href') for tag, attrs in page.elements if tag == 'a'}
        assert '/demo/?product=website' in links
    if route == CARDS:
        assert product['alternateName'] == 'Postiqo Digital Cards'
        assert product['url'] == ORIGIN + CARDS
        assert 'two active Postiqo Publisher subscriptions' in product['conditionsOfAccess']
        assert 'not sold separately' in product['conditionsOfAccess']
        assert 'C$258 per month' in product['conditionsOfAccess']
        assert 'offers' not in product, 'Cards must not advertise a standalone free offer'
        assert 'aggregateRating' not in product and 'review' not in product
    if route == PUBLISHER:
        assert product['url'] == ORIGIN + PUBLISHER
        assert product['operatingSystem'] == 'Windows'
        assert [item['price'] for item in product['offers']] == ['129.00', '119.00']
        assert all(item['priceCurrency'] == 'CAD' for item in product['offers'])
        assert all(item['url'] == ORIGIN + PUBLISHER + '#pricing' for item in product['offers'])
        assert product['offers'][0]['eligibleQuantity']['minValue'] == 1
        assert product['offers'][0]['eligibleQuantity']['maxValue'] == 4
        assert product['offers'][1]['eligibleQuantity']['minValue'] == 5
        for offer in product['offers']:
            assert offer['seller']['@id'] == ORIGIN + '/#organization'
            assert offer['priceSpecification']['price'] == offer['price']
            assert offer['priceSpecification']['billingDuration'] == 'P1M'
        assert 'aggregateRating' not in product and 'review' not in product
        faq = next(item for item in schemas if item.get('@type') == 'FAQPage')
        assert faq['about']['@id'] == product['@id']
        visible = re.findall(r'<details class="faq-item">(.*?)</details><!-- End Faq item-->', source, re.S)
        assert len(visible) == len(faq['mainEntity']) == 16
        for item, entry in zip(visible, faq['mainEntity']):
            assert text(re.search(r'<h3>(.*?)</h3>', item, re.S)[1]) == entry['name']
            answer = ' '.join(text(p) for p in re.findall(r'<p[^>]*>(.*?)</p>', item, re.S))
            assert answer == entry['acceptedAnswer']['text'], entry['name']
    print(f'PASS {route}: unique metadata, headings, social previews, structured data, and controls')

assert len(all_titles) == len(set(all_titles)), 'Repeated titles across pages'
assert len(all_descriptions) == len(set(all_descriptions)), 'Repeated descriptions across pages'

# The fictional vehicle is a usable demo, not an indexable vehicle for sale.
demo_source = (ROOT / 'products/postiqo-cards/demo/index.html').read_text(encoding='utf-8')
demo = Page(demo_source)
parsed[DEMO] = demo
demo_meta = {attrs.get('name', attrs.get('property')): attrs.get('content') for tag, attrs in demo.elements if tag == 'meta'}
assert demo_meta['robots'] == 'noindex, follow'
assert demo_meta['og:url'] == ORIGIN + DEMO
assert 'fictional' in demo_meta['description'].lower()
assert [attrs.get('href') for tag, attrs in demo.elements if tag == 'link' and attrs.get('rel') == 'canonical'] == [ORIGIN + DEMO]
assert len(re.findall(r'<h1\b', demo_source)) == 1
assert not re.search(r'data-vehicle-card|data-endpoint|data-demo-contact|class="demo-|<header|<aside', demo_source)
demo_contacts = {attrs.get('href') for tag, attrs in demo.elements if tag == 'a' and attrs.get('href', '').startswith(('tel:', 'mailto:'))}
site_contacts = {attrs.get('href') for tag, attrs in parsed['/'].elements if tag == 'a'}
assert demo_contacts == {'tel:+14374416585', 'mailto:support@postiqo.io'}
assert demo_contacts <= site_contacts, 'Demo must use the public website contacts'
assert re.search(r'<footer class="footer">Powered by <a href="https://postiqo.io/products/postiqo-cards/"[^>]*>Postiqo Cards</a></footer>', demo_source)
assert len([attrs for tag, attrs in demo.elements if tag == 'img' and attrs.get('alt', '').startswith('2023 Toyota RAV4 XLE AWD - photo')]) == 3
assert '\u2013' not in demo_source and '\u2014' not in demo_source
assert any(tag == 'a' and attrs.get('href') == DEMO for tag, attrs in parsed[CARDS].elements)
print('PASS Cards demo: noindex, self canonical, production layout, local gallery and public dealership contacts')

for route, page in parsed.items():
    for tag, attrs in page.elements:
        references = [attrs[key] for key in ('href', 'src', 'poster') if key in attrs]
        if 'srcset' in attrs:
            references += [part.strip().split()[0] for part in attrs['srcset'].split(',')]
        for value in references:
            if value.startswith(('mailto:', 'tel:', 'data:')):
                continue
            url = urlsplit(urljoin(ORIGIN + route, value))
            if url.netloc != 'postiqo.io':
                continue
            target = unquote(url.path)
            filename = PAGES.get(target, target.lstrip('/'))
            if filename.endswith('/'):
                filename += 'index.html'
            assert (ROOT / filename).is_file(), f'{route}: missing local asset or page {value}'
            if url.fragment and target in parsed:
                ids = {attrs.get('id') for _, attrs in parsed[target].elements}
                assert unquote(url.fragment) in ids, f'{route}: broken section link {value}'

sitemap = ET.parse(ROOT / 'sitemap.xml')
urls = [node.text for node in sitemap.findall('.//{*}loc')]
assert set(urls) == {ORIGIN + route for route in PAGES} and len(urls) == len(PAGES)
robots = RobotFileParser()
robots.parse((ROOT / 'robots.txt').read_text(encoding='utf-8').splitlines())
assert robots.site_maps() == [ORIGIN + '/sitemap.xml']
guide = (ROOT / 'llms.txt').read_text(encoding='utf-8')
assert all(ORIGIN + path in guide for path in PAGES if path.startswith('/tools/'))
assert guide.startswith('# Postiqo\n\n> ')
links = re.findall(r'\]\(([^)]+)\)', guide)
markdown = {path + 'index.md' for path in PRODUCTS}
assert all(ORIGIN + path in links for path in (*PRODUCTS, *markdown, PUBLISHER + '#pricing', '/try/', '/demo/'))
for link in links:
    url = urlsplit(link)
    assert url.scheme == 'https' and url.netloc == 'postiqo.io' and not url.query, link
    assert url.path in PAGES or url.path in markdown, f'llms.txt: unexpected destination {link}'
    if url.fragment:
        assert url.fragment in {attrs.get('id') for _, attrs in parsed[url.path].elements}, link
for agent in ('*', 'Googlebot', 'bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot'):
    for url in [*urls, *links, ORIGIN + '/llms.txt', ORIGIN + '/sitemap.xml']:
        assert robots.can_fetch(agent, url), f'{agent} blocked from {url}'

# Match the guide to the published rate tiers, examples and website quotes.
offers = products[PUBLISHER]['offers']
standard, volume = [item['price'].removesuffix('.00') for item in offers]
minimum = offers[1]['eligibleQuantity']['minValue']
assert f"1-{offers[0]['eligibleQuantity']['maxValue']} accounts, each costs C${standard}" in guide
assert f"{minimum}+ accounts, every account costs C${volume}" in guide
assert '2+ active Publisher accounts' in guide and '7-day trial' in guide
expected = prices(' '.join(item['description'] for item in offers))
for route in (WEBSITE, LOCAL_PAGES, PHOTOGRAPHY):
    expected.update(prices(products[route]['description']))
assert prices(guide) == expected, 'llms.txt pricing differs from product pages'
print('PASS crawler access and llms.txt links, pricing, trial and product summaries')
for filename in ('starter-page.html', 'service-details.html'):
    assert 'noindex' in (ROOT / filename).read_text(encoding='utf-8')
for image_path in social_images:
    with image_path.open('rb') as image:
        header = image.read(24)
    assert header[:8] == b'\x89PNG\r\n\x1a\n', f'{image_path}: expected PNG social image'
    assert struct.unpack('>II', header[16:24]) == (1200, 630), f'{image_path}: social image dimensions do not match metadata'
print('PASS sitemap, robots, template exclusions, all internal links/assets, and all 1200 x 630 social images')

config = (ROOT / '_config.yml').read_text(encoding='utf-8')
assert re.search(r'^\s*- docs\s*$', config, re.M), 'Draft templates must be excluded from GitHub Pages'
template = (ROOT / 'docs/blog/article-template.html').read_text(encoding='utf-8')
assert 'content="noindex, follow"' in template
assert not any(urlsplit(url).path.startswith('/docs/') or '{{' in url for url in urls)
print('PASS Blog & News navigation, published articles, and unpublished template protection')

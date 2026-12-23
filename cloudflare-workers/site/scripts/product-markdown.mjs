// Only the public product pages have Markdown alternatives. Reuse the
// product description, feature list and FAQs so pricing stays in sync.
export function productMarkdown(html, canonical, slug) {
  const nodes = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)]
    .flatMap(([, json]) => {
      const data = JSON.parse(json);
      return data['@graph'] ?? [data];
    });
  const product = nodes.find(node => node['@id'] === canonical + '#product');
  if (!product?.name || !product.description || product.url !== canonical) {
    throw new Error(`Missing product data for ${canonical}`);
  }
  const sections = [
    `# ${product.name}`,
    slug === 'photography'
      ? `[Photography service](${canonical}) | [Calculate pricing and request a shoot](${canonical}#pricing)`
      : `[Official product page](${canonical}) | [Pricing](${canonical}#pricing) | [Request a demo](https://postiqo.io/demo/?product=${slug})`,
    product.description
  ];
  if (slug === 'publisher') {
    sections.push('[Download for Windows](https://postiqo.io/download/) | [Set up Publisher and request a trial in the app](https://postiqo.io/try/) | [Get help](https://postiqo.io/products/postiqo-publisher/docs/)');
  }
  if (product.featureList?.length) {
    sections.push('## Features', product.featureList.map(item => '- ' + item).join('\n'));
  }

  // Publisher already has a validated FAQPage. The other pages use a small,
  // fixed HTML template with one paragraph and optional links per answer.
  const faq = html.match(/<section [^>]*id="faq"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
  const schema = nodes.find(node => node['@type'] === 'FAQPage');
  const questions = schema ? schema.mainEntity.map(q => [q.name, q.acceptedAnswer.text])
    : [...faq.matchAll(/<details>\s*<summary>([^<]+)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g)]
      .map(([, question, answer]) => [question, answer.replace(/<a href="(\/[^"]+)">([^<]+)<\/a>/g, '[$2](https://postiqo.io$1)')]);
  if (!questions.length || questions.length !== faq.match(/<details\b/g)?.length) {
    throw new Error(`Incomplete product FAQ for ${canonical}`);
  }
  sections.push('## Frequently asked questions');
  for (const [question, answer] of questions) {
    sections.push(`### ${question}`, answer
      .replace('the calculator above', `the [listing time calculator](${canonical}#savings)`)
      .replace('Here are a few screenshots', `[View screenshots](${canonical}#faq)`));
  }
  return sections.join('\n\n') + '\n';
}

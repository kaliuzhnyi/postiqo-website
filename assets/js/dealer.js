(() => {
  'use strict';
  const scene = document.querySelector('.publishing-scene');
  if (scene) {
    const replay = scene.querySelector('.flow-replay');
    const graphic = scene.querySelector('.listing-flow');
    replay.hidden = false;
    replay.addEventListener('click', () => {
      // Rewind just the illustration, leaving the product links stable.
      for (const animation of graphic.getAnimations({subtree: true})) {
        animation.currentTime = 0;
        animation.play();
      }
    });
  }

  const sample = document.querySelector('.listing-sample');
  if (sample) {
    const states = {
      new: ['Listed', 'C$32,995', 'Publisher posts your photos, price and description.'],
      price: ['Price updated', 'C$31,995', 'Your price drops by C$1,000. Publisher updates the ad.'],
      sold: ['Listing removed', 'Sold', 'Sold at the dealership? Publisher takes down the ad.']
    };
    const buttons = sample.querySelectorAll('[data-sample]');
    sample.querySelector('.sample-controls').hidden = false;
    buttons.forEach(button => button.addEventListener('click', () => {
      const key = button.dataset.sample;
      const [label, price, message] = states[key];
      sample.dataset.state = key;
      sample.querySelector('[data-badge]').textContent = label;
      sample.querySelector('[data-price]').textContent = price;
      document.querySelector('.sample-caption span').textContent = message;
      for (const other of buttons) other.setAttribute('aria-pressed', String(button === other));
    }));
  }

  const quote = document.querySelector('.team-quote');
  if (!quote) return;
  const input = quote.querySelector('input');
  const adjusters = quote.querySelectorAll('[data-adjust]');
  const money = value => 'C$' + value.toLocaleString('en-CA');
  function update() {
    const n = input.valueAsNumber;
    const valid = Number.isInteger(n) && input.validity.valid;
    const rate = n >= 5 ? 119 : 129;
    input.setAttribute('aria-invalid', String(!valid));
    quote.querySelector('.team-total strong').textContent = valid ? money(rate * n) : '—';
    quote.querySelector('.team-math').textContent = valid
      ? n + (n === 1 ? ' account' : ' accounts') + ' × ' + money(rate)
      : 'Enter a whole number from 1 to 999.';
    quote.querySelector('.team-includes').textContent = !valid ? '' : n >= 2
      ? 'Facebook Marketplace, Craigslist and Digital Cards' : 'Facebook Marketplace publishing';
    adjusters[0].disabled = valid && n === 1;
    adjusters[1].disabled = valid && n === Number(input.max);
  }
  quote.querySelector('.team-adjust').hidden = false;
  for (const button of adjusters) button.addEventListener('click', () => {
    input.value = String(Math.min(Number(input.max), Math.max(1, Math.trunc(input.valueAsNumber || 0) + Number(button.dataset.adjust))));
    update();
  });
  input.addEventListener('input', update);
  window.addEventListener('pageshow', update);
  update();
})();

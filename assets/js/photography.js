(() => {
  'use strict';

  // The three thumbnails link directly to the images without JavaScript.
  const gallery = document.querySelector('.shoot-gallery');
  const thumbs = Array.from(gallery.querySelectorAll('.shoot-thumbs a'));
  const featured = gallery.querySelector('#shoot-featured');
  const viewer = gallery.querySelector('dialog');
  const enlarge = gallery.querySelector('.shoot-enlarge');
  let index = 0;

  function showPhoto(next) {
    index = (next + thumbs.length) % thumbs.length;
    const selected = thumbs[index];
    for (const link of thumbs) {
      if (link === selected) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    for (const image of [featured, viewer.querySelector('img')]) {
      image.src = selected.href;
      image.alt = selected.querySelector('img').alt;
    }
    viewer.querySelector('[aria-live]').textContent = selected.textContent.trim()
      + ' • ' + (index + 1) + ' of ' + thumbs.length;
  }
  thumbs.forEach((link, pos) => link.addEventListener('click', event => {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    showPhoto(pos);
  }));
  if (typeof viewer.showModal === 'function') {
    enlarge.hidden = false;
    enlarge.addEventListener('click', () => viewer.showModal());
    featured.addEventListener('click', () => viewer.showModal());
    viewer.querySelector('[data-photo-close]').addEventListener('click', () => viewer.close());
    viewer.querySelectorAll('[data-photo-step]').forEach(button => {
      button.addEventListener('click', () => showPhoto(index + Number(button.dataset.photoStep)));
    });
    viewer.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        showPhoto(index + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    viewer.addEventListener('click', event => {
      if (event.target === viewer) viewer.close();
    });
  }

  const pricing = document.querySelector('.shoot-pricing');
  const rate = Number(pricing.dataset.rate);
  const count = pricing.querySelector('#shoot-count');
  const error = pricing.querySelector('#shoot-error');
  const estimate = pricing.querySelector('#shoot-cost');
  const summary = pricing.querySelector('#shoot-summary');
  const email = pricing.querySelector('#shoot-email');
  const address = email.getAttribute('href').split('?')[0];
  const steps = pricing.querySelectorAll('[data-count-step]');
  const money = value => 'C$' + value.toLocaleString('en-CA');

  function update() {
    const region = pricing.querySelector('[name=region]:checked');
    const min = Number(region.dataset.min);
    const vehicles = count.valueAsNumber;
    const valid = count.validity.valid && Number.isSafeInteger(vehicles * rate);
    const total = money(rate * vehicles);
    count.setAttribute('aria-invalid', String(!valid));
    error.hidden = valid;
    error.textContent = valid ? '' : 'Enter a whole number of at least ' + min + ' vehicles for ' + region.value + '.';
    steps[0].disabled = !valid || vehicles <= min;
    estimate.value = valid ? total : '—';
    summary.textContent = valid ? vehicles + ' vehicles × ' + money(rate) : 'Minimum ' + min + ' vehicles';
    if (!valid) {
      email.removeAttribute('href');
      email.setAttribute('aria-disabled', 'true');
      return;
    }
    email.removeAttribute('aria-disabled');
    const subject = 'Photo shoot request for ' + vehicles + ' vehicles in ' + region.value;
    const message = [
      'Hi Postiqo,', '',
      'I would like to schedule an on-site photo shoot for ' + vehicles + ' vehicles in ' + region.value + '.',
      'The estimated visit cost is ' + total + ' CAD.', '',
      'Dealership name and address: ',
      'Preferred date: ',
      'Contact name and phone: ', '',
      'Please confirm availability. Thank you!'
    ].join('\r\n');
    email.href = address + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message);
  }
  function changeRegion() {
    const region = pricing.querySelector('[name=region]:checked');
    const wasMinimum = count.value === count.min;
    count.min = region.dataset.min;
    // Keep a custom fleet size when it also meets the new minimum.
    if (wasMinimum || !count.validity.valid) count.value = count.min;
    update();
  }
  pricing.querySelectorAll('[name=region]').forEach(radio => radio.addEventListener('change', changeRegion));
  count.addEventListener('input', update);
  steps.forEach(button => button.addEventListener('click', () => {
    if (!count.validity.valid) count.value = count.min;
    else if (Number(button.dataset.countStep) > 0) count.stepUp();
    else count.stepDown();
    update();
  }));
  changeRegion();
  window.addEventListener('pageshow', changeRegion);
  pricing.querySelector('#shoot-calculator').hidden = false;
})();

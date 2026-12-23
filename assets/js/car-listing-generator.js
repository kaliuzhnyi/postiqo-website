(() => {
  'use strict';
  const form = document.getElementById('listing-form');
  const byId = id => document.getElementById(id);
  const draft = byId('draft-copy');
  const status = byId('draft-status');
  const error = byId('draft-error');
  const copy = byId('copy-listing');
  const fields = form.elements;
  const read = name => fields.namedItem(name).value.trim();
  const numeric = (raw, decimals = false) => {
    if (!raw) return '';
    const pattern = decimals ? /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/ : /^(?:\d+|\d{1,3}(?:,\d{3})+)$/;
    if (!pattern.test(raw)) return null;
    const n = Number(raw.replaceAll(',', ''));
    if (!Number.isSafeInteger(Math.floor(n)) || (decimals && n <= 0)) return null;
    return n.toLocaleString('en-CA', {minimumFractionDigits: decimals && n % 1 ? 2 : 0});
  };

  function render(showErrors = false) {
    const [year, make, model, trim, price, mileage, city, dealer, notes, features] =
      ['year','make','model','trim','price','mileage','city','dealer','notes','features'].map(read);
    const amount = numeric(price, true), distance = numeric(mileage);
    const invalid = [];
    const check = (key, ok, message) => {
      const field = fields.namedItem(key);
      if (!ok && (showErrors || read(key))) {
        field.setAttribute('aria-invalid','true');
        field.setAttribute('aria-describedby','draft-error');
        invalid.push({field, message});
      } else {
        field.removeAttribute('aria-invalid');
        field.removeAttribute('aria-describedby');
      }
    };
    const latest = new Date().getFullYear() + 2;
    check('year', /^\d{4}$/.test(year) && +year >= 1886 && +year <= latest, 'Enter a four-digit year between 1886 and ' + latest + '.');
    check('make', make, 'Enter the make.');
    check('model', model, 'Enter the model.');
    check('price', amount !== null, 'Use a positive price such as 24,995 or 24995.50.');
    check('mileage', distance !== null, 'Enter whole miles or kilometres, such as 38,450.');
    error.hidden = !invalid.length;
    error.textContent = invalid[0]?.message || '';
    status.textContent = '';
    if (invalid.length && showErrors) invalid[0].field.focus();
    const title = [year,make,model,trim].filter(Boolean).join(' ');
    const items = [...new Set(features.split(/[,\n]/).map(item => item.trim()).filter(Boolean))];
    const priceText = amount ? (read('currency') === 'CAD' ? 'C$' : 'US$') + amount : '';
    const mi = distance ? distance + ' ' + read('unit') : '';
    const place = [dealer,city].filter(Boolean).join(' · ');
    const short = document.querySelector('.listing-format input:checked').value === 'short';
    const lines = short
      ? [[title,priceText,mi].filter(Boolean).join(' · '), items.join(', '), notes, place, 'Message me to arrange a viewing.']
      : [title,[priceText && 'Asking price ' + priceText, mi && 'Mileage ' + mi].filter(Boolean).join('\n'),
        items.length && items.map(x => '• ' + x).join('\n'),notes,place,'Message me with questions or to book a test drive.'];
    draft.value = title && !invalid.length ? lines.filter(Boolean).join(short ? '\n' : '\n\n') : '';
    draft.hidden = !draft.value;
    byId('draft-empty').hidden = !!draft.value;
    byId('draft-count').textContent = draft.value ? draft.value.length + ' characters' : '';
    copy.disabled = !year || !make || !model || !draft.value;
    if (copy.disabled && !invalid.length && title) status.textContent = 'Add the year, make and model to copy your listing.';
    return !copy.disabled;
  }

  function example() {
    const details = {year:'2023', make:'Toyota',model:'RAV4',trim:'XLE AWD',mileage:'38,450',price:'32,995',
      features:'Heated front seats, Backup camera, Sunroof',city:'Barrie, ON', dealer:'Example Motors',currency:'CAD',unit:'km',notes:''};
    if (Object.keys(details).some(k => fields.namedItem(k).tagName !== 'SELECT' && read(k)) &&
        !confirm('Replace the current vehicle with the example?')) return;
    for (const [name,value] of Object.entries(details)) fields.namedItem(name).value = value;
    render();
    if (window.matchMedia('(max-width: 900px)').matches) byId('listing-output').scrollIntoView();
  }

  form.addEventListener('input', () => render());
  document.querySelector('.listing-format').addEventListener('change', () => render());
  form.addEventListener('reset', () => {
    document.querySelector('.listing-format input[value="details"]').checked = true;
    setTimeout(() => render(),0);
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (render(true)) { byId('listing-output').scrollIntoView(); draft.focus({preventScroll:true}); }
  });
  for (const id of ['listing-example','draft-example']) byId(id).addEventListener('click', example);
  copy.addEventListener('click', async () => {
    if (!render(true)) return;
    const value = draft.value;
    try {
      await navigator.clipboard.writeText(value);
      if (value === draft.value) status.textContent = 'Copied. Paste your ad into the listing description.';
    } catch {
      draft.focus();
      draft.select();
      status.textContent = 'Text selected. Use your device’s Copy command.';
    }
  });
  render();
})();

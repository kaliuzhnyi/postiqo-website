(() => {
  const dialog = document.getElementById('setup-zoom');
  if (!dialog?.showModal) return;
  const scroller = dialog.querySelector('.shot-scroll');
  const close = () => dialog.close();
  dialog.querySelector('button').addEventListener('click', close);
  dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('zoom-active');
    scroller.replaceChildren();
  });
  for (const link of document.querySelectorAll('[data-shot]')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      dialog.querySelector('strong').textContent = link.dataset.shot;
      const content = document.createElement('div');
      content.className = 'setup-shot';
      if (link.querySelector('img')) {
        for (const node of link.children) content.append(node.cloneNode(true));
      } else {
        const img = new Image();
        img.src = link.href;
        img.alt = link.dataset.shot;
        content.append(img);
      }
      scroller.replaceChildren(content);
      dialog.showModal();
      document.documentElement.classList.add('zoom-active');
      // On phones, open the instance manager on the side with both buttons.
      const start = content.querySelector('.add-ring') ? scroller.scrollWidth : 0;
      scroller.scrollTo(start, 0);
      dialog.querySelector('button').focus({preventScroll: true});
    });
  }
})();

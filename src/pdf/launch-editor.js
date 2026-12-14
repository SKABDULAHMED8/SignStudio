document.addEventListener('click', event => {
  const target = event.target.closest('[data-open="pdf"], [data-view="pdf"]');
  if (!target) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  window.location.assign(new URL('pdf-editor.html', document.baseURI).href);
}, true);

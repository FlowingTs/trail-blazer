(() => {
  const theme = new URLSearchParams(location.search).get('theme');
  let saved;
  try { saved = localStorage.getItem('tb.theme'); } catch {}
  document.documentElement.dataset.theme = ['light','dark'].includes(theme) ? theme :
    saved === 'dark' ? 'dark' : 'light';
})();

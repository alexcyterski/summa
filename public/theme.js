try {
  const saved = localStorage.getItem('summa-theme')
  if (['sky', 'mint', 'indigo', 'solar', 'ice', 'paper'].includes(saved))
    document.documentElement.dataset.theme = saved
} catch {
  /* Private mode */
}

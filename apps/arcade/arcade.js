const games = [...document.querySelectorAll('nav a')];
document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const columns = Number(getComputedStyle(document.documentElement).getPropertyValue('--cols'));
  const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: columns, ArrowUp: -columns };
  if (!Object.hasOwn(steps, event.key)) return;
  event.preventDefault();
  const current = games.indexOf(document.activeElement);
  games[current === -1 ? 0 : (current + steps[event.key] + games.length) % games.length].focus();
});

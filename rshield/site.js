const language = document.querySelector('.language');
document.addEventListener('pointerdown', event => {
  if (!language.contains(event.target)) language.open = false;
});
language.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !language.open) return;
  language.open = false;
  language.querySelector('summary').focus();
});

const rail = document.querySelector('.rail');
const cards = [...rail.children];
const controls = document.querySelector('.controls');
const [previous, next] = controls.querySelectorAll('button');
const position = controls.querySelector('.position');
let current = 0;

function update() {
  const pitch = cards[1].offsetLeft - cards[0].offsetLeft;
  // Cards only sit side by side once the stylesheet has loaded.
  if (pitch <= 0) return;
  current = Math.max(0, Math.min(cards.length - 1, Math.round(rail.scrollLeft / pitch)));
  previous.disabled = current === 0;
  next.disabled = current === cards.length - 1;
  position.textContent = `${current + 1} / ${cards.length}`;
}

function show(index) {
  rail.scrollTo({ left: cards[index].offsetLeft - cards[0].offsetLeft });
}

previous.addEventListener('click', () => show(current - 1));
next.addEventListener('click', () => show(current + 1));
rail.addEventListener('scroll', update, { passive: true });
new ResizeObserver(update).observe(rail);
controls.hidden = false;

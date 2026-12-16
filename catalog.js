const search = document.querySelector('.tool-search');
const query = document.querySelector('#tool-query');
const count = document.querySelector('#tool-count');
const empty = document.querySelector('.empty-tools');
const viewer = document.querySelector('.viewer');
const shot = viewer.querySelector('.viewer-shot');
const title = viewer.querySelector('#viewer-title');
const categoryLabel = viewer.querySelector('#viewer-category');
const position = viewer.querySelector('#viewer-position');
const previous = viewer.querySelector('#previous-tool');
const next = viewer.querySelector('#next-tool');
const original = viewer.querySelector('#viewer-original');
const openApp = viewer.querySelector('#viewer-open');

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

const groups = Array.from(document.querySelectorAll('.tool-group'), group => {
  const category = group.querySelector('h3').textContent;
  const header = group.querySelector('header').textContent;
  const shortcut = document.querySelector(`.category-index a[href="#${group.getAttribute('aria-labelledby')}"]`);
  const tools = Array.from(group.querySelectorAll('li'), item => {
    const link = item.querySelector('a');
    const name = link.textContent;
    const app = link.getAttribute('href');
    const id = new URL(app).hostname;
    const image = `assets/tools/${id}.jpg`;
    const text = normalize(`${name} ${id} ${item.dataset.keywords ?? ''} ${header}`);
    const thumbnail = document.createElement('img');
    thumbnail.className = 'tool-thumb';
    thumbnail.alt = '';
    thumbnail.width = 480;
    thumbnail.height = 280;
    thumbnail.loading = 'lazy';
    thumbnail.decoding = 'async';
    thumbnail.src = `assets/thumbs/${id}.jpg`;
    const label = document.createElement('span');
    label.className = 'tool-name';
    label.textContent = name;
    link.classList.add('tool-shot');
    link.href = image;
    link.replaceChildren(thumbnail, label);
    const tool = { id, item, name, app, image, category, text };
    bindPreview(link, tool, () => allTools.filter(({ item }) => !item.hidden));
    return tool;
  });
  return { group, shortcut, tools };
});

const allTools = groups.flatMap(({ tools }) => tools);
let previewTools = [];
let viewedIndex = 0;
let opener;

function bindPreview(link, tool, getTools) {
  if (typeof viewer.showModal !== 'function') return;
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    previewTools = getTools();
    opener = link;
    showImage(previewTools.indexOf(tool));
    viewer.showModal();
  });
}

function showImage(index) {
  const tool = previewTools[index];
  if (!tool) return;
  viewedIndex = index;
  title.textContent = tool.name;
  categoryLabel.textContent = tool.category;
  shot.alt = `Ảnh chụp giao diện ${tool.name} trong Rtool`;
  shot.src = tool.image;
  original.href = tool.image;
  openApp.href = tool.app;
  position.textContent = `${index + 1} / ${previewTools.length}`;
  previous.setAttribute('aria-disabled', index === 0);
  next.setAttribute('aria-disabled', index === previewTools.length - 1);
}

previous.addEventListener('click', () => showImage(viewedIndex - 1));
next.addEventListener('click', () => showImage(viewedIndex + 1));
viewer.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  if (direction !== 0) {
    event.preventDefault();
    showImage(viewedIndex + direction);
  }
});
viewer.addEventListener('close', () => opener?.focus({ preventScroll: true }));

function filterTools() {
  const terms = normalize(query.value).trim().split(/\s+/).filter(Boolean);
  let total = 0;
  for (const { group, shortcut, tools } of groups) {
    let matches = 0;
    for (const { item, text } of tools) {
      const match = terms.every(term => text.includes(term));
      item.hidden = !match;
      if (match) matches++;
    }
    group.hidden = matches === 0;
    shortcut.hidden = group.hidden;
    total += matches;
  }
  count.textContent = terms.length ? `${total} công cụ phù hợp` : '';
  empty.hidden = total > 0;
}

query.addEventListener('input', filterTools);
filterTools();
search.hidden = false;

const rail = document.querySelector('#showcase-rail');
const cards = [...rail.children];
const highlights = cards.map(card => card.querySelector('[data-preview]'));
const featuredTools = highlights.map(link => allTools.find(({ id }) => id === link.dataset.preview));
highlights.forEach((link, index) => bindPreview(link, featuredTools[index], () => featuredTools));

const controls = document.querySelector('.showcase-controls');
const dotsContainer = controls.querySelector('.rail-dots');
const prevCard = controls.querySelector('#previous-feature');
const nextCard = controls.querySelector('#next-feature');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let activeCard = -1;

function scrollToCard(index, animate = false) {
  if (!cards[index]) return;
  const smooth = animate && !reducedMotion.matches;
  rail.scrollTo({
    left: cards[index].offsetLeft - cards[0].offsetLeft,
    behavior: smooth ? 'smooth' : 'instant',
  });
  if (!smooth) syncRail();
}

const dots = cards.map((card, index) => {
  const dot = document.createElement('button');
  dot.type = 'button';
  dot.setAttribute('aria-label', card.querySelector('h3').textContent);
  dot.setAttribute('aria-controls', rail.id);
  dot.addEventListener('click', () => scrollToCard(index, true));
  return dot;
});
dotsContainer.append(...dots);

function syncRail() {
  const origin = cards[0].offsetLeft;
  const closest = cards.reduce((nearest, card, index) => {
    const distance = Math.abs(card.offsetLeft - origin - rail.scrollLeft);
    return distance < Math.abs(cards[nearest].offsetLeft - origin - rail.scrollLeft) ? index : nearest;
  }, 0);
  if (closest === activeCard) return;
  activeCard = closest;
  dots.forEach((dot, index) => {
    dot.setAttribute('aria-current', index === activeCard);
    highlights[index].tabIndex = index === activeCard ? 0 : -1;
  });
  prevCard.setAttribute('aria-disabled', activeCard === 0);
  nextCard.setAttribute('aria-disabled', activeCard === cards.length - 1);
}

prevCard.addEventListener('click', () => scrollToCard(activeCard - 1));
nextCard.addEventListener('click', () => scrollToCard(activeCard + 1));
rail.addEventListener('scroll', syncRail, { passive: true });
rail.addEventListener('keydown', event => {
  if (event.target !== rail || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  if (!direction) return;
  event.preventDefault();
  scrollToCard(activeCard + direction);
});

syncRail();
controls.hidden = false;

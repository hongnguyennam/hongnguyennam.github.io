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
    scheduleAutoplay();
  });
}

function showImage(index) {
  const tool = previewTools[index];
  if (!tool) return;
  viewedIndex = index;
  title.textContent = tool.name;
  categoryLabel.textContent = tool.category;
  shot.alt = `Ảnh chụp giao diện ${tool.name} trong RTool`;
  shot.src = tool.image;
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
const controls = document.querySelector('.showcase-controls');
const prevCard = controls.querySelector('#previous-feature');
const nextCard = controls.querySelector('#next-feature');
const play = controls.querySelector('#play-feature');
const dotsContainer = controls.querySelector('.rail-dots');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const dwell = 5000;

const leads = new Map([...rail.querySelectorAll('[data-preview]')].map(link => [link.dataset.preview, link.closest('article')]));
const toolsById = new Map(allTools.map(tool => [tool.id, tool]));
const slideTools = [...leads.keys()].map(id => toolsById.get(id)).concat(allTools.filter(({ id }) => !leads.has(id)));
const themes = ['ice', 'lilac', 'sky', 'mint', 'sand'];
const cards = slideTools.map((tool, index) => {
  if (leads.has(tool.id)) return leads.get(tool.id);

  const card = document.createElement('article');
  card.className = `feature ${themes[index % themes.length]}`;
  const copy = document.createElement('div');
  copy.className = 'feature-copy';
  const heading = document.createElement('h3');
  heading.textContent = tool.name;
  const category = document.createElement('p');
  category.textContent = tool.category;
  copy.append(heading, category);

  const link = document.createElement('a');
  link.className = 'window';
  link.href = tool.image;
  const image = document.createElement('img');
  image.width = 2400;
  image.height = 1400;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.alt = `Ảnh chụp giao diện ${tool.name} trong RTool`;
  image.src = tool.image;
  link.append(image);
  card.append(copy, link);
  rail.append(card);
  return card;
});

const windows = cards.map(card => card.querySelector('.window'));
windows.forEach((link, index) => bindPreview(link, slideTools[index], () => slideTools));

const slideCount = cards.length;
const dots = Array.from({ length: Math.min(5, slideCount) }, () => {
  const dot = document.createElement('button');
  dot.type = 'button';
  dot.setAttribute('aria-controls', rail.id);
  dot.addEventListener('click', () => scrollToCard(Number(dot.value)));
  return dot;
});
dotsContainer.append(...dots);
// A copy of the beginning lets the last slide roll forward without crossing the whole rail.
const [loopStart, loopPeek] = cards.slice(0, 2).map(card => {
  const copy = card.cloneNode(true);
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  copy.querySelector('img').loading = 'lazy';
  rail.append(copy);
  return copy;
});
loopPeek.classList.add('feature-tail');

let activeCard = -1;
let destination = null;
let playing = true;
let inView = false;
let hovering = false;
let contact = null;
let autoplayTimer;
let settleTimer;

function scheduleAutoplay() {
  clearTimeout(autoplayTimer);
  if (!playing || reducedMotion.matches || !inView || document.hidden || hovering || contact !== null ||
      destination !== null || settleTimer !== undefined || viewer.open ||
      rail.contains(document.activeElement) || dotsContainer.contains(document.activeElement)) return;
  autoplayTimer = setTimeout(() => scrollToCard(activeCard + 1), dwell);
}

function scrollToCard(index) {
  if (index < 0 || index > slideCount) return;
  const card = cards[index] ?? loopStart;
  const left = card.offsetLeft - cards[0].offsetLeft;
  clearTimeout(autoplayTimer);
  if (Math.abs(rail.scrollLeft - left) < 1) {
    settleRail();
    return;
  }
  destination = index;
  rail.scrollTo({ left, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

function syncRail() {
  const stride = cards[1].offsetLeft - cards[0].offsetLeft;
  const nearest = Math.max(0, Math.round(rail.scrollLeft / stride));
  const index = nearest >= slideCount ? 0 : nearest;
  if (index === activeCard) return;
  if (activeCard >= 0) windows[activeCard].tabIndex = -1;
  else windows.forEach(link => { link.tabIndex = -1; });
  activeCard = index;
  windows[index].tabIndex = 0;
  syncDots(index);
  prevCard.setAttribute('aria-disabled', index === 0);
}

function syncDots(index) {
  const focused = document.activeElement;
  const focusedSlide = dots.includes(focused) ? Number(focused.value) : -1;
  const start = Math.max(0, Math.min(index - Math.floor(dots.length / 2), slideCount - dots.length));
  dots.forEach((dot, slot) => {
    const slide = start + slot;
    dot.value = slide;
    dot.setAttribute('aria-label', `${slide + 1}: ${slideTools[slide].name}`);
    dot.setAttribute('aria-current', slide === index);
    dot.classList.toggle('is-edge', (slot === 0 && start > 0) ||
      (slot === dots.length - 1 && slide < slideCount - 1));
  });
  if (focusedSlide >= start && focusedSlide < start + dots.length && dots[focusedSlide - start] !== focused) {
    dots[focusedSlide - start].focus({ preventScroll: true });
  }
}

function settleRail() {
  clearTimeout(settleTimer);
  settleTimer = undefined;
  destination = null;
  // Preserve the visual position while returning the clone to its original.
  if (rail.scrollLeft >= loopStart.offsetLeft - cards[0].offsetLeft - 1) {
    rail.scrollTo({ left: 0, behavior: 'instant' });
  }
  syncRail();
  scheduleAutoplay();
}

function step(direction) {
  scrollToCard((destination ?? activeCard) + direction);
}

function syncPlayButton() {
  play.hidden = reducedMotion.matches;
  play.classList.toggle('is-paused', !playing);
  play.setAttribute('aria-label', playing ? 'Tạm dừng tự chuyển ảnh' : 'Bật tự chuyển ảnh');
  scheduleAutoplay();
}

function finishContact(event) {
  if (event.pointerId !== contact) return;
  contact = null;
  scheduleAutoplay();
}

prevCard.addEventListener('click', () => step(-1));
nextCard.addEventListener('click', () => step(1));
play.addEventListener('click', () => {
  playing = !playing;
  syncPlayButton();
});
rail.addEventListener('scroll', () => {
  clearTimeout(autoplayTimer);
  clearTimeout(settleTimer);
  syncRail();
  settleTimer = setTimeout(settleRail, 140);
}, { passive: true });
for (const region of [rail, dotsContainer]) {
  region.addEventListener('pointerenter', event => {
    hovering = event.pointerType === 'mouse';
    scheduleAutoplay();
  });
  region.addEventListener('pointerleave', () => {
    hovering = false;
    scheduleAutoplay();
  });
  region.addEventListener('focusin', scheduleAutoplay);
  region.addEventListener('focusout', () => queueMicrotask(scheduleAutoplay));
}
rail.addEventListener('pointerdown', event => {
  contact = event.pointerId;
  scheduleAutoplay();
});
window.addEventListener('pointerup', finishContact);
window.addEventListener('pointercancel', finishContact);
rail.addEventListener('keydown', event => {
  if (event.target !== rail || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === 'Tab' && destination !== null) {
    event.preventDefault();
    windows[destination % slideCount].focus({ preventScroll: true });
    return;
  }
  const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  if (!direction) return;
  event.preventDefault();
  step(direction);
});
document.addEventListener('visibilitychange', scheduleAutoplay);
viewer.addEventListener('close', scheduleAutoplay);
reducedMotion.addEventListener('change', syncPlayButton);
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting && entry.intersectionRatio >= .25;
  scheduleAutoplay();
}, { threshold: .25 }).observe(rail);

syncRail();
syncPlayButton();
controls.hidden = false;

const siteRoot = new URL('.', document.currentScript.src).href;
const strings = {
  en: {
    screenshot: name => `Screenshot of ${name} in RTool`,
    pause: 'Pause slideshow',
    play: 'Play slideshow',
  },
  vi: {
    screenshot: name => `Ảnh chụp giao diện ${name} trong RTool`,
    pause: 'Tạm dừng tự chuyển ảnh',
    play: 'Bật tự chuyển ảnh',
  },
}[document.documentElement.lang];

const language = document.querySelector('.language');
document.addEventListener('pointerdown', event => {
  if (!language.contains(event.target)) language.open = false;
});
language.addEventListener('focusout', event => {
  if (event.relatedTarget && !language.contains(event.relatedTarget)) language.open = false;
});
language.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !language.open) return;
  language.open = false;
  language.querySelector('summary').focus();
});

const viewer = document.querySelector('.viewer');
const shot = viewer.querySelector('.viewer-shot');
const title = viewer.querySelector('#viewer-title');
const categoryLabel = viewer.querySelector('#viewer-category');
const position = viewer.querySelector('#viewer-position');
const previous = viewer.querySelector('#previous-tool');
const next = viewer.querySelector('#next-tool');
const openApp = viewer.querySelector('#viewer-open');

const allTools = Array.from(document.querySelectorAll('.tool-group li a'), link => {
  const app = link.getAttribute('href');
  const id = new URL(app).hostname;
  return { id, app, name: link.textContent, image: `${siteRoot}assets/tools/${id}.jpg`, category: link.closest('.tool-group').querySelector('h3').textContent };
});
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
  shot.alt = strings.screenshot(tool.name);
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
for (const link of document.querySelectorAll('.story-shot')) {
  bindPreview(link, toolsById.get(link.dataset.tool), () => allTools);
}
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
  image.alt = strings.screenshot(tool.name);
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
  play.setAttribute('aria-label', playing ? strings.pause : strings.play);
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

const workflow = document.querySelector('.workflow-layout');
const steps = [...workflow.querySelectorAll('.workflow-step')];
const settingsStage = document.createElement('figure');
settingsStage.className = 'workflow-shot';
const settingsLink = document.createElement('a');
const settingsImages = steps.map(step => step.querySelector('img').cloneNode());
settingsLink.append(...settingsImages);
settingsStage.append(settingsLink);
workflow.append(settingsStage);
workflow.classList.add('is-scroll-linked');

let currentSettings = -1;
let settingsFrame = 0;

function syncSettings() {
  settingsFrame = 0;
  const frame = settingsStage.getBoundingClientRect();
  if (!frame.height || frame.bottom <= 0 || frame.top >= innerHeight) return;
  const center = frame.top + frame.height / 2;
  let index = 0;
  let closest = Infinity;
  steps.forEach((step, i) => {
    const row = step.getBoundingClientRect();
    const distance = Math.abs(row.top + row.height / 2 - center);
    if (distance < closest) {
      index = i;
      closest = distance;
    }
  });
  if (index === currentSettings) return;
  if (currentSettings >= 0) steps[currentSettings].classList.remove('is-current');
  currentSettings = index;
  steps[index].classList.add('is-current');
  settingsImages.forEach((image, i) => {
    image.classList.toggle('is-current', i === index);
    image.setAttribute('aria-hidden', i !== index);
  });
  settingsLink.href = settingsImages[index].src;
}

function scheduleSettings() {
  if (!settingsFrame) settingsFrame = requestAnimationFrame(syncSettings);
}

addEventListener('scroll', scheduleSettings, { passive: true });
addEventListener('resize', scheduleSettings, { passive: true });
syncSettings();

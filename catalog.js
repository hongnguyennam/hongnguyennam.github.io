const search = document.querySelector('.tool-search');
const query = document.querySelector('#tool-query');
const count = document.querySelector('#tool-count');
const empty = document.querySelector('.empty-tools');

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

const groups = Array.from(document.querySelectorAll('.tool-group'), group => {
  const category = group.querySelector('header').textContent;
  const tools = Array.from(group.querySelectorAll('li'), item => {
    const link = item.querySelector('a');
    const text = normalize(`${link.textContent} ${link.getAttribute('href').slice(8)} ${item.dataset.keywords ?? ''} ${category}`);
    return { item, text };
  });
  return { group, tools };
});

function filterTools() {
  const terms = normalize(query.value).trim().split(/\s+/).filter(Boolean);
  let total = 0;
  for (const { group, tools } of groups) {
    let matches = 0;
    for (const { item, text } of tools) {
      const match = terms.every(term => text.includes(term));
      item.hidden = !match;
      if (match) matches++;
    }
    group.hidden = matches === 0;
    total += matches;
  }
  count.textContent = terms.length ? `${total} công cụ phù hợp` : '';
  empty.hidden = total > 0;
}

query.addEventListener('input', filterTools);
filterTools();
search.hidden = false;

import { art, renderSky } from './world.js';

// The six garden positions are taken from the planted flowers in the mockup.
const gardenSpots = [
  [41.3, 80, 'violet'], [82.7, 84, 'rose'], [22, 94.3, 'rose'],
  [62, 90.4, 'poppy'], [6.6, 87.5, 'daisy'], [93.5, 90.4, 'daisy']
];
const skySpots = [
  [50, 38, 1.12], [19, 28, .94], [80, 25, 1.05], [67, 54, .92],
  [10, 57, .84], [92, 51, .92], [34, 72, .93], [78, 77, 1.04],
  [39, 22, .72], [22, 48, .69], [52, 78, .81], [61, 25, .70]
];
const laterFlowers = ['sunflower', 'tulip', 'cornflower', 'lavender', 'lily', 'daffodil'];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function createRewardView(world, getRewards) {
  const view = document.getElementById('reward-world');
  const title = document.getElementById('reward-title');
  const count = document.getElementById('reward-count');
  const empty = document.getElementById('reward-empty');
  const items = document.getElementById('reward-items');
  const sky = document.getElementById('reward-sky');
  const pages = document.getElementById('reward-pages');
  const pageLabel = document.getElementById('reward-page');
  const previous = document.getElementById('reward-prev');
  const next = document.getElementById('reward-next');
  const tabs = [...view.querySelectorAll('[data-rewards]')];
  const trigger = document.getElementById('collection-link');
  let type = 'flower';
  let page = 0;

  function isOpen() {
    return document.body.dataset.view === 'collection';
  }

  function drawSky() {
    if (isOpen() && type === 'star') renderSky(sky, 'night');
  }

  function render() {
    const garden = type === 'flower';
    const spots = garden ? gardenSpots : skySpots;
    const entries = getRewards().filter(reward => reward.type === type)
      .sort((a, b) => b.date.localeCompare(a.date));
    const pageCount = Math.max(1, Math.ceil(entries.length / spots.length));
    page = Math.min(page, pageCount - 1);
    view.dataset.type = type;
    title.textContent = garden ? 'My garden' : 'My sky';
    count.textContent = `${entries.length} ${type}${entries.length === 1 ? '' : 's'} collected`;
    empty.hidden = entries.length > 0;
    empty.textContent = `Catch every task item in a day to earn a ${type}.`;
    pages.hidden = pageCount === 1;
    pageLabel.textContent = `${page + 1} / ${pageCount}`;
    previous.disabled = page === 0;
    next.disabled = page === pageCount - 1;
    tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.rewards === type)));

    const visible = entries.slice(page * spots.length, (page + 1) * spots.length);
    items.replaceChildren(...visible.map((reward, index) => {
      const [x, y, detail] = spots[index];
      const item = document.createElement('li');
      const image = document.createElement('img');
      const flower = garden && (page === 0 ? detail : laterFlowers[(index + page - 1) % laterFlowers.length]);
      const date = dateFormat.format(new Date(`${reward.date}T12:00:00`));
      image.src = garden ? `assets/world/flowers/${flower}.png` : art.star;
      image.alt = `${garden ? 'Flower' : 'Star'} earned ${date}`;
      image.title = date;
      item.style.setProperty('--reward-x', `${x}%`);
      item.style.setProperty('--reward-y', `${y}%`);
      item.style.setProperty('--reward-size', garden ? '1' : detail);
      item.style.setProperty('--reward-delay', `${index * -1.13}s`);
      item.append(image);
      return item;
    }));
    drawSky();
  }

  function open(kind) {
    type = kind;
    page = 0;
    document.body.dataset.view = 'collection';
    render();
    view.inert = false;
    title.focus({ preventScroll: true });
    world.inert = true;
  }

  function close() {
    delete document.body.dataset.view;
    world.inert = false;
    trigger.focus({ preventScroll: true });
    view.inert = true;
  }

  document.getElementById('reward-back').addEventListener('click', close);
  tabs.forEach(tab => tab.addEventListener('click', () => {
    if (type === tab.dataset.rewards) return;
    type = tab.dataset.rewards;
    page = 0;
    render();
  }));
  previous.addEventListener('click', () => { page--; render(); });
  next.addEventListener('click', () => { page++; render(); });
  window.addEventListener('resize', drawSky);
  window.addEventListener('pailo-art-ready', drawSky);
  return { open, close, isOpen };
}

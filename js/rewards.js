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

export function createRewardView(world, getRewards, canSaveRewards, openAccount) {
  const view = document.getElementById('reward-world');
  const title = document.getElementById('reward-title');
  const count = document.getElementById('reward-count');
  const empty = document.getElementById('reward-empty');
  const login = document.getElementById('reward-login');
  const items = document.getElementById('reward-items');
  const sky = document.getElementById('reward-sky');
  const pages = document.getElementById('reward-pages');
  const pageLabel = document.getElementById('reward-page');
  const previous = document.getElementById('reward-prev');
  const next = document.getElementById('reward-next');
  const tabs = [...view.querySelectorAll('[data-rewards]')];
  const trigger = document.getElementById('collection-link');
  const weatherButton = document.getElementById('reward-weather');
  const weather = document.getElementById('weather-particles');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let weatherTimer;
  let type = 'flower';
  let page = 0;
  let swipe;
  let friend;

  function isOpen() {
    return document.body.dataset.view === 'collection';
  }

  function drawSky() {
    if (isOpen() && type === 'star') renderSky(sky, 'night');
  }

  function render() {
    const garden = type === 'flower';
    const spots = garden ? gardenSpots : skySpots;
    const entries = (friend?.entries ?? getRewards()).filter(reward => reward.type === type)
      .sort((a, b) => b.date.localeCompare(a.date));
    const pageCount = Math.max(1, Math.ceil(entries.length / spots.length));
    page = Math.min(page, pageCount - 1);
    view.dataset.type = type;
    weatherButton.setAttribute('aria-label', garden ? 'Make it rain' : 'Make it snow');
    title.textContent = friend ? `${friend.name}’s ${garden ? 'garden' : 'sky'}` : (garden ? 'My garden' : 'My sky');
    count.textContent = `${entries.length} ${type}${entries.length === 1 ? '' : 's'} collected`;
    empty.hidden = entries.length > 0;
    empty.textContent = friend ? 'Nothing collected here yet.' : canSaveRewards()
      ? `Catch every task item in a day to earn a ${type}.`
      : 'Sign in to save your collection.';
    if (login) login.hidden = Boolean(friend) || canSaveRewards();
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

  function open(kind, collection) {
    friend = collection;
    type = kind;
    page = 0;
    document.body.dataset.view = 'collection';
    render();
    view.inert = false;
    title.focus({ preventScroll: true });
    world.inert = true;
  }

  function close() {
    swipe = undefined;
    friend = undefined;
    clearWeather();
    delete document.body.dataset.view;
    world.inert = false;
    trigger.focus({ preventScroll: true });
    view.inert = true;
  }

  function clearWeather() {
    clearTimeout(weatherTimer);
    weather.replaceChildren();
  }

  weatherButton.addEventListener('click', () => {
    clearWeather();
    if (!isOpen() || motion.matches) return;
    const particles = document.createDocumentFragment();
    for (let index = 0; index < 32; index++) {
      const particle = document.createElement('i');
      particle.style.setProperty('--flake-left', `${Math.random() * 100}%`);
      particle.style.setProperty('--flake-delay', `${Math.random() * 1600}ms`);
      particle.style.setProperty('--flake-duration', `${(type === 'flower' ? 850 : 2100) + Math.random() * 1250}ms`);
      particle.style.setProperty('--flake-size', `${2 + Math.random() * 4}px`);
      particles.append(particle);
    }
    weather.append(particles);
    weatherTimer = setTimeout(clearWeather, 5100);
  });

  view.addEventListener('pointerdown', event => {
    const control = event.target.closest('button');
    if (!isOpen() || !event.isPrimary || event.pointerType !== 'touch' ||
        (control && control !== weatherButton)) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  view.addEventListener('pointerup', event => {
    if (event.pointerId !== swipe?.id) return;
    const horizontal = event.clientX - swipe.x;
    const vertical = Math.abs(event.clientY - swipe.y);
    swipe = undefined;
    if (horizontal > Math.min(96, view.clientWidth * .18) && horizontal > vertical * 1.5) {
      event.preventDefault();
      close();
    }
  });
  view.addEventListener('pointercancel', event => {
    if (event.pointerId === swipe?.id) swipe = undefined;
  });

  document.getElementById('reward-back').addEventListener('click', close);
  login?.addEventListener('click', () => {
    close();
    openAccount();
  });
  tabs.forEach(tab => tab.addEventListener('click', () => {
    if (type === tab.dataset.rewards) return;
    clearWeather();
    type = tab.dataset.rewards;
    page = 0;
    render();
  }));
  previous.addEventListener('click', () => { page--; render(); });
  next.addEventListener('click', () => { page++; render(); });
  window.addEventListener('resize', drawSky);
  window.addEventListener('hanairo-art-ready', drawSky);
  return { open, close, isOpen, refresh: () => { if (isOpen()) render(); } };
}

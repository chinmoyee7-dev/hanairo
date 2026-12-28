// The six garden positions are taken from the planted flowers in the mockup.
const gardenSpots = [
  [41.3, 80, 'violet'], [82.7, 84, 'rose'], [22, 94.3, 'rose'],
  [62, 90.4, 'poppy'], [14, 84, 'daisy'], [93.5, 90.4, 'daisy']
];
const weatherByPeriod = {
  morning: {type: 'rain', label: 'Make it rain', duration: 850},
  afternoon: {type: 'leaves', label: 'Make dry leaves fall', duration: 2400},
  night: {type: 'snow', label: 'Make it snow', duration: 2100}
};
const laterFlowers = ['sunflower', 'tulip', 'cornflower', 'lavender', 'lily', 'daffodil'];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const returnMessages = [
  'Shall we finish a little task together?',
  'Come back to your tasks and help our garden grow.',
  'Ready for another tiny win? Tap me to go back.',
  'One small task can plant something lovely.',
  'Tap me when you’re ready to finish your next task.'
];

export function createRewardView(world, getRewards, canSaveRewards, openAccount, getPeriod, encourage) {
  const view = document.getElementById('reward-world');
  const title = document.getElementById('reward-title');
  const count = document.getElementById('reward-count');
  const empty = document.getElementById('reward-empty');
  const login = document.getElementById('reward-login');
  const items = document.getElementById('reward-items');
  const pages = document.getElementById('reward-pages');
  const pageLabel = document.getElementById('reward-page');
  const previous = document.getElementById('reward-prev');
  const next = document.getElementById('reward-next');
  const trigger = document.getElementById('collection-link');
  const weatherButton = document.getElementById('reward-weather');
  const weather = document.getElementById('weather-particles');
  const reminder = document.getElementById('garden-reminder');
  const encouragement = document.getElementById('garden-encouragement');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let weatherTimer, reminderTimer, encouragementTimer;
  let reminderIndex = 0;
  let page = 0;
  let swipe;
  let friend;

  function isOpen() {
    return document.body.dataset.view === 'collection';
  }

  function refreshWeather() {
    if (!isOpen()) return;
    const period = getPeriod();
    const {type, label} = weatherByPeriod[period];
    if (weather.dataset.weather !== type) {
      clearWeather();
      weather.dataset.weather = type;
    }
    weatherButton.setAttribute('aria-label', label);
  }

  function render() {
    const entries = (friend?.entries ?? getRewards()).filter(reward => reward.type === 'flower')
      .sort((a, b) => b.date.localeCompare(a.date));
    const pageCount = Math.max(1, Math.ceil(entries.length / gardenSpots.length));
    page = Math.min(page, pageCount - 1);
    title.textContent = friend ? `${friend.name}’s garden` : 'My garden';
    count.textContent = `${entries.length} flower${entries.length === 1 ? '' : 's'} collected`;
    empty.hidden = entries.length > 0;
    empty.textContent = friend ? 'Nothing collected here yet.' : canSaveRewards()
      ? 'Catch every task flower in a day to earn a flower for your garden.'
      : 'Sign in to save your collection.';
    if (login) login.hidden = Boolean(friend) || canSaveRewards();
    pages.hidden = pageCount === 1;
    pageLabel.textContent = `${page + 1} / ${pageCount}`;
    previous.disabled = page === 0;
    next.disabled = page === pageCount - 1;
    const visible = entries.slice(page * gardenSpots.length, (page + 1) * gardenSpots.length);
    items.replaceChildren(...visible.map((reward, index) => {
      const [x, y, variety] = gardenSpots[index];
      const item = document.createElement('li');
      const image = document.createElement('img');
      const flower = page === 0 ? variety : laterFlowers[(index + page - 1) % laterFlowers.length];
      const date = dateFormat.format(new Date(`${reward.date}T12:00:00`));
      image.src = `assets/world/flowers/${flower}.png`;
      image.alt = `Flower earned ${date}`;
      image.title = date;
      item.style.setProperty('--reward-x', `${x}%`);
      item.style.setProperty('--reward-y', `${y}%`);
      item.style.setProperty('--reward-delay', `${index * -1.13}s`);
      item.append(image);
      return item;
    }));
    refreshWeather();
  }

  function remind() {
    if (document.hidden) return;
    reminder.textContent = returnMessages[reminderIndex];
    reminderIndex = (reminderIndex + 1) % returnMessages.length;
    reminder.hidden = false;
  }

  function open(collection) {
    friend = collection;
    page = 0;
    document.body.dataset.view = 'collection';
    render();
    view.inert = false;
    title.focus({ preventScroll: true });
    world.inert = true;
    clearInterval(reminderTimer);
    remind();
    reminderTimer = setInterval(remind, 5000);
  }

  function close() {
    swipe = undefined;
    friend = undefined;
    clearWeather();
    clearInterval(reminderTimer);
    clearTimeout(encouragementTimer);
    reminder.hidden = true;
    encouragement.hidden = true;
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
    const {type, duration} = weatherByPeriod[getPeriod()];
    weather.dataset.weather = type;
    const particles = document.createDocumentFragment();
    for (let index = 0; index < 32; index++) {
      const particle = document.createElement('i');
      particle.style.setProperty('--flake-left', `${Math.random() * 100}%`);
      particle.style.setProperty('--flake-delay', `${Math.random() * 1600}ms`);
      particle.style.setProperty('--flake-duration', `${duration + Math.random() * 1250}ms`);
      particle.style.setProperty('--flake-size', `${2 + Math.random() * 4}px`);
      if (type === 'leaves') particle.style.setProperty('--leaf-tone', ['#a75d2d', '#bb7938', '#cf9450'][index % 3]);
      particles.append(particle);
    }
    weather.append(particles);
    weatherTimer = setTimeout(clearWeather, duration + 2850);
  });

  view.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!isOpen() || event.target.closest('.reward-items li') || (control && control !== weatherButton)) return;
    encouragement.textContent = encourage();
    encouragement.hidden = false;
    clearTimeout(encouragementTimer);
    encouragementTimer = setTimeout(() => { encouragement.hidden = true; }, 3600);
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
  previous.addEventListener('click', () => { page--; render(); });
  next.addEventListener('click', () => { page++; render(); });
  return { open, close, isOpen, refreshWeather, refresh: () => { if (isOpen()) render(); } };
}

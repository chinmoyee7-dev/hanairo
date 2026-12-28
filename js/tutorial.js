import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import '../css/tutorial.css';

const seenKey = 'hanairo-tutorial-v1';

const steps = [
  { title: 'Welcome to Hanairo', description: 'Turn everyday tasks into flowers for your garden. This quick tour shows you where everything lives.' },
  { target: () => document.querySelector('#sprites button:not([data-task])') ?? document.getElementById('task-summary'), title: 'Plant a task', description: 'Tap any flower without a number to create a task. You can also use Create task in the menu.', side: 'bottom' },
  { scene: 'tasks', target: '#add-task [name="title"]', title: 'Make it yours', description: 'Give your task a short name so you can find it again in your list.', side: 'bottom' },
  { scene: 'tasks', target: '#add-task [name="date"]', title: 'Choose the date', description: 'Your task flower appears on the date you choose, using your device’s local calendar.', side: 'bottom' },
  { scene: 'tasks', target: '#add-task [name="time"]', title: 'Choose the time', description: 'Set a time and the flower appears when it’s due. Leave it blank to see the flower all day. You can also set a reminder.', side: 'bottom' },
  { target: '#task-summary', title: 'Finish a task', description: 'Your progress appears here. Tap a numbered flower and choose Yes when you’re done to make it fall.', side: 'bottom' },
  { target: '#mascot', title: 'Catch the flower', description: 'Drag your mascot under the falling flower, or use the arrow keys. If you miss, you get one retry.', side: 'top' },
  { target: '#collection-link', title: 'Open your garden', description: 'Catch every task flower for the day while signed in to earn a flower here. Tap the bunch to visit your garden.', side: 'top' },
  { scene: 'garden', target: '#reward-weather', title: 'Play with the weather', description: 'Tap the garden sky for rain in the morning, falling leaves in the afternoon, or snow at night.', side: 'bottom' },
  { scene: 'garden', target: '#reward-back', title: 'Return to your tasks', description: 'Tap your mascot or swipe right to go back. Tap empty space for a little encouragement.', side: 'top' },
  { target: '#account-entry', title: 'Keep your flowers', description: 'Play as a guest, or sign up with your email and a password to save flowers to your account.', side: 'bottom' },
  { target: '#menu-toggle', title: 'Find more options', description: 'Open this menu any time. A red dot means someone sent you a friend request.', side: 'bottom' },
  { menu: 'tasks', title: 'Create tasks from the menu', description: 'Open your task form and list here whenever you need them.' },
  { menu: 'heatmap', title: 'Look back at your progress', description: 'Browse your activity month by month in the heat map.' },
  { menu: 'mascot', title: 'Meet your companion', description: 'Choose a bunny, dog, cat, or panda and give it a name.' },
  { menu: 'achievements', title: 'Celebrate your milestones', description: 'See the flower badges you’ve earned and the ones you’re growing toward.' },
  { menu: 'friends', title: 'Grow with friends', description: 'Find players and send a friend request. Once accepted, you can visit each other’s gardens.' },
  { menu: 'leaderboard', title: 'See how friends rank', description: 'The leaderboard ranks you and your friends by flowers collected.' },
  { menu: 'notifications', title: 'Check what’s new', description: 'Find incoming friend requests and task reminders here.' },
  { menu: 'sound', title: 'Set your sound', description: 'Turn background audio and interaction sounds on or off. The background track follows your local time.' },
  { title: 'Ready to grow?', description: 'Tap a flower to add your first task. How to play on the main screen reopens this tour anytime.' }
];

export function createTutorial({ toggleMenu, showTasks, hideTasks, openGarden, closeGarden, canStart }) {
  const menu = document.getElementById('menu');
  let currentScene;
  let returnFocus;

  function prepare(index) {
    const step = steps[index];
    if (!step) return;
    if (currentScene !== step.scene) {
      if (currentScene === 'garden') closeGarden();
      if (currentScene === 'tasks') hideTasks();
      if (step.scene === 'garden') openGarden();
      if (step.scene === 'tasks') showTasks();
      currentScene = step.scene;
    }
    toggleMenu(Boolean(step.menu));
    if (step.menu) {
      const target = menu.querySelector(`[data-open="${step.menu}"]`);
      if (target) menu.scrollTop = Math.max(0, target.offsetTop + (target.offsetHeight - menu.clientHeight) / 2);
    }
  }

  function goTo(index) {
    if (index < 0 || index >= steps.length) return;
    prepare(index);
    tour.moveTo(index);
  }

  const tour = driver({
    steps: steps.map(({target, menu, title, description, side}) => ({
      element: menu ? `#menu [data-open="${menu}"]` : target,
      popover: {title, description, side: menu ? 'left' : side, align: 'center'}
    })),
    popoverClass: 'hanairo-tour-popover',
    animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    duration: 260,
    stagePadding: 5,
    stageRadius: 12,
    overlayColor: '#101d29',
    overlayOpacity: .64,
    overlayClickBehavior: 'none',
    disableActiveInteraction: true,
    showProgress: true,
    progressText: '{{current}} of {{total}}',
    prevBtnText: 'Back',
    doneBtnText: 'Start growing',
    closeBtnLabel: 'Skip tutorial',
    onPopoverRender: ({closeButton}) => { closeButton.textContent = 'Skip'; },
    onNextClick: () => goTo((tour.getActiveIndex() ?? 0) + 1),
    onPrevClick: () => goTo((tour.getActiveIndex() ?? 0) - 1),
    onDoneClick: () => tour.destroy(),
    onDestroyed: () => {
      if (currentScene === 'garden') closeGarden();
      if (currentScene === 'tasks') hideTasks();
      currentScene = undefined;
      toggleMenu(false);
      requestAnimationFrame(() => {
        if (tour.isActive()) return;
        document.body.classList.remove('hanairo-tutorial-active');
        returnFocus?.focus({preventScroll: true});
      });
    }
  });

  function start(replaying = false) {
    if (tour.isActive() || !canStart()) return;
    returnFocus = document.getElementById(replaying ? 'tutorial-entry' : 'task-summary');
    document.body.classList.add('hanairo-tutorial-active');
    prepare(0);
    tour.drive();
    try { localStorage.setItem(seenKey, '1'); } catch {}
  }

  function startForNewPlayer() {
    try {
      if (localStorage.getItem(seenKey)) return;
    } catch {}
    start();
  }

  return { start, startForNewPlayer, isActive: () => tour.isActive() };
}

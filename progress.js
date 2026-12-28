// Everything that carries over between runs: crystals, boards, daily goals and the day streak.
// No graphics in here, so the rules can be tested on their own.

export const BOARDS = [
  { id: 'classic', name: 'Front Door', price: 0, hue: 0, perk: 'Solid oak, brass knob still on it' },
  { id: 'hype', name: 'Ironing Board', price: 150, hue: 62, perk: 'Second Wind fills 30% faster', hype: 1.3 },
  { id: 'magnet', name: 'Window Shutter', price: 300, hue: 205, perk: 'Pulls in nearby bingo balls', magnet: true },
  { id: 'shield', name: 'Table Leaf', price: 500, hue: 150, perk: 'Starts each run with a Lucky Shield', shield: true },
  { id: 'pop', name: 'Welcome Mat', price: 800, hue: 290, perk: 'Springy coir — jumps higher', pop: 0.9 },
];

// scope "day" adds up over all runs today. scope "run" needs it done in one run.
const POOL = {
  easy: [
    { metric: 'crystals', target: 40, scope: 'day', text: 'Gather 40 bingo balls' },
    { metric: 'distance', target: 1000, scope: 'day', text: 'Shred 1,000 m down the hill' },
    { metric: 'coffins', target: 3, scope: 'day', text: 'Do 3 coffin slides' },
    { metric: 'presses', target: 3, scope: 'day', text: 'Do 3 nose presses' },
    { metric: 'spins', target: 3, scope: 'day', text: 'Show off 3 spins' },
    { metric: 'rails', target: 3, scope: 'day', text: 'Slide 3 rails' },
  ],
  medium: [
    { metric: 'flips', target: 5, scope: 'day', text: 'Show off 5 flips' },
    { metric: 'methods', target: 4, scope: 'day', text: 'Land 4 method grabs' },
    { metric: 'rushes', target: 1, scope: 'day', text: 'Catch a Second Wind' },
    { metric: 'score', target: 1500, scope: 'run', text: 'Score 1,500 bingo points in one run' },
    { metric: 'crystals', target: 30, scope: 'run', text: 'Gather 30 bingo balls in one run' },
    { metric: 'boardslides', target: 3, scope: 'day', text: 'Land 3 boardslides' },
    { metric: 'rails', target: 2, scope: 'run', text: 'Slide 2 rails in one run' },
  ],
  hard: [
    { metric: 'score', target: 5000, scope: 'run', text: 'Score 5,000 bingo points in one run' },
    { metric: 'distance', target: 900, scope: 'run', text: 'Ride 900 m in one run' },
    { metric: 'combo', target: 4, scope: 'run', text: 'Reach a x4 show-off combo' },
    { metric: 'signature', target: 1, scope: 'day', text: 'Land a coffin, backflip and method in one jump' },
    { metric: 'rushes', target: 2, scope: 'run', text: 'Catch a Second Wind twice in one run' },
    { metric: 'crystals', target: 70, scope: 'run', text: 'Gather 70 bingo balls in one run' },
    { metric: 'rails', target: 4, scope: 'run', text: 'Slide 4 rails in one run' },
  ],
};
export const REWARDS = { easy: 20, medium: 40, hard: 80 };

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dayNumber = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };

// The steps 1, 2 and 3 only visit every goal if no list length shares a factor with its step.
// Everyone gets the same three goals on the same day, and no goal repeats until its whole list has been used
export function goalsFor(key) {
  const day = dayNumber(key);
  const goals = Object.entries(POOL).map(([level, list], i) => ({ level, ...list[(day * [1, 2, 3][i] + i) % list.length], value: 0, done: false }));
  return goals;
}

export function newProgress() {
  return { crystals: 0, owned: ['classic'], board: 'classic', day: '', goals: [], streak: 0, lastGoalDay: '', best: 0, bestTime: null, finishes: 0, far: 0, runs: 0 };
}

export function openDay(progress, key = dayKey()) {
  if (progress.day !== key) {
    progress.day = key;
    progress.goals = goalsFor(key);
  }
  if (progress.lastGoalDay && dayNumber(key) - dayNumber(progress.lastGoalDay) > 1) progress.streak = 0;
  return progress;
}

const goalValue = (goal, run) => (goal.scope === 'day' ? goal.value + (run[goal.metric] ?? 0) : Math.max(goal.value, run[goal.metric] ?? 0));

export const goalNow = (goal, run = {}) => (goal.done ? goal.target : Math.min(goal.target, Math.floor(goalValue(goal, run))));

// Marks goals reached during a run and pays for them. Returns the ones that were just finished.
export function checkGoals(progress, run) {
  const finished = progress.goals.filter((goal) => !goal.done && goalValue(goal, run) >= goal.target);
  for (const goal of finished) {
    goal.done = true;
    progress.crystals += REWARDS[goal.level];
    if (progress.lastGoalDay !== progress.day) {
      progress.streak += 1;
      progress.lastGoalDay = progress.day;
    }
  }
  return finished;
}

// Adds a finished run to the totals
export function bankRun(progress, run) {
  const finished = checkGoals(progress, run);
  for (const goal of progress.goals) if (!goal.done) goal.value = goalValue(goal, run);
  progress.crystals += run.crystals ?? 0;
  progress.best = Math.max(progress.best, run.score ?? 0);
  if (run.finished && run.time > 0) {
    progress.finishes = (progress.finishes ?? 0) + 1;
    progress.bestTime = progress.bestTime ? Math.min(progress.bestTime, run.time) : run.time;
  }
  progress.far = Math.max(progress.far, Math.floor(run.distance ?? 0));
  progress.runs += 1;
  return finished;
}

// Buys a board, or just puts it on if it is already owned
export function chooseBoard(progress, id) {
  const board = BOARDS.find((item) => item.id === id);
  if (!board) return false;
  if (!progress.owned.includes(id)) {
    if (progress.crystals < board.price) return false;
    progress.crystals -= board.price;
    progress.owned.push(id);
  }
  progress.board = id;
  return true;
}

const KEY = 'powder-progress';
export function loadProgress() {
  const progress = newProgress();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.owned) && Array.isArray(saved.goals)) Object.assign(progress, saved);
    progress.best = Math.max(progress.best, Number(localStorage.getItem('powder-best')) || 0);
  } catch { /* storage can be blocked or damaged: start fresh */ }
  return openDay(progress);
}
export function saveProgress(progress) {
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* storage can be blocked */ }
}

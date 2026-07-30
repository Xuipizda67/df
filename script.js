// ==================== TELEGRAM WEBAPP ====================
const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  tg.setHeaderColor('#000000');
  tg.setBackgroundColor('#000000');
}

// ==================== GAME STATE ====================
const defaultState = {
  balance: 0,
  hasSim: true,          // стартовая SIM уже вставлена
  clicks: 0,
  simsUsed: 0,           // сколько SIM уже отработало
  isBlocked: false,      // заблокирована ли текущая SIM
  upgrades: {
    efficiency: 0,
    profit: 0,
    discount: 0,
    multi: 0,
    signal: 0
  }
};

let state = loadState();

// ==================== CALL MESSAGES ====================
const callMessages = [
  { from: 'Клиент #4821', text: 'Эй, где мои кристалики? У меня горит заказ!' },
  { from: 'Постоянник', text: 'Я жду пополнения счёта, мой заказ на грибочки сейчас отменится!' },
  { from: 'Неизвестный', text: 'Слышь, ты там живой? Мне срочно нужно пополнение!' },
  { from: 'Валера с района', text: 'Брат, кинь уже, люди ждут. Заказ горит!' },
  { from: 'Маша', text: 'Алло! Ты забыл про мой заказ? Я уже полчаса жду!' },
  { from: 'Серый', text: 'Где сигнал? Клиенты орют, заказ на кристаллы сгорает!' },
  { from: 'Новичок', text: 'Я первый раз, не кидайте. Просто пополните уже!' },
  { from: 'Дилер с вышки', text: 'Andry H2H сказал, что ты лучший. Не подведи.' }
];

// ==================== UPGRADES LORE ====================
const upgradesData = [
  {
    id: 'efficiency',
    name: 'Ускоритель слота',
    lore: 'Старые инженеры с вышки «Омега-7» научились чинить контакты. SIM теперь держит меньше нажатий до выгорания.',
    basePrice: 120,
    maxLevel: 10,
    effect: (lvl) => `Нужно кликов: ${100 - lvl * 5}`
  },
  {
    id: 'profit',
    name: 'Серый ретранслятор',
    lore: 'Подпольный ретранслятор усиливает сигнал. Каждый выгоревший SIM приносит больше «серых» рублей.',
    basePrice: 150,
    maxLevel: 10,
    effect: (lvl) => `+${100 + lvl * 25}₽ за SIM`
  },
  {
    id: 'discount',
    name: 'Связи на рынке',
    lore: 'Ты стал своим среди барыг на рынке «Три Башни». SIM-карты теперь дешевле.',
    basePrice: 100,
    maxLevel: 8,
    effect: (lvl) => `Цена SIM: ${Math.max(20, 80 - lvl * 7)}₽`
  },
  {
    id: 'multi',
    name: 'Двойной импульс',
    lore: 'Редкая модификация чипа. Иногда SIM отдаёт двойную выплату перед смертью.',
    basePrice: 200,
    maxLevel: 5,
    effect: (lvl) => `Шанс x2: ${lvl * 8}%`
  },
  {
    id: 'signal',
    name: 'Антенна «Призрак»',
    lore: 'Снята с заброшенной вышки. Улучшает приём и даёт небольшой постоянный бонус к выплате.',
    basePrice: 180,
    maxLevel: 5,
    effect: (lvl) => `+${lvl * 10}₽ к каждой выплате`
  }
];

// ==================== DOM ====================
const $ = (id) => document.getElementById(id);

const balanceEl = $('balance');
const simIndicator = $('sim-indicator');
const clickCountEl = $('click-count');
const statusText = $('status-text');
const simCard = $('sim-card');
const clickBtn = $('click-btn');
const buySimBtn = $('buy-sim');
const openShopBtn = $('open-shop');
const shopModal = $('shop-modal');
const closeShopBtn = $('close-shop');
const shopList = $('shop-list');
const loreText = $('lore-text');
const toastEl = $('toast');
const phoneEl = $('phone');
const signalEl = $('signal');
const callModal = $('call-modal');
const callFrom = $('call-from');
const callMessage = $('call-message');
const callHangup = $('call-hangup');
const beesBg = $('bees-bg');

// ==================== HELPERS ====================
function loadState() {
  try {
    const raw = localStorage.getItem('sim_clicker_v2');
    if (raw) return { ...defaultState, ...JSON.parse(raw) };
  } catch (e) {}
  return { ...defaultState };
}

function saveState() {
  localStorage.setItem('sim_clicker_v2', JSON.stringify(state));
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), 1800);
}

function getClicksNeeded() {
  return Math.max(20, 100 - state.upgrades.efficiency * 5);
}

function getMoneyPerSim() {
  const base = 100 + state.upgrades.profit * 25;
  const signalBonus = state.upgrades.signal * 10;
  return base + signalBonus;
}

function getSimPrice() {
  return Math.max(20, 80 - state.upgrades.discount * 7);
}

function getMultiChance() {
  return state.upgrades.multi * 8;
}

// ==================== BEES ====================
function spawnBees() {
  beesBg.innerHTML = '';
  const count = 12;
  for (let i = 0; i < count; i++) {
    const bee = document.createElement('div');
    bee.className = 'bee';
    bee.textContent = '🐝';
    bee.style.left = Math.random() * 100 + '%';
    bee.style.top = Math.random() * 100 + '%';
    bee.style.animationDuration = (6 + Math.random() * 8) + 's';
    bee.style.animationDelay = (Math.random() * 5) + 's';
    bee.style.fontSize = (16 + Math.random() * 14) + 'px';
    beesBg.appendChild(bee);
  }
}

// ==================== CALL SYSTEM ====================
function tryIncomingCall() {
  // ~4% шанс на звонок при каждом клике
  if (Math.random() > 0.04) return;
  if (!callModal.classList.contains('hidden')) return;

  const msg = callMessages[Math.floor(Math.random() * callMessages.length)];
  callFrom.textContent = msg.from;
  callMessage.textContent = msg.text;
  callModal.classList.remove('hidden');
}

function hangUp() {
  callModal.classList.add('hidden');
}

// ==================== SIM BLOCK ====================
function tryBlockSim() {
  // Блок возможен только после 10 отработанных SIM
  if (state.simsUsed < 10) return false;
  // Маленький шанс ~2.5%
  if (Math.random() > 0.025) return false;

  state.isBlocked = true;
  state.hasSim = false;
  state.clicks = 0;
  saveState();
  showToast('SIM заблокирована оператором!');
  loreText.textContent = 'Оператор вычислил серый трафик. SIM ушла в бан. Andry H2H предупреждал...';
  return true;
}

// ==================== RENDER ====================
function render() {
  balanceEl.textContent = state.balance;

  if (state.isBlocked) {
    simIndicator.textContent = 'SIM ЗАБЛОКИРОВАНА';
    simIndicator.classList.remove('active');
    simCard.classList.remove('visible');
    clickBtn.disabled = true;
    statusText.textContent = 'Нужна новая SIM';
  } else if (state.hasSim) {
    simIndicator.textContent = 'SIM активна';
    simIndicator.classList.add('active');
    simCard.classList.add('visible');
    clickBtn.disabled = false;
    statusText.textContent = 'Жми, пока SIM жива';
  } else {
    simIndicator.textContent = 'Нет SIM';
    simIndicator.classList.remove('active');
    simCard.classList.remove('visible');
    clickBtn.disabled = true;
    statusText.textContent = 'Вставь SIM';
  }

  const needed = getClicksNeeded();
  clickCountEl.textContent = `${state.clicks} / ${needed}`;

  const price = getSimPrice();
  buySimBtn.textContent = `Купить SIM — ${price}₽`;
  buySimBtn.disabled = (state.hasSim && !state.isBlocked) || state.balance < price;

  const sigLevel = Math.min(4, 1 + state.upgrades.signal);
  signalEl.textContent = '▌'.repeat(sigLevel) + '·'.repeat(4 - sigLevel);
  signalEl.style.color = sigLevel >= 3 ? 'var(--accent)' : 'var(--muted)';

  renderShop();
}

function renderShop() {
  shopList.innerHTML = '';
  upgradesData.forEach(upg => {
    const lvl = state.upgrades[upg.id] || 0;
    const price = Math.floor(upg.basePrice * Math.pow(1.45, lvl));
    const maxed = lvl >= upg.maxLevel;

    const card = document.createElement('div');
    card.className = 'upgrade-card';
    card.innerHTML = `
      <h3>${upg.name}</h3>
      <p>${upg.lore}</p>
      <div class="upgrade-meta">
        <div>
          <div class="upgrade-level">Уровень ${lvl}/${upg.maxLevel}</div>
          <div class="upgrade-price">${maxed ? 'MAX' : price + '₽'}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px">${upg.effect(lvl)}</div>
        </div>
        <button class="upgrade-btn" data-id="${upg.id}" ${maxed || state.balance < price ? 'disabled' : ''}>
          ${maxed ? 'Макс' : 'Купить'}
        </button>
      </div>
    `;
    shopList.appendChild(card);
  });

  document.querySelectorAll('.upgrade-btn').forEach(btn => {
    btn.addEventListener('click', () => buyUpgrade(btn.dataset.id));
  });
}

// ==================== ACTIONS ====================
function insertSim() {
  if (state.hasSim && !state.isBlocked) return;
  const price = getSimPrice();
  if (state.balance < price) {
    showToast('Недостаточно средств');
    return;
  }
  state.balance -= price;
  state.hasSim = true;
  state.isBlocked = false;
  state.clicks = 0;
  saveState();
  render();
  showToast('SIM вставлена');
  loreText.textContent = 'Новая SIM от партии «Серый Рассвет». Andry H2H одобряет.';
}

function doClick() {
  if (!state.hasSim || state.isBlocked) return;

  state.clicks++;
  phoneEl.classList.remove('clicked');
  void phoneEl.offsetWidth;
  phoneEl.classList.add('clicked');

  // Шанс входящего звонка
  tryIncomingCall();

  const needed = getClicksNeeded();

  if (state.clicks >= needed) {
    // Сначала проверяем блок
    if (tryBlockSim()) {
      render();
      return;
    }

    // SIM сгорела нормально
    let reward = getMoneyPerSim();
    const multiChance = getMultiChance();
    let doubled = false;

    if (multiChance > 0 && Math.random() * 100 < multiChance) {
      reward *= 2;
      doubled = true;
    }

    state.balance += reward;
    state.hasSim = false;
    state.clicks = 0;
    state.simsUsed = (state.simsUsed || 0) + 1;
    saveState();
    render();

    if (doubled) {
      showToast(`Двойной импульс! +${reward}₽`);
      loreText.textContent = 'Чип вспыхнул дважды. Andry H2H бы гордился.';
    } else {
      showToast(`SIM сгорела. +${reward}₽`);
      loreText.textContent = `SIM #${state.simsUsed} отработала. Серый сигнал живёт.`;
    }
  } else {
    render();
  }
}

function buyUpgrade(id) {
  const upg = upgradesData.find(u => u.id === id);
  if (!upg) return;

  const lvl = state.upgrades[id] || 0;
  if (lvl >= upg.maxLevel) return;

  const price = Math.floor(upg.basePrice * Math.pow(1.45, lvl));
  if (state.balance < price) {
    showToast('Не хватает денег');
    return;
  }

  state.balance -= price;
  state.upgrades[id] = lvl + 1;
  saveState();
  render();
  showToast(`${upg.name} улучшен!`);
  loreText.textContent = upg.lore;
}

// ==================== EVENTS ====================
clickBtn.addEventListener('click', doClick);
buySimBtn.addEventListener('click', insertSim);
openShopBtn.addEventListener('click', () => {
  shopModal.classList.remove('hidden');
  renderShop();
});
closeShopBtn.addEventListener('click', () => shopModal.classList.add('hidden'));
shopModal.addEventListener('click', (e) => {
  if (e.target === shopModal) shopModal.classList.add('hidden');
});
callHangup.addEventListener('click', hangUp);

// ==================== INIT ====================
spawnBees();
render();

if (state.balance === 0 && state.simsUsed === 0) {
  loreText.textContent = 'Стартовая SIM уже в телефоне. Жми. Великий Andry H2H наблюдает за тобой с вышки.';
}

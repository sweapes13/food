(() => {
  // --- Данные ---
  const SKINS = [
    { id: 'default', name: 'Обжора', price: 0, cls: 'skin-default', face: '😋' },
    { id: 'slime', name: 'Слайм', price: 67, cls: 'skin-slime', face: '🟢' },
    { id: 'cat', name: 'Кот', price: 150, cls: 'skin-cat', face: '😺' },
    { id: 'king', name: 'Король', price: 300, cls: 'skin-king', face: '👑' },
    { id: 'void', name: 'Бездна', price: 500, cls: 'skin-void', face: '👾' },
  ];

  const UPGRADES = [
    { id: 'spawn', name: 'Скорость', desc: 'Больше еды', basePrice: 50, max: 5 },
    { id: 'stomach', name: 'Железный желудок', desc: 'Яд даёт монеты', basePrice: 200, max: 1 },
  ];

  const ACHIEVEMENTS = [
    { id: 'eat1', name: 'Первый кусь', desc: 'Съешь 1 объект', icon: '🍏', type: 'eaten', target: 1 },
    { id: 'eat67', name: 'Обжора 67', desc: 'Съешь 67 объектов', icon: '🍔', type: 'eaten', target: 67 },
    { id: 'eat500', name: 'Прорва', desc: 'Съешь 500 объектов', icon: '🌮', type: 'eaten', target: 500 },
    { id: 'combo10', name: 'Комбо х10', desc: 'Собери комбо из 10', icon: '🔥', type: 'combo', target: 10 },
    { id: 'combo25', name: 'Неудержимый', desc: 'Собери комбо из 25', icon: '⚡', type: 'combo', target: 25 },
    { id: 'boss1', name: 'Убийца боссов', desc: 'Победи 1 босса', icon: '👑', type: 'bosses', target: 1 },
    { id: 'boss5', name: 'Гроза бургеров', desc: 'Победи 5 боссов', icon: '🏆', type: 'bosses', target: 5 },
  ];

  // --- Состояние ---
  const DEFAULT_STATE = {
    coins: 0, eaten: 0, combo: 0, maxCombo: 0, bossesKilled: 0,
    ownedSkins: ['default'], equippedSkin: 'default',
    upgrades: { spawn: 0, stomach: 0 },
    unlockedAch: [], nextBossAt: 100, currentBossHp: 0, maxBossHp: 20,
  };
  let state = load();

  function load() {
    try { return { ...DEFAULT_STATE, ...JSON.parse(localStorage.getItem('eatGameV2')) }; } catch (e) { return { ...DEFAULT_STATE }; }
  }
  function save() { localStorage.setItem('eatGameV2', JSON.stringify(state)); }

  // --- DOM ---
  const els = {
    coins: document.getElementById('coins'), eaten: document.getElementById('eaten'),
    combo: document.getElementById('combo'), stage: document.getElementById('stage'),
    hero: document.getElementById('hero'), floatLayer: document.getElementById('floatLayer'),
    bossOverlay: document.getElementById('bossOverlay'), bossBtn: document.getElementById('bossBtn'),
    bossHp: document.getElementById('bossHp'), shopGrid: document.getElementById('shopGrid'),
    upgradeGrid: document.getElementById('upgradeGrid'), achGrid: document.getElementById('achGrid'),
    toast: document.getElementById('toast'),
  };

  let comboTimeout;

  // --- Вспомогательные функции ---
  function toast(msg) {
    els.toast.textContent = msg; els.toast.classList.add('show');
    setTimeout(() => els.toast.classList.remove('show'), 2500);
  }
  function floatText(txt, x, y, type = '') {
    const rect = els.stage.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'float-txt ' + type;
    el.textContent = txt;
    el.style.left = (x - rect.left) + 'px'; el.style.top = (y - rect.top) + 'px';
    els.floatLayer.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  // --- Спавн еды ---
  function spawnFood() {
    if (state.currentBossHp > 0) return; 

    const isPoison = Math.random() < 0.15;
    const food = document.createElement('div');
    food.className = 'food' + (isPoison ? ' poison' : '');
    food.textContent = isPoison ? (Math.random() < 0.5 ? '☠️' : '🌶️') : ['🍔','🍕','🍩','🍎','🍣','🍟','🍗'][Math.floor(Math.random()*7)];

    const maxX = els.stage.clientWidth - 60; const maxY = els.stage.clientHeight - 60;
    food.style.left = Math.max(10, Math.random() * maxX) + 'px';
    food.style.top = Math.max(10, Math.random() * maxY) + 'px';

    food.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      eatFood(food, isPoison, e.clientX, e.clientY);
    });

    els.stage.appendChild(food);
    
    // Время жизни еды (2.5 сек - 0.3 сек за уровень скорости)
    const lifespan = 2500 - (state.upgrades.spawn * 300); 
    setTimeout(() => { if (food.parentNode) food.remove(); }, lifespan);
  }

  // --- Поедание ---
  function eatFood(foodEl, isPoison, x, y) {
    foodEl.remove();

    if (isPoison) {
      if (state.upgrades.stomach > 0) {
        state.coins += 10; floatText('+10 🪙', x, y, 'combo'); 
      } else {
        state.combo = 0; state.eaten = Math.max(0, state.eaten - 5); 
        toast('Фу, яд! Ты сдулся!'); floatText('-5', x, y, 'bad');
      }
    } else {
      state.eaten++;
      state.combo++;
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;
      
      const coinBonus = 1 + Math.floor(state.combo / 5); 
      state.coins += coinBonus;
      floatText(`+${coinBonus} 🪙`, x, y, state.combo >= 5 ? 'combo' : '');

      if (state.combo > 0 && state.combo % 10 === 0) toast(`🔥 Огонь! Комбо x${state.combo}`);
    }

    clearTimeout(comboTimeout);
    comboTimeout = setTimeout(() => { state.combo = 0; renderHud(); }, 2000);

    checkBoss(); checkAchievements(); renderHud(); save();
  }

  // --- Босс ---
  function checkBoss() {
    if (state.eaten >= state.nextBossAt && state.currentBossHp === 0) {
      state.currentBossHp = state.maxBossHp + (state.bossesKilled * 10); // Боссы становятся толще
      els.bossHp.style.width = '100%';
      els.bossOverlay.classList.remove('hidden');
      els.stage.querySelectorAll('.food').forEach(f => f.remove());
    }
  }

  els.bossBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (state.currentBossHp > 0) {
      state.currentBossHp--;
      const maxHp = state.maxBossHp + (state.bossesKilled * 10);
      els.bossHp.style.width = Math.max(0, (state.currentBossHp / maxHp * 100)) + '%';
      els.bossBtn.style.transform = `scale(${0.9 + Math.random()*0.2}) rotate(${Math.random()*20-10}deg)`;
      
      if (state.currentBossHp <= 0) {
        els.bossOverlay.classList.add('hidden');
        state.bossesKilled++;
        state.coins += 50 + (state.bossesKilled * 10); // Награда растет
        state.nextBossAt += 100;
        toast(`Босс побежден! +${50 + (state.bossesKilled * 10)} монет`);
        checkAchievements(); renderHud(); save();
      }
    }
  });

  // --- Рендер ---
  function renderHud() {
    els.coins.textContent = state.coins;
    els.eaten.textContent = state.eaten;
    els.combo.textContent = `x${state.combo}`;
    
    const skin = SKINS.find(s => s.id === state.equippedSkin) || SKINS[0];
    els.hero.className = 'hero ' + skin.cls;
    els.hero.querySelector('.face').textContent = skin.face;
  }

  function renderShop() {
    els.shopGrid.innerHTML = '';
    SKINS.forEach(s => {
      const owned = state.ownedSkins.includes(s.id);
      const eq = state.equippedSkin === s.id;
      const card = document.createElement('div'); card.className = 'card';
      card.innerHTML = `<div class="preview ${s.cls}">${s.face}</div><div class="name">${s.name}</div>
        <button class="${eq ? 'equipped' : owned ? 'owned' : ''}">${eq ? 'Надет' : owned ? 'Надеть' : `${s.price} 🪙`}</button>`;
      card.querySelector('button').onclick = () => {
        if (eq) return;
        if (owned) { state.equippedSkin = s.id; }
        else if (state.coins >= s.price) { state.coins -= s.price; state.ownedSkins.push(s.id); state.equippedSkin = s.id; }
        else { toast('Мало монет!'); return; }
        renderHud(); renderShop(); save();
      };
      els.shopGrid.appendChild(card);
    });

    els.upgradeGrid.innerHTML = '';
    UPGRADES.forEach(u => {
      const lvl = state.upgrades[u.id];
      const price = u.basePrice * Math.pow(2, lvl); // Цена растет в 2 раза
      const maxed = lvl >= u.max;
      const card = document.createElement('div'); card.className = 'card';
      card.innerHTML = `<div class="name">${u.name}</div>
        <div class="desc">${u.desc}</div>
        <button ${maxed ? 'disabled' : ''}>${maxed ? 'МАКС' : `${price} 🪙`}</button>`;
      card.querySelector('button').onclick = () => {
        if (maxed) return;
        if (state.coins >= price) { state.coins -= price; state.upgrades[u.id]++; renderHud(); renderShop(); save(); }
        else toast('Мало монет!');
      };
      els.upgradeGrid.appendChild(card);
    });
  }

  function checkAchievements() {
    const metrics = { eaten: state.eaten, combo: state.maxCombo, bosses: state.bossesKilled };
    ACHIEVEMENTS.forEach(a => {
      if (!state.unlockedAch.includes(a.id) && metrics[a.type] >= a.target) {
        state.unlockedAch.push(a.id); toast(`🏅 Ачивка: ${a.name}`);
      }
    });
    els.achGrid.innerHTML = '';
    ACHIEVEMENTS.forEach(a => {
      const done = state.unlockedAch.includes(a.id);
      const card = document.createElement('div'); card.className = 'card ach-card' + (done ? ' done' : '');
      card.innerHTML = `<div class="icon">${done ? a.icon : '🔒'}</div>
        <div><div class="name">${a.name}</div><div class="desc">${a.desc}</div></div>`;
      els.achGrid.appendChild(card);
    });
  }

  // --- Табы ---
  document.querySelectorAll('.tab').forEach(tab => {
    tab.onclick = () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
    };
  });

  // --- Игровой цикл (быстрый спавн) ---
  setInterval(() => {
    if (state.currentBossHp === 0) {
      const spawnChance = 0.6 + (state.upgrades.spawn * 0.1); 
      const maxFoodOnScreen = 8 + (state.upgrades.spawn * 2); // 8, 10, 12... до 18
      
      if (Math.random() < spawnChance && els.stage.querySelectorAll('.food').length < maxFoodOnScreen) {
        spawnFood();
      }
    }
  }, 400); // Каждые 0.4 секунды

  renderHud(); renderShop(); checkAchievements();
})();

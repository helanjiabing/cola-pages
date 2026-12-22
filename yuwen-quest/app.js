(function () {
  'use strict';

  const STORAGE_KEY = 'yuwen_quest_g4s1_v1';
  const CUSTOM_Q_KEY = 'yuwen_quest_g4s1_custom_q_v1';

  // 8 个单元元数据 + 专属像素风 SVG 徽章
  const UNITS = [
    {
      id: 1,
      name: '第一单元 · 自然之美',
      short: '第一单元',
      color: '#2B6E8C',
      lessons: '1 观潮 · 2 繁星 · 3* 现代诗二首 · 园地一（赠刘景文）',
      badgeName: '钱塘浪石',
      badgeSvg: `<svg viewBox="0 0 32 32" width="44" height="44" shape-rendering="crispEdges">
        <rect x="4" y="18" width="24" height="8" fill="#2B6E8C"/>
        <rect x="6" y="14" width="6" height="4" fill="#4BA3C7"/>
        <rect x="14" y="12" width="8" height="6" fill="#4BA3C7"/>
        <rect x="22" y="15" width="4" height="3" fill="#8CD3EE"/>
        <rect x="8" y="10" width="4" height="4" fill="#E6F7FC"/>
        <rect x="16" y="9" width="4" height="3" fill="#E6F7FC"/>
        <rect x="6" y="24" width="20" height="4" fill="#1D4B61"/>
      </svg>`
    },
    {
      id: 2,
      name: '第二单元 · 提问与思考',
      short: '第二单元',
      color: '#347A53',
      lessons: '4 五粒豆 · 5 夜间飞行的秘密 · 6 方帽子店 · 7* 田忌赛马 · 园地二',
      badgeName: '萌芽豌豆',
      badgeSvg: `<svg viewBox="0 0 32 32" width="44" height="44" shape-rendering="crispEdges">
        <rect x="14" y="16" width="4" height="12" fill="#347A53"/>
        <rect x="8" y="12" width="6" height="6" fill="#5CB87A"/>
        <rect x="18" y="10" width="6" height="6" fill="#5CB87A"/>
        <rect x="12" y="6" width="8" height="6" fill="#A6E3B2"/>
        <rect x="10" y="26" width="12" height="3" fill="#7D5A3C"/>
      </svg>`
    },
    {
      id: 3,
      name: '第三单元 · 连续观察',
      short: '第三单元',
      color: '#4E7837',
      lessons: '8 古诗三首 · 9 爬山虎的脚 · 10 蟋蟀的住宅 · 园地三（气象谚语）',
      badgeName: '翡翠蟋蟀',
      badgeSvg: `<svg viewBox="0 0 32 32" width="44" height="44" shape-rendering="crispEdges">
        <rect x="10" y="13" width="12" height="8" fill="#4E7837"/>
        <rect x="7" y="14" width="4" height="6" fill="#2E4E20"/>
        <rect x="5" y="9" width="2" height="5" fill="#78A85A"/>
        <rect x="21" y="11" width="5" height="4" fill="#78A85A"/>
        <rect x="24" y="15" width="3" height="8" fill="#3A5D28"/>
        <rect x="12" y="21" width="3" height="5" fill="#3A5D28"/>
        <rect x="17" y="21" width="3" height="5" fill="#3A5D28"/>
        <rect x="8" y="15" width="2" height="2" fill="#FFF3B0"/>
      </svg>`
    },
    {
      id: 4,
      name: '第四单元 · 神话故事',
      short: '第四单元',
      color: '#5C4D8C',
      lessons: '11 盘古开天地 · 12 精卫填海 · 13 普罗米修斯 · 14* 女娲补天 · 嫦娥',
      badgeName: '精卫彩羽',
      badgeSvg: `<svg viewBox="0 0 32 32" width="44" height="44" shape-rendering="crispEdges">
        <rect x="16" y="6" width="8" height="4" fill="#E36D5B"/>
        <rect x="12" y="10" width="10" height="5" fill="#F0A848"/>
        <rect x="9" y="15" width="10" height="5" fill="#5C4D8C"/>
        <rect x="7" y="20" width="8" height="4" fill="#8575BF"/>
        <rect x="5" y="24" width="4" height="4" fill="#2D2547"/>
      </svg>`
    },
    {
      id: 5,
      name: '第五单元 · 把事情写清楚',
      short: '第五单元',
      color: '#3F6B60',
      lessons: '15 麻雀 · 16 爬天都峰 · 梳理与交流 · 习作：生活万花筒',
      badgeName: '天都奇松',
      badgeSvg: `<svg viewBox="0 0 32 32" width="44" height="44" shape-rendering="crispEdges">
        <rect x="14" y="19" width="4" height="9" fill="#7D5A3C"/>
        <rect x="6" y="15" width="20" height="5" fill="#2E574C"/>
        <rect x="9" y="10" width="14" height="5" fill="#3F6B60"/>
        <rect x="12" y="6" width="8" height="4" fill="#6AA392"/>
        <rect x="6" y="26" width="20" height="3" fill="#8A887E"/>
      </svg>`
    },
    {
      id: 6,
      name: '第六单元 · 世界文化遗产',
      short: '第六单元',
      color: '#9A6826',
      lessons: '17 长城 · 18 颐和园 · 19* 秦兵马俑 · 园地六（黄鹤楼送孟浩然）',
      badgeName: '长城古砖',
      badgeSvg: `<svg viewBox="0 0 32 32" width="44" height="44" shape-rendering="crispEdges">
        <rect x="4" y="8" width="5" height="5" fill="#B5823B"/>
        <rect x="13" y="8" width="6" height="5" fill="#B5823B"/>
        <rect x="23" y="8" width="5" height="5" fill="#B5823B"/>
        <rect x="4" y="13" width="24" height="14" fill="#9A6826"/>
        <rect x="13" y="19" width="6" height="8" fill="#4B3415"/>
        <rect x="6" y="15" width="5" height="3" fill="#D4A65E"/>
        <rect x="21" y="15" width="5" height="3" fill="#D4A65E"/>
      </svg>`
    },
    {
      id: 7,
      name: '第七单元 · 童年成长',
      short: '第七单元',
      color: '#B55733',
      lessons: '20 牛和鹅 · 21 大老虎 · 22* 陀螺 · 23 王戎不取道旁李 · 八字成语',
      badgeName: '彩绘陀螺',
      badgeSvg: `<svg viewBox="0 0 32 32" width="44" height="44" shape-rendering="crispEdges">
        <rect x="14" y="5" width="4" height="5" fill="#59463A"/>
        <rect x="7" y="10" width="18" height="4" fill="#D96B38"/>
        <rect x="9" y="14" width="14" height="4" fill="#F0B94D"/>
        <rect x="11" y="18" width="10" height="4" fill="#3A7CA5"/>
        <rect x="13" y="22" width="6" height="3" fill="#B55733"/>
        <rect x="15" y="25" width="2" height="3" fill="#3A3A3A"/>
      </svg>`
    },
    {
      id: 8,
      name: '第八单元 · 家国情怀',
      short: '第八单元',
      color: '#2F4673',
      lessons: '24 我将无我 · 25 为中华之崛起 · 26* 延安 · 27 古诗三首 · 别董大',
      badgeName: '边塞明月',
      badgeSvg: `<svg viewBox="0 0 32 32" width="44" height="44" shape-rendering="crispEdges">
        <rect x="4" y="4" width="24" height="24" fill="#233659"/>
        <rect x="11" y="7" width="8" height="3" fill="#F6D56B"/>
        <rect x="9" y="10" width="6" height="9" fill="#F6D56B"/>
        <rect x="11" y="19" width="8" height="3" fill="#F6D56B"/>
        <rect x="15" y="10" width="4" height="9" fill="#233659"/>
        <rect x="21" y="10" width="2" height="2" fill="#FFF7D1"/>
        <rect x="4" y="23" width="24" height="5" fill="#17233B"/>
      </svg>`
    }
  ];

  // 状态
  let state = loadState();
  let customQuestions = loadCustomQuestions();
  let currentRound = null;
  let activeTileIndex = null;
  let timerId = null;
  let parentFilterUnit = 0; // 0 = 全部
  let soundEnabled = state.sound !== false;
  let audioCtx = null;

  function defaultState() {
    return {
      seenIds: [],          // 已做过的题 id
      masteredIds: [],      // 已答对过的题 id
      wrongMap: {},         // { qId: { count, lastPicked, lastAt, unit } }
      badges: [],           // 已点亮的 unit id
      totalGems: 0,
      roundsDone: 0,
      mineLevel: 5,         // 默认 5 颗暗雷（可选 3 / 5 / 7）
      timerOn: false,
      sound: true
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch (_) {
      return defaultState();
    }
  }

  function saveState() {
    state.sound = soundEnabled;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function loadCustomQuestions() {
    try {
      const raw = localStorage.getItem(CUSTOM_Q_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function pruneStaleIds() {
    const validIds = new Set(getAllQuestions().map(q => q.id));
    if (validIds.size === 0) return;
    let changed = false;
    state.seenIds = state.seenIds.filter(id => {
      const ok = validIds.has(id);
      if (!ok) changed = true;
      return ok;
    });
    state.masteredIds = state.masteredIds.filter(id => {
      const ok = validIds.has(id);
      if (!ok) changed = true;
      return ok;
    });
    Object.keys(state.wrongMap).forEach(id => {
      if (!validIds.has(id)) {
        delete state.wrongMap[id];
        changed = true;
      }
    });
    if (changed) saveState();
  }

  function getAllQuestions() {
    const base = Array.isArray(window.YUWEN_QUESTIONS) ? window.YUWEN_QUESTIONS : [];
    return base.concat(customQuestions);
  }

  // 轻音效（纯 Web Audio，无需外部音频文件）
  function playTone(type) {
    if (!soundEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const playNote = (freq, start, dur, wave, gainVal) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(gainVal || 0.12, now + start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur);
      };

      if (type === 'gem') {
        playNote(523.25, 0, 0.12, 'triangle', 0.12);
        playNote(659.25, 0.08, 0.18, 'triangle', 0.14);
      } else if (type === 'defuse') {
        playNote(523.25, 0, 0.1, 'square', 0.08);
        playNote(659.25, 0.08, 0.1, 'square', 0.08);
        playNote(783.99, 0.16, 0.22, 'triangle', 0.14);
      } else if (type === 'safe') {
        playNote(330, 0, 0.14, 'sine', 0.1);
        playNote(293.66, 0.1, 0.16, 'sine', 0.08);
      } else if (type === 'boom') {
        playNote(180, 0, 0.18, 'sawtooth', 0.08);
        playNote(120, 0.12, 0.22, 'sawtooth', 0.07);
      } else if (type === 'win') {
        playNote(523.25, 0, 0.12, 'triangle', 0.11);
        playNote(659.25, 0.1, 0.12, 'triangle', 0.11);
        playNote(783.99, 0.2, 0.14, 'triangle', 0.12);
        playNote(1046.5, 0.32, 0.28, 'triangle', 0.14);
      } else if (type === 'bonus') {
        playNote(587.33, 0, 0.1, 'triangle', 0.12);
        playNote(783.99, 0.08, 0.1, 'triangle', 0.12);
        playNote(987.77, 0.16, 0.22, 'triangle', 0.14);
      } else if (type === 'crown') {
        playNote(659.25, 0, 0.1, 'triangle', 0.13);
        playNote(783.99, 0.08, 0.1, 'triangle', 0.13);
        playNote(1046.5, 0.16, 0.14, 'triangle', 0.14);
        playNote(1318.5, 0.28, 0.3, 'triangle', 0.15);
      }
    } catch (_) {}
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 视图切换
  const views = {
    home: document.getElementById('view-home'),
    units: document.getElementById('view-units'),
    game: document.getElementById('view-game'),
    summary: document.getElementById('view-summary'),
    badges: document.getElementById('view-badges'),
    parent: document.getElementById('view-parent')
  };

  let currentView = 'home';

  function showView(name) {
    stopTimer();
    Object.keys(views).forEach(k => views[k].classList.toggle('active', k === name));
    currentView = name;
    const btnBack = document.getElementById('btn-back');
    btnBack.classList.toggle('hidden', name === 'home');

    if (name === 'home') renderHome();
    if (name === 'units') renderUnits();
    if (name === 'badges') renderBadges();
    if (name === 'parent') renderParent();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function updateSoundBtn() {
    document.getElementById('btn-sound').textContent = soundEnabled ? '🔊 音效' : '🔇 静音';
  }

  // 渲染首页
  function renderHome() {
    const allQ = getAllQuestions();
    const wrongCnt = Object.keys(state.wrongMap).length;
    const statsEl = document.getElementById('home-stats');
    statsEl.innerHTML = `
      <span class="stat-pill">📚 全册题库 ${allQ.length} 题</span>
      <span class="stat-pill">💎 累计宝石 ${state.totalGems}</span>
      <span class="stat-pill">🏅 已点亮徽章 ${state.badges.length} / 8</span>
      <span class="stat-pill">📌 待巩固错题 ${wrongCnt} 题</span>
    `;
  }

  // 渲染单元选择页
  function renderUnits() {
    const allQ = getAllQuestions();
    const wrongIds = Object.keys(state.wrongMap);
    const wrongBtn = document.getElementById('btn-wrong-mode');
    const pill = document.getElementById('wrong-total-pill');
    pill.textContent = String(wrongIds.length);
    pill.classList.toggle('zero', wrongIds.length === 0);
    wrongBtn.disabled = wrongIds.length === 0;

    document.getElementById('toggle-timer').checked = !!state.timerOn;

    // 同步雷区难度高亮
    const activeMines = [3, 5, 7].includes(state.mineLevel) ? state.mineLevel : 5;
    document.querySelectorAll('#difficulty-bar .diff-btn').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.mines) === activeMines);
    });

    const grid = document.getElementById('unit-grid');
    grid.innerHTML = '';

    UNITS.forEach(u => {
      const uQs = allQ.filter(q => q.unit === u.id);
      const seenCnt = uQs.filter(q => state.seenIds.includes(q.id)).length;
      const wrongCnt = uQs.filter(q => state.wrongMap[q.id]).length;
      const unlocked = state.badges.includes(u.id);
      const pct = uQs.length ? Math.round((seenCnt / uQs.length) * 100) : 0;

      const card = document.createElement('button');
      card.className = 'unit-card';
      card.innerHTML = `
        <div class="unit-card-top">
          <div class="unit-title-wrap">
            <span class="unit-num" style="background:${u.color}">${u.short}</span>
            <h3 class="unit-name">${u.name.split('·')[1].trim()}</h3>
          </div>
          <div class="unit-badge-mini ${unlocked ? '' : 'locked'}" title="${unlocked ? '已解锁：' + u.badgeName : '完成一局解锁：' + u.badgeName}">
            ${u.badgeSvg}
          </div>
        </div>
        <div class="unit-lessons">${u.lessons}</div>
        <div class="unit-progress-row">
          <span>已刷 ${seenCnt}/${uQs.length}</span>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${u.color}"></div></div>
          ${wrongCnt > 0 ? `<span class="wrong-tag">错 ${wrongCnt}</span>` : `<span>${unlocked ? '🏅 已点亮' : '未开挖'}</span>`}
        </div>
      `;
      card.addEventListener('click', () => startRound({ mode: 'unit', unitId: u.id }));
      grid.appendChild(card);
    });
  }

  // 开一局新探险
  function startRound({ mode, unitId = null, specificIds = null }) {
    const allQ = getAllQuestions();
    let pool = [];
    let label = '';
    let tileColor = '#2E6B56';

    if (mode === 'specific' && Array.isArray(specificIds)) {
      pool = allQ.filter(q => specificIds.includes(q.id));
      label = '🎯 错题复仇局';
      tileColor = '#B55733';
    } else if (mode === 'wrong') {
      const wrongIds = Object.keys(state.wrongMap);
      pool = allQ.filter(q => wrongIds.includes(q.id));
      label = '🎯 全册错题专攻';
      tileColor = '#B55733';
    } else if (mode === 'mix') {
      pool = allQ.slice();
      label = '🎲 全册随机探险';
      tileColor = '#3B6D8C';
    } else {
      const u = UNITS.find(x => x.id === unitId) || UNITS[0];
      pool = allQ.filter(q => q.unit === u.id);
      label = u.name;
      tileColor = u.color;
    }

    if (pool.length === 0) {
      showView('units');
      return;
    }

    // 优先挑没做过的新题，再从旧题里补齐到最多 10 题
    const unseen = shuffle(pool.filter(q => !state.seenIds.includes(q.id)));
    const seen = shuffle(pool.filter(q => state.seenIds.includes(q.id)));
    let picked = unseen.concat(seen).slice(0, Math.min(10, pool.length));
    picked = shuffle(picked);

    // 暗雷数量：按所选难度（3/5/7雷）设置；题数不足10题时按比例缩放，至少留1块安全砖
    const total = picked.length;
    const desired = [3, 5, 7].includes(state.mineLevel) ? state.mineLevel : 5;
    let mineCount = 0;
    if (total >= 10) {
      mineCount = desired;
    } else if (total >= 2) {
      mineCount = Math.min(total - 1, Math.max(1, Math.round((total * desired) / 10)));
    }
    const mineIndices = new Set(shuffle([...Array(total).keys()]).slice(0, mineCount));

    // 每道题动态随机打乱四个选项顺序，防止背 A/B/C/D 位置
    const tiles = picked.map((q, idx) => {
      const optionObjs = q.options.map((text, origIdx) => ({
        text,
        isCorrect: origIdx === q.answer
      }));
      const shuffledOpts = shuffle(optionObjs);
      return {
        index: idx,
        question: q,
        shuffledOpts,
        correctIdx: shuffledOpts.findIndex(o => o.isCorrect),
        hasMine: mineIndices.has(idx),
        hasCrown: false,
        status: 'unopened', // unopened | gem | defused | safe | boom | crown
        pickedIdx: null
      };
    });

    currentRound = {
      mode,
      unitId,
      label,
      tileColor,
      tiles,
      mineTotal: mineCount,
      minesLeft: mineCount,
      bonusPhase: false,
      crownFound: false,
      gems: 0,
      defused: 0,
      shields: 3,
      maxShields: 3,
      wrongThisRound: []
    };

    showView('game');
    renderBoard();
  }

  function renderBoard() {
    if (!currentRound) return;
    const done = currentRound.tiles.filter(t => t.status !== 'unopened').length;
    const total = currentRound.tiles.length;

    document.getElementById('hud-unit-label').textContent = currentRound.label;
    document.getElementById('hud-unit-label').style.background = currentRound.tileColor;
    document.getElementById('hud-progress').textContent = `已挖 ${done} / ${total}`;
    document.getElementById('hud-gems').textContent = String(currentRound.gems);
    document.getElementById('hud-mines').textContent = String(currentRound.minesLeft);

    const shieldsEl = document.getElementById('hud-shields');
    shieldsEl.innerHTML = '';
    for (let i = 0; i < currentRound.maxShields; i++) {
      const span = document.createElement('span');
      span.className = 'shield-pip' + (i >= currentRound.shields ? ' broken' : '');
      span.textContent = '🛡️';
      shieldsEl.appendChild(span);
    }

    const hintEl = document.getElementById('game-hint');
    hintEl.classList.toggle('bonus-active', !!(currentRound.bonusPhase && done < total));
    if (done === 0) {
      hintEl.textContent = `这片秘境藏着 ${currentRound.mineTotal} 颗暗雷，全部清完还会触发双倍矿脉！随便点一块砖开挖。`;
    } else if (done < total && currentRound.bonusPhase) {
      hintEl.textContent = currentRound.crownFound
        ? `👑 王者钻到手！剩下 ${total - done} 块双倍矿脉砖答对继续 💎×2！`
        : `🎉 暗雷全清！剩下 ${total - done} 块变身双倍矿脉，里面藏着 1 颗 👑 隐藏王者钻！`;
    } else if (done < total) {
      hintEl.textContent = `还剩 ${currentRound.minesLeft} 颗暗雷、${total - done} 块砖没挖，继续排雷！`;
    } else {
      hintEl.textContent = '全部挖完啦！';
    }

    const grid = document.getElementById('board-grid');
    grid.innerHTML = '';

    currentRound.tiles.forEach((tile, idx) => {
      const btn = document.createElement('button');
      btn.className = 'tile';
      btn.style.setProperty('--tile-color', currentRound.tileColor);
      const numStr = String(idx + 1).padStart(2, '0');

      if (tile.status === 'unopened') {
        btn.classList.add('unopened');
        if (currentRound.bonusPhase) {
          btn.classList.add('bonus-vein');
          btn.innerHTML = `
            <span class="tile-num">#${numStr}</span>
            <span class="tile-ico">✨</span>
            <span class="tile-label">双倍矿脉</span>
          `;
        } else {
          btn.innerHTML = `
            <span class="tile-num">#${numStr}</span>
            <span class="tile-ico">⛏️</span>
            <span class="tile-label">点击开挖</span>
          `;
        }
        btn.addEventListener('click', () => openTileModal(idx));
      } else if (tile.status === 'crown') {
        btn.classList.add('state-crown');
        btn.innerHTML = `
          <span class="tile-num">#${numStr}</span>
          <span class="tile-ico">👑</span>
          <span class="tile-label">王者钻 +5</span>
        `;
      } else if (tile.status === 'gem') {
        btn.classList.add('state-gem');
        btn.innerHTML = `
          <span class="tile-num">#${numStr}</span>
          <span class="tile-ico">💎</span>
          <span class="tile-label">${tile.bonusGem ? '双倍 💎×2' : '挖到宝石'}</span>
        `;
      } else if (tile.status === 'defused') {
        btn.classList.add('state-defused');
        btn.innerHTML = `
          <span class="tile-num">#${numStr}</span>
          <span class="tile-ico">⚡</span>
          <span class="tile-label">拆雷 💎×2</span>
        `;
      } else if (tile.status === 'safe') {
        btn.classList.add('state-safe');
        btn.innerHTML = `
          <span class="tile-num">#${numStr}</span>
          <span class="tile-ico">🛡️</span>
          <span class="tile-label">平安过关</span>
        `;
      } else if (tile.status === 'boom') {
        btn.classList.add('state-boom');
        btn.innerHTML = `
          <span class="tile-num">#${numStr}</span>
          <span class="tile-ico">💥</span>
          <span class="tile-label">踩到暗雷</span>
        `;
      }

      grid.appendChild(btn);
    });
  }

  // 打开答题弹窗
  function openTileModal(idx) {
    if (!currentRound) return;
    const tile = currentRound.tiles[idx];
    if (tile.status !== 'unopened') return;
    activeTileIndex = idx;

    const q = tile.question;
    document.getElementById('quiz-unit-tag').textContent = `第 ${q.unit} 单元`;
    document.getElementById('quiz-cat-tag').textContent = q.category;
    document.getElementById('quiz-tile-num').textContent = `地砖 #${String(idx + 1).padStart(2, '0')}`;
    const qEl = document.getElementById('quiz-q');
    qEl.innerHTML = formatRichText(q.q);
    qEl.classList.toggle('is-long', q.q.length > 68 || q.q.includes('\n'));

    const optList = document.getElementById('options-list');
    optList.innerHTML = '';
    tile.shuffledOpts.forEach((opt, oIdx) => {
      const btn = document.createElement('button');
      btn.className = 'option-btn';
      btn.dataset.idx = String(oIdx);
      btn.innerHTML = `
        <span class="opt-key">${oIdx + 1}</span>
        <span>${formatRichText(opt.text)}</span>
      `;
      btn.addEventListener('click', () => handleAnswer(oIdx));
      optList.appendChild(btn);
    });

    document.getElementById('feedback-panel').classList.add('hidden');
    document.getElementById('timer-note').classList.add('hidden');
    document.getElementById('quiz-modal').classList.remove('hidden');

    startTimerIfNeeded();
  }

  function startTimerIfNeeded() {
    stopTimer();
    const track = document.getElementById('timer-track');
    const fill = document.getElementById('timer-fill');
    const note = document.getElementById('timer-note');
    if (!state.timerOn) {
      track.classList.add('hidden');
      return;
    }
    track.classList.remove('hidden');
    fill.style.width = '100%';
    let remain = 150; // 15秒（每100ms减1）
    timerId = setInterval(() => {
      remain -= 1;
      fill.style.width = Math.max(0, (remain / 150) * 100) + '%';
      if (remain <= 0) {
        stopTimer();
        note.classList.remove('hidden');
      }
    }, 100);
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function handleAnswer(pickedIdx) {
    if (activeTileIndex === null || !currentRound) return;
    const tile = currentRound.tiles[activeTileIndex];
    if (tile.status !== 'unopened') return;

    stopTimer();
    tile.pickedIdx = pickedIdx;
    const q = tile.question;
    const isRight = pickedIdx === tile.correctIdx;

    // 记为已做
    if (!state.seenIds.includes(q.id)) state.seenIds.push(q.id);

    // 锁住四个选项并高亮
    const btns = document.querySelectorAll('#options-list .option-btn');
    btns.forEach((b, i) => {
      b.disabled = true;
      if (i === tile.correctIdx) b.classList.add('opt-correct');
      else if (i === pickedIdx && !isRight) b.classList.add('opt-wrong');
    });

    const banner = document.getElementById('feedback-banner');
    banner.className = 'feedback-banner';

    if (isRight) {
      if (!state.masteredIds.includes(q.id)) state.masteredIds.push(q.id);
      // 如果是在错题复仇/错题专攻模式下答对，自动移出错题本
      if ((currentRound.mode === 'wrong' || currentRound.mode === 'specific') && state.wrongMap[q.id]) {
        delete state.wrongMap[q.id];
      }

      let shieldMsg = '';
      if (currentRound.shields < currentRound.maxShields) {
        currentRound.shields += 1;
        shieldMsg = '，护盾修复 +1 🛡️';
      }

      if (tile.hasMine) {
        tile.status = 'defused';
        currentRound.gems += 2;
        currentRound.defused += 1;
        currentRound.minesLeft = Math.max(0, currentRound.minesLeft - 1);
        banner.classList.add('is-defused');
        banner.textContent = `⚡ 拆雷成功！这块下面藏着暗雷，答对拿下双倍宝石 💎×2${shieldMsg}`;
        playTone('defuse');
      } else if (currentRound.bonusPhase && tile.hasCrown) {
        tile.status = 'crown';
        currentRound.crownFound = true;
        currentRound.gems += 5;
        banner.classList.add('is-crown');
        banner.textContent = `👑 挖到隐藏王者钻啦！暴击 +5 宝石 💎×5${shieldMsg}`;
        playTone('crown');
      } else if (currentRound.bonusPhase) {
        tile.status = 'gem';
        tile.bonusGem = true;
        currentRound.gems += 2;
        banner.classList.add('is-gem');
        banner.textContent = `✨ 双倍矿脉答对啦！拿下双倍宝石 💎×2${shieldMsg}`;
        playTone('gem');
      } else {
        tile.status = 'gem';
        currentRound.gems += 1;
        banner.classList.add('is-gem');
        banner.textContent = `💎 答对啦！挖出一颗宝石${shieldMsg}`;
        playTone('gem');
      }
    } else {
      // 记入错题本
      const prev = state.wrongMap[q.id];
      state.wrongMap[q.id] = {
        count: (prev ? prev.count : 0) + 1,
        lastPicked: tile.shuffledOpts[pickedIdx].text,
        lastAt: Date.now(),
        unit: q.unit
      };
      if (!currentRound.wrongThisRound.includes(q.id)) {
        currentRound.wrongThisRound.push(q.id);
      }

      if (tile.hasMine) {
        tile.status = 'boom';
        currentRound.minesLeft = Math.max(0, currentRound.minesLeft - 1);
        currentRound.shields = Math.max(0, currentRound.shields - 1);
        banner.classList.add('is-boom');
        banner.textContent = currentRound.shields === 0
          ? '💥 踩到暗雷啦！护盾暂时空了，下一题答对立刻修复一格！'
          : '💥 哎呀，正好踩中暗雷！护盾碎了 1 格，下一题答对就能修回来。';
        playTone('boom');
      } else if (currentRound.bonusPhase && tile.hasCrown) {
        tile.status = 'safe';
        banner.classList.add('is-safe');
        banner.textContent = '👑 哎呀，这块下面正好藏着隐藏王者钻，差一点就拿到了！记住解析下局稳拿。';
        playTone('safe');
      } else {
        tile.status = 'safe';
        banner.classList.add('is-safe');
        banner.textContent = '🛡️ 呼！这块下面没有暗雷，护盾帮你挡住了，不掉血～';
        playTone('safe');
      }
    }

    // 检查是否刚刚清空全部暗雷，且还有未翻开的砖 → 激活双倍彩蛋矿脉＋藏入1颗隐藏王者钻
    const remainingTiles = currentRound.tiles.filter(t => t.status === 'unopened');
    if (
      !currentRound.bonusPhase &&
      currentRound.mineTotal > 0 &&
      currentRound.minesLeft === 0 &&
      remainingTiles.length > 0
    ) {
      currentRound.bonusPhase = true;
      const lucky = remainingTiles[Math.floor(Math.random() * remainingTiles.length)];
      lucky.hasCrown = true;
      banner.textContent += ` ｜ 🎉 暗雷全清！剩下 ${remainingTiles.length} 块变身双倍矿脉，里面藏着 1 颗 👑 王者钻！`;
      setTimeout(() => playTone('bonus'), 260);
    }

    saveState();

    document.getElementById('feedback-tip').textContent = '💡 解析：' + q.tip;
    const remaining = remainingTiles.length;
    document.getElementById('btn-continue').textContent = remaining === 0 ? '查看本局收获 →' : '继续挖（回车）';
    document.getElementById('feedback-panel').classList.remove('hidden');
  }

  function closeQuizModal() {
    stopTimer();
    document.getElementById('quiz-modal').classList.add('hidden');
    activeTileIndex = null;
    if (!currentRound) return;

    renderBoard();
    const remaining = currentRound.tiles.filter(t => t.status === 'unopened').length;
    if (remaining === 0) {
      finishRound();
    }
  }

  // 一局结束
  function finishRound() {
    state.totalGems += currentRound.gems;
    state.roundsDone += 1;

    let unlockedBadge = null;
    if (currentRound.mode === 'unit' && currentRound.unitId) {
      if (!state.badges.includes(currentRound.unitId)) {
        state.badges.push(currentRound.unitId);
        unlockedBadge = UNITS.find(u => u.id === currentRound.unitId);
      }
    }
    saveState();
    playTone('win');

    const unitObj = currentRound.unitId ? UNITS.find(u => u.id === currentRound.unitId) : null;
    const medalEl = document.getElementById('summary-medal');
    medalEl.innerHTML = unitObj
      ? unitObj.badgeSvg
      : `<span style="font-size:44px">💎</span>`;

    const wrongCnt = currentRound.wrongThisRound.length;
    document.getElementById('summary-title').textContent = unlockedBadge
      ? `点亮新图鉴：${unlockedBadge.badgeName}！`
      : (wrongCnt === 0 ? (currentRound.crownFound ? '👑 满星扫清＋王者钻到手！' : '🌟 这一片秘境完美扫清！') : '探险完成！');

    const crownNote = currentRound.crownFound ? '，还顺手挖出了隐藏 👑 王者钻' : '';
    document.getElementById('summary-desc').textContent = wrongCnt === 0
      ? `一题没漏，拆掉 ${currentRound.defused} 颗暗雷${crownNote}，稳得一批！`
      : `挖到 ${currentRound.gems} 颗宝石${crownNote}，有 ${wrongCnt} 道题记进了「今晚就聊」清单，趁热再刷一遍就能消灭掉。`;

    document.getElementById('sum-gems').textContent = String(currentRound.gems);
    document.getElementById('sum-defused').textContent = String(currentRound.defused);
    document.getElementById('sum-wrong').textContent = String(wrongCnt);

    const actions = document.getElementById('summary-actions');
    actions.innerHTML = '';

    if (wrongCnt > 0) {
      const retryBtn = document.createElement('button');
      retryBtn.className = 'btn-primary';
      retryBtn.textContent = `🎯 只刷这 ${wrongCnt} 道错题再来一局`;
      const idsCopy = currentRound.wrongThisRound.slice();
      retryBtn.addEventListener('click', () => startRound({ mode: 'specific', specificIds: idsCopy }));
      actions.appendChild(retryBtn);
    } else if (currentRound.mode === 'unit') {
      const nextBtn = document.createElement('button');
      nextBtn.className = 'btn-primary';
      nextBtn.textContent = '⛏️ 继续挖本单元新题';
      const uId = currentRound.unitId;
      nextBtn.addEventListener('click', () => startRound({ mode: 'unit', unitId: uId }));
      actions.appendChild(nextBtn);
    }

    const backUnitBtn = document.createElement('button');
    backUnitBtn.className = 'btn-secondary';
    backUnitBtn.textContent = '换个单元';
    backUnitBtn.addEventListener('click', () => showView('units'));
    actions.appendChild(backUnitBtn);

    const parentBtn = document.createElement('button');
    parentBtn.className = 'btn-secondary';
    parentBtn.textContent = '打开家长看板';
    parentBtn.addEventListener('click', () => showView('parent'));
    actions.appendChild(parentBtn);

    showView('summary');
  }

  // 渲染图鉴柜
  function renderBadges() {
    const grid = document.getElementById('badge-grid');
    grid.innerHTML = '';
    UNITS.forEach(u => {
      const unlocked = state.badges.includes(u.id);
      const card = document.createElement('div');
      card.className = 'badge-card' + (unlocked ? '' : ' locked');
      card.innerHTML = `
        <div class="badge-svg-wrap">${u.badgeSvg}</div>
        <div class="badge-title">${u.badgeName}</div>
        <div class="badge-sub">${u.short} · ${unlocked ? '已收藏' : '待解锁'}</div>
      `;
      grid.appendChild(card);
    });
  }

  // 渲染家长看板
  function renderParent() {
    const allQ = getAllQuestions();
    const wrongEntries = Object.entries(state.wrongMap)
      .map(([id, info]) => {
        const q = allQ.find(x => x.id === id);
        return q ? { q, info } : null;
      })
      .filter(Boolean)
      .sort((a, b) => (b.info.lastAt || 0) - (a.info.lastAt || 0));

    document.getElementById('parent-wrong-count').textContent = String(wrongEntries.length);
    document.getElementById('btn-parent-drill').disabled = wrongEntries.length === 0;

    // 单元筛选胶囊
    const filterEl = document.getElementById('parent-unit-filter');
    filterEl.innerHTML = '';
    const mkPill = (uId, text) => {
      const b = document.createElement('button');
      b.className = 'filter-pill' + (parentFilterUnit === uId ? ' active' : '');
      b.textContent = text;
      b.addEventListener('click', () => {
        parentFilterUnit = uId;
        renderParent();
      });
      filterEl.appendChild(b);
    };
    mkPill(0, `全部 (${wrongEntries.length})`);
    UNITS.forEach(u => {
      const c = wrongEntries.filter(e => e.q.unit === u.id).length;
      if (c > 0) mkPill(u.id, `${u.short} (${c})`);
    });

    const filtered = parentFilterUnit === 0
      ? wrongEntries
      : wrongEntries.filter(e => e.q.unit === parentFilterUnit);

    const listEl = document.getElementById('parent-wrong-list');
    listEl.innerHTML = '';

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-box">目前没有待巩固错题！今晚可以纯夸，或者让孩子开一局新单元。</div>`;
    } else {
      filtered.forEach(({ q, info }) => {
        const card = document.createElement('div');
        card.className = 'wrong-card';
        card.innerHTML = `
          <div class="wrong-meta">
            <span>第 ${q.unit} 单元 · ${q.category} · 错过 ${info.count} 次</span>
            <button class="filter-pill" data-clear="${q.id}">✓ 聊完了，标为已掌握</button>
          </div>
          <p class="wrong-q">${formatRichText(q.q)}</p>
          <div class="wrong-compare">
            <div class="wc-bad">❌ 孩子误选：${formatRichText(info.lastPicked || '—')}</div>
            <div class="wc-good">✅ 正确答案：${formatRichText(q.options[q.answer])}</div>
          </div>
          <div class="wrong-talk">
            <strong>💬 今晚怎么聊：</strong>${escapeHtml(q.parentHint || q.tip)}
          </div>
        `;
        card.querySelector('[data-clear]').addEventListener('click', () => {
          delete state.wrongMap[q.id];
          saveState();
          renderParent();
        });
        listEl.appendChild(card);
      });
    }

    // 8 单元进度总览
    const tableEl = document.getElementById('parent-unit-table');
    tableEl.innerHTML = '';
    UNITS.forEach(u => {
      const uQs = allQ.filter(q => q.unit === u.id);
      const seenCnt = uQs.filter(q => state.seenIds.includes(q.id)).length;
      const wCnt = uQs.filter(q => state.wrongMap[q.id]).length;
      const pct = uQs.length ? Math.round((seenCnt / uQs.length) * 100) : 0;
      const row = document.createElement('div');
      row.className = 'up-row';
      row.innerHTML = `
        <div class="up-head">
          <span>${u.name}</span>
          <span>已刷 ${seenCnt}/${uQs.length}${wCnt > 0 ? ` · 错 ${wCnt}` : ''}</span>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${u.color}"></div></div>
      `;
      tableEl.appendChild(row);
    });
  }

  // 导入自定义试卷错题 JSON
  function handleImportJson() {
    const input = document.getElementById('import-json-input');
    const status = document.getElementById('import-status');
    const raw = input.value.trim();
    if (!raw) {
      status.textContent = '先在框里粘贴题目 JSON 哦。';
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        status.textContent = '格式不对：需要是一个题目数组 [...]';
        return;
      }
      let added = 0;
      parsed.forEach((item, idx) => {
        if (
          item &&
          typeof item.q === 'string' &&
          Array.isArray(item.options) &&
          item.options.length === 4 &&
          [0, 1, 2, 3].includes(item.answer)
        ) {
          customQuestions.push({
            id: item.id || `custom-${Date.now()}-${idx}`,
            unit: Math.min(8, Math.max(1, Number(item.unit) || 1)),
            category: item.category || '试卷扩充题',
            q: item.q,
            options: item.options,
            answer: item.answer,
            tip: item.tip || '请对照课本和试卷再核对一遍。',
            parentHint: item.parentHint || item.tip || ''
          });
          added += 1;
        }
      });
      if (added === 0) {
        status.textContent = '没有找到符合四选一格式的题目，检查一下字段名。';
        return;
      }
      localStorage.setItem(CUSTOM_Q_KEY, JSON.stringify(customQuestions));
      input.value = '';
      status.textContent = `已成功导入 ${added} 道新题！已自动归入对应单元。`;
      renderParent();
    } catch (err) {
      status.textContent = 'JSON 解析失败：' + err.message;
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 把题干与选项里的【字】逐字渲染成带正下方居中圆点着重号的高亮字，并支持多行舒展排版
  function formatRichText(str) {
    const html = escapeHtml(str).replace(/【([^】]+)】/g, (_, chars) => {
      const inner = Array.from(chars)
        .map(ch => `<span class="hl-char">${ch}</span>`)
        .join('');
      return `<span class="hl-word">${inner}</span>`;
    });
    if (!html.includes('\n')) return html;
    return html
      .split('\n')
      .map(line => `<span class="q-line">${line}</span>`)
      .join('');
  }

  // 事件绑定
  document.getElementById('brand-title').addEventListener('click', () => showView('home'));
  document.getElementById('btn-start').addEventListener('click', () => showView('units'));
  document.getElementById('btn-badges').addEventListener('click', () => showView('badges'));
  document.getElementById('btn-badges-back').addEventListener('click', () => showView('units'));
  document.getElementById('btn-parent').addEventListener('click', () => showView('parent'));
  document.getElementById('btn-parent-back').addEventListener('click', () => showView('units'));
  document.getElementById('btn-parent-drill').addEventListener('click', () => startRound({ mode: 'wrong' }));
  document.getElementById('btn-wrong-mode').addEventListener('click', () => startRound({ mode: 'wrong' }));
  document.getElementById('btn-mix-mode').addEventListener('click', () => startRound({ mode: 'mix' }));
  document.getElementById('btn-continue').addEventListener('click', closeQuizModal);
  document.getElementById('btn-import-json').addEventListener('click', handleImportJson);

  document.getElementById('btn-back').addEventListener('click', () => {
    if (currentView === 'game' || currentView === 'summary' || currentView === 'badges' || currentView === 'parent') {
      showView('units');
    } else {
      showView('home');
    }
  });

  document.getElementById('btn-sound').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    updateSoundBtn();
    saveState();
  });

  document.getElementById('toggle-timer').addEventListener('change', (e) => {
    state.timerOn = e.target.checked;
    saveState();
  });

  document.querySelectorAll('#difficulty-bar .diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = Number(btn.dataset.mines);
      if ([3, 5, 7].includes(m)) {
        state.mineLevel = m;
        saveState();
        document.querySelectorAll('#difficulty-bar .diff-btn').forEach(b => {
          b.classList.toggle('active', Number(b.dataset.mines) === m);
        });
      }
    });
  });

  document.getElementById('btn-restart-round').addEventListener('click', () => {
    if (!currentRound) return;
    startRound({ mode: currentRound.mode, unitId: currentRound.unitId });
  });

  document.getElementById('btn-clear-wrong').addEventListener('click', () => {
    if (!confirm('确定要清空当前错题本吗？')) return;
    state.wrongMap = {};
    saveState();
    renderParent();
  });

  document.getElementById('btn-reset-all').addEventListener('click', () => {
    if (!confirm('确定重置全部已刷进度、宝石和徽章吗？自定义导入的题库会保留。')) return;
    state = defaultState();
    saveState();
    renderParent();
  });

  // 键盘支持：1/2/3/4 选答案，Enter/Space 继续下一块砖
  document.addEventListener('keydown', (e) => {
    const modalOpen = !document.getElementById('quiz-modal').classList.contains('hidden');
    if (!modalOpen) return;

    const feedbackShown = !document.getElementById('feedback-panel').classList.contains('hidden');
    if (!feedbackShown && ['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      handleAnswer(Number(e.key) - 1);
    } else if (feedbackShown && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      closeQuizModal();
    }
  });

  // 初始化
  pruneStaleIds();
  updateSoundBtn();
  showView('home');
})();

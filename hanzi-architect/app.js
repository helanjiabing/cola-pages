/**
 * 汉字建筑师 v2 主程序
 * 流程：拼音工坊（声韵调拼装 / 四选一）→ 结构蓝图（真比例分色部件拼装）→ 笔顺建造（逐笔引导 + 记忆默写退阶）
 */
(function () {
  'use strict';

  const QUICK_SETS = [
    { label: '四上高频词', words: '观潮 宽阔' },
    { label: '自然与动物', words: '鸳鸯 蝴蝶' },
    { label: '易漏部件字', words: '游泳 赢' },
    { label: '三拼与整体认读', words: '跳高 阳光' },
    { label: '日常基础词', words: '学校 树林' },
  ];

  // 用于为结构蓝图提供高质量真实 SVG 干扰部件的样本字
  const DISTRACTOR_SOURCE_CHARS = ['明', '林', '休', '江', '草', '国', '课', '跳', '游', '慢', '家', '想', '间', '远', '猫', '鸭', '村', '好'];

  const STORAGE_REVIEW = 'hanzi_arch_review_v2';
  const STORAGE_PREFS = 'hanzi_arch_prefs_v2';
  const STORAGE_MASTERED = 'hanzi_arch_mastered_v1';

  const state = {
    dict: null,
    allReadings: [],
    shardCache: new Map(),
    distractorPool: [], // [{ label, strokes, medians, indices }]

    prefs: loadPrefs(),
    reviewBook: loadReviewBook(),
    masteredMap: loadMasteredMap(),

    // Textbook drawer state
    packExpanded: false,
    packActiveUnitIdx: 0,

    // Session state
    sessionItems: [], // [{ char, py, allPys, wordText, struct, radical, comps, gfx }]
    currentIdx: 0,
    stageIdx: 0, // 0: pinyin, 1: blueprint, 2: write
    startTime: Date.now(),
    completedKeys: new Set(), // `${char}-${stage}`
    retryCounts: {}, // `${char}` -> total misses this session

    // Stage 1 state
    pyMode: 'assemble', // 'assemble' | 'quiz'
    pyTriggeredFromQuiz: false,
    pySwitchTimer: null,
    pyAnalysis: null,
    pyChoices: null,
    pyQuizOpts: null,
    pySlotVals: [],
    pyActiveSlot: 0,
    pySelectedTone: null,
    pySolved: false,

    // Stage 2 state
    bpShowingPreview: true,
    bpPlaced: new Set(), // component index placed correctly
    bpSelectedCard: null, // card id
    bpCards: [], // [{ id, isReal, compIdx, label, color, svgHtml }]
    bpSolved: false,

    // Stage 3 state
    writeMode: 'guide', // 'guide' | 'memory' | 'free'
    writeStrokeIdx: 0,
    writeMisses: 0,
    writeShowHint: false,
    writeMemoryHidden: false,
    writePeeking: false,
    writeSolved: false,
    activeAnim: null,
    memoryTimer: null,
    peekTimer: null,
    freePaths: [],
  };

  const STAGES = [
    { key: 'pinyin', name: '1. 拼音工坊' },
    { key: 'blueprint', name: '2. 结构蓝图' },
    { key: 'write', name: '3. 笔顺建造' },
  ];

  const $ = (id) => document.getElementById(id);

  // ----- Preferences, Review Book & Mastered Progress -----
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS);
      if (raw) {
        const parsed = JSON.parse(raw);
        // 升级到 v2.2：默认回归「直接拼拼音结构」，避免四选一靠眼熟蒙过去；后续手动切换仍会记忆
        if (!parsed.pyFlowV22) {
          parsed.pyMode = 'assemble';
          parsed.pyFlowV22 = true;
        }
        return Object.assign({ sound: true, pyMode: 'assemble', pyFlowV22: true }, parsed);
      }
    } catch (_) {}
    return { sound: true, pyMode: 'assemble', pyFlowV22: true };
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_PREFS, JSON.stringify(state.prefs));
    } catch (_) {}
  }

  function loadMasteredMap() {
    try {
      const raw = localStorage.getItem(STORAGE_MASTERED);
      if (raw) return JSON.parse(raw) || {};
    } catch (_) {}
    return {};
  }

  function saveMasteredMap() {
    try {
      localStorage.setItem(STORAGE_MASTERED, JSON.stringify(state.masteredMap));
    } catch (_) {}
  }

  function markCharMastered(ch) {
    if (!ch) return;
    state.masteredMap[ch] = Date.now();
    saveMasteredMap();
  }

  function loadReviewBook() {
    try {
      const raw = localStorage.getItem(STORAGE_REVIEW);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return [];
  }

  function saveReviewBook() {
    try {
      localStorage.setItem(STORAGE_REVIEW, JSON.stringify(state.reviewBook.slice(0, 40)));
    } catch (_) {}
  }

  function addToReviewBook(ch) {
    state.reviewBook = [ch, ...state.reviewBook.filter((x) => x !== ch)].slice(0, 40);
    saveReviewBook();
  }

  function removeFromReviewBook(ch) {
    state.reviewBook = state.reviewBook.filter((x) => x !== ch);
    saveReviewBook();
  }

  // ----- Gentle Web Audio & Speech -----
  let audioCtx = null;
  function playTone(freq, dur, type, vol) {
    if (!state.prefs.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol || 0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  function soundGood() {
    playTone(587.33, 0.14, 'triangle', 0.09);
    setTimeout(() => playTone(880, 0.18, 'triangle', 0.07), 75);
  }

  function soundStep() {
    playTone(523.25, 0.09, 'sine', 0.06);
  }

  function soundOops() {
    playTone(220, 0.14, 'sine', 0.06);
  }

  function soundCelebrate() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.22, 'triangle', 0.08), idx * 90);
    });
  }

  // 多音字单字朗读同音映射：避免系统 TTS 朗读单字时把多音字读成错误默认音（如“长大”的“长”读成 cháng）
  const POLYPHONE_TTS_HOMOPHONE = {
    cháng: '常', zhǎng: '掌', lè: '乐', yuè: '月', jué: '决', jiào: '叫',
    hái: '孩', huán: '环', xíng: '形', háng: '航', zhòng: '众', chóng: '虫',
    zháo: '着', zhuó: '浊', wèi: '位', wéi: '围', zhǐ: '止', zhī: '之',
    dì: '弟', fā: '发', fà: '珐', shù: '树', shǔ: '鼠', méi: '梅', mò: '墨',
    dōu: '兜', dū: '督', hǎo: '郝', hào: '浩', hé: '河', huó: '活',
    zhǒng: '肿', gān: '甘', gàn: '赣', jiāo: '交', jiān: '坚', jiàn: '建',
    kōng: '空', kòng: '控', xìng: '幸', xīng: '星', yīng: '婴', yìng: '硬',
    piào: '票', piāo: '飘', zhāo: '招', cháo: '潮', qǔ: '取', qū: '区',
    tiáo: '条', diào: '吊', jiàng: '酱', xiáng: '祥', zàng: '葬', lù: '录',
    lòu: '漏', níng: '凝', nìng: '泞', xì: '戏', jì: '季', mó: '摩',
    xuè: '血', xiě: '写', zhé: '哲', zhē: '遮', zhuǎn: '转', zhuàn: '赚',
    chuán: '船', sì: '四', shì: '世', dǎo: '岛', dào: '到', jià: '架',
    jiǎ: '甲', huá: '滑', huà: '画', chù: '处', chǔ: '楚', cān: '餐',
    shēn: '深', tán: '坛', dàn: '淡', dāng: '当', dàng: '档', huǎng: '恍',
    juàn: '倦', juǎn: '卷', quān: '圈', liàng: '亮', liáng: '凉', nán: '南',
    qiáng: '墙', qiǎng: '抢', sǎn: '伞', shèng: '胜', chéng: '成',
    tiāo: '挑', zhōng: '忠', zhǎo: '找', kàn: '看', kān: '刊', liǎo: '了',
    zǐ: '紫',
  };

  function speakText(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      u.rate = 0.86;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function speakChar(it) {
    if (!it) return;
    let text = it.char;
    if (it.allPys && it.allPys.length > 1 && it.py && POLYPHONE_TTS_HOMOPHONE[it.py]) {
      text = POLYPHONE_TTS_HOMOPHONE[it.py];
    }
    speakText(text);
  }

  // ----- Data Loading -----
  async function loadDict() {
    const res = await fetch('./data/dict.json');
    if (!res.ok) throw new Error('字库加载失败');
    state.dict = await res.json();
    const readingSet = new Set();
    Object.values(state.dict).forEach((entry) => {
      const pys = Array.isArray(entry[0]) ? entry[0] : [entry[0]];
      pys.forEach((p) => readingSet.add(p));
    });
    state.allReadings = Array.from(readingSet);
    const total = Object.keys(state.dict).length;
    $('dictBadge').textContent = `${total.toLocaleString()} 字就绪`;
    $('sessionPill').textContent = `内置 ${total.toLocaleString()} 字`;
    // 后台预热少量真实干扰部件
    preloadDistractors().catch(() => {});
  }

  async function loadCharGraphics(ch) {
    const bucket = (ch.charCodeAt(0) & 0xff).toString(16).padStart(2, '0');
    if (!state.shardCache.has(bucket)) {
      const p = fetch(`./data/g/${bucket}.json`).then((r) => {
        if (!r.ok) throw new Error('笔画分片加载失败');
        return r.json();
      });
      state.shardCache.set(bucket, p);
    }
    const shard = await state.shardCache.get(bucket);
    const raw = shard[ch];
    if (!raw) return null;
    return { strokes: raw[0], medians: raw[1] };
  }

  async function preloadDistractors() {
    const pool = [];
    const seen = new Set();
    await Promise.all(
      DISTRACTOR_SOURCE_CHARS.map(async (ch) => {
        const entry = state.dict && state.dict[ch];
        if (!entry) return;
        const gfx = await loadCharGraphics(ch);
        if (!gfx) return;
        entry[3].forEach(([lbl, idxs]) => {
          if (lbl && lbl !== '部件' && !seen.has(lbl) && idxs.length >= 2 && idxs.length <= 8) {
            seen.add(lbl);
            pool.push({
              label: lbl,
              strokes: gfx.strokes,
              medians: gfx.medians,
              indices: idxs,
            });
          }
        });
      })
    );
    state.distractorPool = pool;
  }

  // ----- Setup Screen & Textbook Pack Drawer -----
  function getInputHanziList() {
    const raw = ($('setupInput')?.value || '').trim();
    const out = [];
    for (const ch of Array.from(raw)) {
      if (/[\u4e00-\u9fff]/.test(ch) && !out.includes(ch)) out.push(ch);
    }
    return out;
  }

  function setInputHanziList(list) {
    $('setupInput').value = list.join(' ');
    renderTextbookPack();
  }

  function getActiveTextbookPack() {
    return Array.isArray(window.TEXTBOOK_PACKS) && window.TEXTBOOK_PACKS.length ? window.TEXTBOOK_PACKS[0] : null;
  }

  function countUnitStats(unit) {
    let total = 0;
    let done = 0;
    unit.lessons.forEach((ls) => {
      for (const ch of Array.from(ls.chars)) {
        total += 1;
        if (state.masteredMap[ch]) done += 1;
      }
    });
    return { total, done };
  }

  function renderTextbookPack() {
    const drawer = $('textbookDrawer');
    const pack = getActiveTextbookPack();
    if (!drawer || !pack) {
      if (drawer) drawer.classList.add('hidden');
      return;
    }

    let semTotal = 0;
    let semDone = 0;
    pack.units.forEach((u) => {
      const st = countUnitStats(u);
      semTotal += st.total;
      semDone += st.done;
    });
    const pct = semTotal ? Math.round((semDone / semTotal) * 100) : 0;

    $('packTitle').textContent = `📚 教材拓展包 · ${pack.name}`;
    $('packProgressPill').textContent = `已练 ${semDone} / ${semTotal} 字`;
    $('packChevron').textContent = state.packExpanded ? '收起 ▴' : '展开 ▾';
    $('packToggle').setAttribute('aria-expanded', state.packExpanded ? 'true' : 'false');
    $('packBody').classList.toggle('hidden', !state.packExpanded);

    if (!state.packExpanded) return;

    const selectedList = getInputHanziList();
    const selectedSet = new Set(selectedList);

    $('packSemesterText').textContent = `整册进度：${semDone} / ${semTotal} 字（${pct}%）`;
    $('packSemesterFill').style.width = `${pct}%`;
    $('packSelHint').textContent = selectedList.length
      ? `已选 ${selectedList.length} 字${selectedList.length > 4 ? '（超过 4 字容易累，可精简）' : '（刚好适合一次练）'}`
      : '点下方生字即可加入输入框，建议每次 2–4 字';

    // Unit tabs
    $('packUnitTabs').innerHTML = pack.units
      .map((u, idx) => {
        const st = countUnitStats(u);
        return `<button type="button" class="pack-unit-tab ${idx === state.packActiveUnitIdx ? 'active' : ''}" data-unit-idx="${idx}">
          <span>${u.name}</span>
          <span class="ut-count">${st.done}/${st.total}</span>
        </button>`;
      })
      .join('');

    $('packUnitTabs').querySelectorAll('.pack-unit-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.packActiveUnitIdx = Number(btn.dataset.unitIdx);
        renderTextbookPack();
      });
    });

    const activeUnit = pack.units[state.packActiveUnitIdx] || pack.units[0];
    const uStat = countUnitStats(activeUnit);
    $('packUnitStat').textContent = `${activeUnit.name} · ${activeUnit.theme}（已练 ${uStat.done} / ${uStat.total} 字）`;

    $('packLessons').innerHTML = activeUnit.lessons
      .map((ls) => {
        const chips = Array.from(ls.chars)
          .map((ch) => {
            const isMastered = !!state.masteredMap[ch];
            const isSel = selectedSet.has(ch);
            return `<button type="button" class="pack-char-btn ${isMastered ? 'mastered' : ''} ${isSel ? 'selected' : ''}" data-pack-char="${ch}" title="${isMastered ? '已练过，可再练' : '点击加入今日字单'}">${ch}</button>`;
          })
          .join('');
        return `<div class="pack-lesson">
          <div class="pack-lesson-title">${ls.title}</div>
          <div class="pack-char-grid">${chips}</div>
        </div>`;
      })
      .join('');

    $('packLessons').querySelectorAll('.pack-char-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = btn.dataset.packChar;
        const cur = getInputHanziList();
        const next = cur.includes(ch) ? cur.filter((x) => x !== ch) : [...cur, ch];
        setInputHanziList(next);
        soundStep();
      });
    });
  }

  function renderSetup() {
    $('quickChips').innerHTML = QUICK_SETS.map(
      (s, i) => `<button type="button" class="chip" data-quick="${i}">${s.label}：${s.words}</button>`
    ).join('');
    $('quickChips').querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = QUICK_SETS[Number(btn.dataset.quick)];
        $('setupInput').value = s.words;
        startSession(s.words);
      });
    });

    updateReviewButton();
    renderTextbookPack();
  }

  function updateReviewButton() {
    const rb = $('reviewBtn');
    const validReview = state.dict ? state.reviewBook.filter((c) => state.dict[c]) : state.reviewBook;
    if (validReview.length > 0) {
      rb.style.display = 'inline-flex';
      $('reviewCount').textContent = validReview.length;
    } else {
      rb.style.display = 'none';
    }
  }

  function showSetupFeedback(msg) {
    const el = $('setupFeedback');
    if (!msg) {
      el.classList.add('hidden');
      return;
    }
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  async function startSession(rawText) {
    if (!state.dict) {
      showSetupFeedback('字库还在加载中，稍等一两秒再试。');
      return;
    }
    const text = (rawText || '').trim() || '鸳鸯 游泳';
    const tokens = text.split(/[，,、。\s；;！？!?]+/).filter(Boolean);
    const items = [];
    const seenChars = new Set();
    const skipped = [];

    tokens.forEach((tok) => {
      const contextPys = PinyinEngine.resolveContextPinyins(tok, state.dict);
      const chars = Array.from(tok);
      chars.forEach((ch, idx) => {
        if (!/[\u4e00-\u9fff]/.test(ch)) return;
        const entry = state.dict[ch];
        if (!entry) {
          if (!skipped.includes(ch)) skipped.push(ch);
          return;
        }
        if (seenChars.has(ch)) return;
        seenChars.add(ch);
        const allPys = Array.isArray(entry[0]) ? entry[0] : [entry[0]];
        const py = contextPys[idx] || allPys[0];
        items.push({
          char: ch,
          py,
          allPys: Array.from(new Set([py, ...allPys])),
          wordText: chars.length > 1 ? tok : '',
          struct: entry[1],
          radical: entry[2],
          comps: entry[3], // [[label, [strokeIdxs]], ...]
          gfx: null,
        });
      });
    });

    if (!items.length) {
      showSetupFeedback('没有识别到可训练的汉字，请输入中文生字或词语，比如：鸳鸯 游泳。');
      return;
    }

    // 限制单次最多 10 字，防过载
    const limited = items.slice(0, 10);
    let notice = '';
    if (skipped.length) notice += `已跳过不在字库内的生僻字符：${skipped.join('、')}。`;
    if (items.length > 10) notice += ' 每次建议专注 2–6 个字，本次已先取前 10 个字。';
    showSetupFeedback(notice);

    $('startBtn').disabled = true;
    $('startBtn').textContent = '正在准备蓝图…';

    try {
      await Promise.all(
        limited.map(async (it) => {
          it.gfx = await loadCharGraphics(it.char);
        })
      );
      if (!state.distractorPool.length) {
        await preloadDistractors();
      }
    } finally {
      $('startBtn').disabled = false;
      $('startBtn').textContent = '开始今日建造';
    }

    const ready = limited.filter((it) => it.gfx);
    if (!ready.length) {
      showSetupFeedback('笔画数据加载失败，请刷新重试。');
      return;
    }

    state.sessionItems = ready;
    state.currentIdx = 0;
    state.stageIdx = 0;
    state.startTime = Date.now();
    state.completedKeys = new Set();
    state.retryCounts = {};
    state.pyMode = state.prefs.pyMode || 'assemble';
    state.pyTriggeredFromQuiz = false;

    $('setupScreen').classList.add('hidden');
    $('workspace').classList.remove('hidden');
    $('backToSetupBtn').classList.remove('hidden');

    initCurrentStageState();
    renderWorkspace();
  }

  function currentItem() {
    return state.sessionItems[state.currentIdx];
  }

  function isWordDone(ch) {
    return STAGES.every((st) => state.completedKeys.has(`${ch}-${st.key}`));
  }

  function markStageComplete(stageKey) {
    const it = currentItem();
    if (!it) return false;
    const key = `${it.char}-${stageKey}`;
    const isFirst = !state.completedKeys.has(key);
    state.completedKeys.add(key);
    if (isWordDone(it.char)) {
      markCharMastered(it.char);
    }
    updateRailAndHeader();
    return isFirst;
  }

  function recordMiss(ch) {
    state.retryCounts[ch] = (state.retryCounts[ch] || 0) + 1;
    if (state.retryCounts[ch] >= 2) {
      addToReviewBook(ch);
    }
  }

  function clearTimersAndAnim() {
    if (state.activeAnim) {
      state.activeAnim.cancel();
      state.activeAnim = null;
    }
    if (state.memoryTimer) {
      clearInterval(state.memoryTimer);
      state.memoryTimer = null;
    }
    if (state.peekTimer) {
      clearTimeout(state.peekTimer);
      state.peekTimer = null;
    }
    if (state.pySwitchTimer) {
      clearTimeout(state.pySwitchTimer);
      state.pySwitchTimer = null;
    }
  }

  function initCurrentStageState() {
    clearTimersAndAnim();
    const it = currentItem();
    if (!it) return;

    if (state.stageIdx === 0) {
      const analysis = PinyinEngine.analyzePinyin(it.py);
      state.pyMode = state.prefs.pyMode || 'assemble';
      state.pyTriggeredFromQuiz = false;
      state.pyAnalysis = analysis;
      state.pyChoices = PinyinEngine.buildAssemblyChoices(analysis);
      state.pyQuizOpts = PinyinEngine.buildQuizOptions(it.py, state.allReadings);
      state.pySlotVals = new Array(analysis.slots.length).fill('');
      state.pyActiveSlot = 0;
      state.pySelectedTone = null;
      state.pySolved = false;
    } else if (state.stageIdx === 1) {
      const isSingle = it.struct === 'single' || it.comps.length <= 1;
      state.bpShowingPreview = true;
      state.bpPlaced = new Set();
      state.bpSelectedCard = null;
      state.bpSolved = isSingle ? false : false;

      if (!isSingle) {
        const realCards = it.comps.map(([lbl, idxs], idx) => {
          const color = StrokeEngine.COMPONENT_COLORS[idx % StrokeEngine.COMPONENT_COLORS.length];
          return {
            id: `real_${idx}`,
            isReal: true,
            compIdx: idx,
            label: lbl === '部件' ? `部件${idx + 1}` : lbl,
            rawLabel: lbl,
            color,
            // 拼装阶段统一中性墨色，杜绝“看颜色猜答案”漏洞
            svgHtml: StrokeEngine.renderComponentTileSVG(it.gfx.strokes, it.gfx.medians, idxs, '#26323d'),
          };
        });

        // 挑选 2-3 个真实干扰部件（不与当前字的部件重名）
        const realLabels = new Set(it.comps.map((c) => c[0]));
        const distCount = it.comps.length >= 4 ? 2 : 3;
        const cands = state.distractorPool
          .filter((d) => !realLabels.has(d.label))
          .sort(() => Math.random() - 0.5)
          .slice(0, distCount);

        const distCards = cands.map((d, i) => ({
          id: `dist_${i}`,
          isReal: false,
          compIdx: -1,
          label: d.label,
          rawLabel: d.label,
          color: '#26323d',
          svgHtml: StrokeEngine.renderComponentTileSVG(d.strokes, d.medians, d.indices, '#26323d'),
        }));

        state.bpCards = [...realCards, ...distCards].sort(() => Math.random() - 0.5);
      } else {
        state.bpCards = [];
      }
    } else if (state.stageIdx === 2) {
      state.writeMode = 'guide';
      state.writeStrokeIdx = 0;
      state.writeMisses = 0;
      state.writeShowHint = false;
      state.writeMemoryHidden = false;
      state.writePeeking = false;
      state.writeSolved = false;
      state.freePaths = [];
    }
  }

  function goToStage(idx) {
    state.stageIdx = idx;
    initCurrentStageState();
    renderWorkspace();
  }

  function goToWord(idx) {
    state.currentIdx = idx;
    state.stageIdx = 0;
    initCurrentStageState();
    renderWorkspace();
  }

  function advanceNext() {
    clearTimersAndAnim();
    if (state.stageIdx < STAGES.length - 1) {
      state.stageIdx += 1;
      initCurrentStageState();
      renderWorkspace();
      return;
    }
    // 当前字全部 3 步完成：若零失误且在复习本里则移出
    const it = currentItem();
    if (it && !state.retryCounts[it.char]) {
      removeFromReviewBook(it.char);
    }
    if (state.currentIdx < state.sessionItems.length - 1) {
      state.currentIdx += 1;
      state.stageIdx = 0;
      initCurrentStageState();
      renderWorkspace();
    } else {
      renderDoneScreen();
    }
  }

  // ----- Render Shell -----
  function updateRailAndHeader() {
    const totalWords = state.sessionItems.length;
    const doneWords = state.sessionItems.filter((it) => isWordDone(it.char)).length;
    const totalSteps = totalWords * STAGES.length;
    const doneSteps = state.completedKeys.size;
    const mins = Math.max(0, Math.round((Date.now() - state.startTime) / 60000));

    $('sessionPill').textContent = `已完成 ${doneWords} / ${totalWords} 字`;
    $('timeStat').textContent = `${mins} 分钟`;
    $('progressStat').textContent = `${doneWords} / ${totalWords} 字`;
    $('progressBar').style.width = `${totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0}%`;

    // Word tabs
    $('wordTabs').innerHTML = state.sessionItems
      .map((it, i) => {
        const dots = STAGES.map((st) => {
          const ok = state.completedKeys.has(`${it.char}-${st.key}`);
          return `<span class="dot ${ok ? 'done' : ''}" title="${st.name}"></span>`;
        }).join('');
        // 仅在拼音关通过后，或当前字已进入后续关时才显示读音，避免左侧剧透未练字
        const showPy = state.completedKeys.has(`${it.char}-pinyin`) || (i === state.currentIdx && state.stageIdx > 0);
        return `<button type="button" class="word-tab ${i === state.currentIdx ? 'active' : ''}" data-word-idx="${i}">
          <span class="wt-left">
            <span class="wt-char">${it.char}</span>
            <span class="wt-py">${showPy ? it.py : '···'}</span>
          </span>
          <span class="wt-dots">${dots}</span>
        </button>`;
      })
      .join('');

    $('wordTabs').querySelectorAll('.word-tab').forEach((btn) => {
      btn.addEventListener('click', () => goToWord(Number(btn.dataset.wordIdx)));
    });

    // Stage nav
    const cur = currentItem();
    $('stageNav').innerHTML = STAGES.map((st, i) => {
      const done = cur && state.completedKeys.has(`${cur.char}-${st.key}`);
      return `<button type="button" class="stage-btn ${i === state.stageIdx ? 'active' : ''}" data-stage-idx="${i}">
        <span>${st.name}</span>
        <span class="check-mark">${done ? '✓' : ''}</span>
      </button>`;
    }).join('');

    $('stageNav').querySelectorAll('.stage-btn').forEach((btn) => {
      btn.addEventListener('click', () => goToStage(Number(btn.dataset.stageIdx)));
    });
  }

  function renderWorkspace() {
    updateRailAndHeader();
    if (state.stageIdx === 0) renderPinyinStage();
    else if (state.stageIdx === 1) renderBlueprintStage();
    else renderWriteStage();
  }

  // =========================================================================
  // STAGE 1: 拼音工坊（声韵调拼装 + 四选一）
  // =========================================================================
  function renderPinyinStage() {
    const it = currentItem();
    const an = state.pyAnalysis;
    const isAssemble = state.pyMode === 'assemble';

    const wordCtxHtml =
      it.wordText && Array.from(it.wordText).length > 1
        ? `<div class="word-context"><button type="button" class="word-context-btn" id="speakWordBtn" title="点这里听整个词组">词语：${Array.from(it.wordText)
            .map((c) => (c === it.char ? `<strong>${c}</strong>` : c))
            .join('')} <span class="wc-icon">🔊</span></button></div>`
        : '';

    const badges = [
      `<span class="tag-pill accent">${an.typeLabel}</span>`,
      it.allPys.length > 1 && !it.wordText ? `<span class="tag-pill warm">多音字</span>` : '',
    ].join('');

    let bodyHtml = '';

    if (isAssemble) {
      const assembled = PinyinEngine.assembleWrittenPinyin(state.pySlotVals, state.pySelectedTone || 5);
      const previewHtml = assembled
        ? `<div class="py-preview" id="pyPreview">${assembled}</div>`
        : `<div class="py-preview placeholder" id="pyPreview">点选或拖入下方积木，再选声调</div>`;

      const slotsHtml = an.slots
        .map((slot, idx) => {
          const val = state.pySlotVals[idx];
          const isWide = slot.role === 'whole';
          const isTarget = !val && idx === state.pyActiveSlot;
          return `<div class="py-slot ${isWide ? 'wide' : ''} ${val ? 'filled' : ''} ${isTarget ? 'target-active' : ''}" data-slot-idx="${idx}" data-slot-role="${slot.role}">
            <span class="slot-role">${slot.label}</span>
            <span class="slot-val ${val ? '' : 'empty'}">${val || '___'}</span>
          </div>`;
        })
        .join('');

      const tonesHtml = PinyinEngine.TONE_LIST.map(
        (t) => `<button type="button" class="tone-btn ${state.pySelectedTone === t.tone ? 'selected' : ''}" data-tone="${t.tone}">
          <span class="t-mark">${t.svg || t.mark}</span>
          <span class="t-lbl">${t.label}</span>
        </button>`
      ).join('');

      const traysHtml = state.pyChoices
        .map(
          (grp) => `<div class="tray-group">
            <div class="tray-title">${grp.title}</div>
            <div class="py-tiles">
              ${grp.tiles
                .map((tile) => {
                  const used = state.pySlotVals.includes(tile);
                  return `<div class="py-tile ${used ? 'used' : ''}" data-tile-val="${tile}" data-tile-role="${grp.role}">${tile}</div>`;
                })
                .join('')}
            </div>
          </div>`
        )
        .join('');

      const assemblePrompt = state.pyTriggeredFromQuiz
        ? `刚才四选一混了没关系，听听「${it.char}」的读音，把声母、韵母和声调积木亲手拼出来。`
        : an.ruleNote || '按声母、韵母顺序放好积木，再选声调。';

      bodyHtml = `
        ${previewHtml}
        <div class="py-slots" id="pySlots">${slotsHtml}</div>
        <div class="tone-row" id="toneRow">${tonesHtml}</div>
        <div class="py-tray-wrap">${traysHtml}</div>
        <div class="feedback-box ${state.pyTriggeredFromQuiz ? 'bad' : ''}" id="pyFeedback">${assemblePrompt}</div>
        <div class="stage-footer">
          <button type="button" class="btn ghost sm" id="pyResetBtn">清空重拼</button>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn primary" id="pyCheckBtn">检查拼音</button>
            <button type="button" class="btn primary hidden" id="pyNextBtn">下一步：看结构蓝图 →</button>
          </div>
        </div>
      `;
    } else {
      // 模式 B（可选）：真实规范四选一，选错仍会自动切回拼结构拆解
      const optsHtml = state.pyQuizOpts
        .map((py) => `<button type="button" class="quiz-opt" data-quiz-py="${py}">${py}</button>`)
        .join('');
      bodyHtml = `
        <div class="quiz-grid" id="pyQuizGrid">${optsHtml}</div>
        <div class="feedback-box" id="pyFeedback">从下面四个真实读音里选出“${it.char}”的读音；选对了直接过关，选混了会自动切回积木拼一遍。</div>
        <div class="stage-footer">
          <span></span>
          <button type="button" class="btn primary hidden" id="pyNextBtn">下一步：看结构蓝图 →</button>
        </div>
      `;
    }

    $('stageContainer').innerHTML = `
      <div class="stage-header">
        <div class="stage-title-wrap">
          <h2>拼音工坊 ${badges}</h2>
          <p class="stage-desc">听读音，把声母、韵母和声调积木亲手拼出来，不靠看选项猜。</p>
        </div>
        <div class="seg-control" role="tablist" aria-label="拼音练习模式">
          <button type="button" class="seg-btn ${isAssemble ? 'active' : ''}" data-pymode="assemble">拼拼音结构</button>
          <button type="button" class="seg-btn ${!isAssemble ? 'active' : ''}" data-pymode="quiz">四选一</button>
        </div>
      </div>

      <div class="hero-char-box">
        <div class="hero-char-row">
          <div class="hero-char">${it.char}</div>
          <button type="button" class="speak-btn" id="speakBtn">🔊 听读音</button>
        </div>
        ${wordCtxHtml}
      </div>

      ${bodyHtml}
    `;

    // Bind top controls
    $('speakBtn').addEventListener('click', () => speakChar(it));
    const speakWordBtn = $('speakWordBtn');
    if (speakWordBtn) {
      speakWordBtn.addEventListener('click', () => speakText(it.wordText));
    }
    $('stageContainer').querySelectorAll('[data-pymode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.pymode;
        if (state.pyMode !== m) {
          if (state.pySwitchTimer) {
            clearTimeout(state.pySwitchTimer);
            state.pySwitchTimer = null;
          }
          state.pyMode = m;
          state.pyTriggeredFromQuiz = false;
          state.prefs.pyMode = m;
          state.prefs.pyFlowV22 = true;
          savePrefs();
          renderPinyinStage();
        }
      });
    });

    if (isAssemble) {
      bindPinyinAssembleEvents();
    } else {
      bindPinyinQuizEvents();
    }
  }

  function placePinyinTile(val, role, explicitSlotIdx) {
    const an = state.pyAnalysis;
    let targetIdx = typeof explicitSlotIdx === 'number' ? explicitSlotIdx : -1;
    if (targetIdx === -1) {
      // 优先匹配同角色空槽，其次同角色槽
      targetIdx = an.slots.findIndex((s, i) => s.role === role && !state.pySlotVals[i]);
      if (targetIdx === -1) targetIdx = an.slots.findIndex((s) => s.role === role);
      if (targetIdx === -1) targetIdx = state.pyActiveSlot;
    }
    if (targetIdx < 0 || targetIdx >= an.slots.length) return;
    state.pySlotVals[targetIdx] = val;
    const nextEmpty = state.pySlotVals.findIndex((v) => !v);
    state.pyActiveSlot = nextEmpty === -1 ? targetIdx : nextEmpty;
    soundStep();
    renderPinyinStage();
  }

  function bindPinyinAssembleEvents() {
    // Click slot to clear or focus
    $('pySlots').querySelectorAll('.py-slot').forEach((slotEl) => {
      slotEl.addEventListener('click', () => {
        const idx = Number(slotEl.dataset.slotIdx);
        if (state.pySlotVals[idx]) {
          state.pySlotVals[idx] = '';
          state.pyActiveSlot = idx;
          renderPinyinStage();
        } else {
          state.pyActiveSlot = idx;
          renderPinyinStage();
        }
      });
    });

    // Tone buttons
    $('toneRow').querySelectorAll('.tone-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.pySelectedTone = Number(btn.dataset.tone);
        soundStep();
        renderPinyinStage();
      });
    });

    // Tiles: unified click + pointer drag
    $('stageContainer').querySelectorAll('.py-tile').forEach((tileEl) => {
      setupPointerDragOrTap(tileEl, {
        ghostHtml: () => `<span style="font-size:24px;font-weight:800;padding:8px 16px;">${tileEl.dataset.tileVal}</span>`,
        onTap: () => placePinyinTile(tileEl.dataset.tileVal, tileEl.dataset.tileRole),
        onDrop: (clientX, clientY) => {
          const hit = findElementAt(clientX, clientY, '.py-slot');
          if (hit) {
            const sIdx = Number(hit.dataset.slotIdx);
            placePinyinTile(tileEl.dataset.tileVal, tileEl.dataset.tileRole, sIdx);
          }
        },
        onHover: (clientX, clientY) => {
          $('pySlots').querySelectorAll('.py-slot').forEach((el) => el.classList.remove('target-active'));
          const hit = findElementAt(clientX, clientY, '.py-slot');
          if (hit) hit.classList.add('target-active');
        },
      });
    });

    $('pyResetBtn').addEventListener('click', () => {
      state.pySlotVals = new Array(state.pyAnalysis.slots.length).fill('');
      state.pyActiveSlot = 0;
      state.pySelectedTone = null;
      renderPinyinStage();
    });

    $('pyCheckBtn').addEventListener('click', checkPinyinAssemble);
    $('pyNextBtn').addEventListener('click', () => goToStage(1));

    if (state.pySolved) {
      $('pyCheckBtn').classList.add('hidden');
      $('pyNextBtn').classList.remove('hidden');
      const fb = $('pyFeedback');
      fb.className = 'feedback-box good';
      fb.textContent = `拼对了！“${currentItem().char}” 读 ${currentItem().py}。`;
    }
  }

  function checkPinyinAssemble() {
    const it = currentItem();
    const an = state.pyAnalysis;
    const fb = $('pyFeedback');

    if (state.pySlotVals.some((v) => !v)) {
      soundOops();
      fb.className = 'feedback-box bad';
      fb.textContent = '还有空槽没放积木哦，先把每个位置填上。';
      return;
    }
    if (!state.pySelectedTone) {
      soundOops();
      fb.className = 'feedback-box bad';
      fb.textContent = '别忘了给它选一个声调（一声到四声或轻声）。';
      return;
    }

    const assembled = PinyinEngine.assembleWrittenPinyin(state.pySlotVals, state.pySelectedTone);
    const validTargets = it.wordText ? [an.raw] : it.allPys.map((p) => PinyinEngine.analyzePinyin(p).raw);

    if (validTargets.includes(assembled)) {
      state.pySolved = true;
      markStageComplete('pinyin');
      soundGood();
      speakChar(it);
      fb.className = 'feedback-box good';
      let extra = '';
      if (an.jqxRule) extra = '（记住：j/q/x 后面 ü 摘帽写成 u）';
      else if (an.type === 'whole') extra = '（整体认读，整块拿捏！）';
      else if (an.type === 'three') extra = '（三拼音节拼得很准！）';
      fb.textContent = `拼对了！${it.char} 读 ${assembled} ${extra}`;
      $('pyCheckBtn').classList.add('hidden');
      $('pyNextBtn').classList.remove('hidden');
    } else {
      soundOops();
      recordMiss(it.char);
      fb.className = 'feedback-box bad';
      // 给出精准原因，不笼统说“不对”
      const userBase = PinyinEngine.stripTone(assembled).base;
      if (userBase === an.base) {
        fb.textContent = `声韵母全对，就是声调差一点！再听一遍读音选声调。`;
      } else {
        const wrongSlot = an.slots.find((s, i) => state.pySlotVals[i] !== s.expected);
        fb.textContent = wrongSlot
          ? `再检查一下「${wrongSlot.label}」这一格，可以点上面的「听读音」再听一遍。`
          : `读音还差一点，再听一遍调整积木。`;
      }
    }
  }

  function bindPinyinQuizEvents() {
    const it = currentItem();
    const an = state.pyAnalysis;
    const validTargets = it.wordText ? [an.raw] : it.allPys.map((p) => PinyinEngine.analyzePinyin(p).raw);
    const fb = $('pyFeedback');

    $('pyQuizGrid').querySelectorAll('.quiz-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.pySolved || state.pySwitchTimer) return;
        const chosen = btn.dataset.quizPy;
        $('pyQuizGrid').querySelectorAll('.quiz-opt').forEach((b) => b.classList.remove('correct', 'wrong'));
        if (validTargets.includes(chosen)) {
          btn.classList.add('correct');
          state.pySolved = true;
          markStageComplete('pinyin');
          soundGood();
          speakChar(it);
          fb.className = 'feedback-box good';
          fb.textContent = `一次选对！“${it.char}” 读 ${chosen}（${an.typeLabel}），直接看结构蓝图。`;
          $('pyNextBtn').classList.remove('hidden');
        } else {
          btn.classList.add('wrong');
          soundOops();
          recordMiss(it.char);
          fb.className = 'feedback-box bad';
          fb.textContent = `不是 ${chosen}，咱们把「${it.char}」拆开，听着读音自己拼一遍！`;
          // 禁用四选一选项，防止直接试错抄答案，0.95 秒后遮住选项切入拼拼音结构
          $('pyQuizGrid').querySelectorAll('.quiz-opt').forEach((b) => {
            b.disabled = true;
          });
          const guardChar = it.char;
          state.pySwitchTimer = setTimeout(() => {
            state.pySwitchTimer = null;
            if (state.stageIdx !== 0 || currentItem()?.char !== guardChar) return;
            state.pyMode = 'assemble';
            state.pyTriggeredFromQuiz = true;
            state.pySlotVals = new Array(state.pyAnalysis.slots.length).fill('');
            state.pyActiveSlot = 0;
            state.pySelectedTone = null;
            renderPinyinStage();
            speakChar(it);
          }, 950);
        }
      });
    });

    $('pyNextBtn').addEventListener('click', () => goToStage(1));
  }

  // =========================================================================
  // STAGE 2: 结构蓝图（真比例分色透视 + 矢量部件拼装）
  // =========================================================================
  function renderBlueprintStage() {
    const it = currentItem();
    const structLabel = StrokeEngine.STRUCT_LABELS[it.struct] || '结构拆解';
    const isSingle = it.struct === 'single' || it.comps.length <= 1;

    if (isSingle) {
      renderSingleCharBlueprint(it, structLabel);
      return;
    }

    const strokes = it.gfx.strokes;
    const medians = it.gfx.medians;
    const compMetas = it.comps.map(([lbl, idxs], idx) => {
      const color = StrokeEngine.COMPONENT_COLORS[idx % StrokeEngine.COMPONENT_COLORS.length];
      const bbox = StrokeEngine.computeBBox(strokes, medians, idxs);
      const room = StrokeEngine.getTouchableRoomRect(bbox);
      return { idx, label: lbl === '部件' ? `部件${idx + 1}` : lbl, idxs, color, bbox, room };
    });

    // 按面积从大到小排序渲染房间，保证全包围/半包围里的内房间永远在顶层可点可放！
    const roomOrder = compMetas.slice().sort((a, b) => b.room.area - a.room.area);

    const legendHtml = compMetas
      .map((m) => {
        const miniSvg = StrokeEngine.renderComponentTileSVG(strokes, medians, m.idxs, m.color);
        return `<span class="legend-chip">
          <span class="legend-dot" style="background:${m.color}"></span>
          <span style="display:inline-flex;width:18px;height:18px;align-items:center;justify-content:center;">${miniSvg}</span>
          <span>（${m.idxs.length}画）</span>
        </span>`;
      })
      .join('');

    // 田字格内 SVG
    const placedPaths = compMetas
      .filter((m) => state.bpShowingPreview || state.bpPlaced.has(m.idx))
      .map((m) => {
        const op = state.bpShowingPreview ? '0.92' : '1';
        return m.idxs.map((si) => `<path d="${strokes[si]}" fill="${m.color}" opacity="${op}" />`).join('');
      })
      .join('');

    // 拼装阶段隐藏整字底影，避免直接照描轮廓；只有点“偷看蓝图”或放对房间后才显影
    const ghostAllPaths = '';

    const roomsSvg = state.bpShowingPreview
      ? ''
      : roomOrder
          .map((m) => {
            if (state.bpPlaced.has(m.idx)) return '';
            // 未拼装房间统一蓝图蓝，避免颜色配对作弊
            const roomCol = '#325D88';
            return `<g class="room-hit" data-room-idx="${m.idx}">
              <rect class="room-rect" x="${m.room.x.toFixed(1)}" y="${m.room.y.toFixed(1)}" width="${m.room.w.toFixed(1)}" height="${m.room.h.toFixed(1)}" rx="28" fill="${roomCol}" fill-opacity="0.06" stroke="${roomCol}" stroke-width="8" stroke-dasharray="22 14" />
              <text x="${(m.room.x + m.room.w / 2).toFixed(1)}" y="${(m.room.y + m.room.h / 2 + 24).toFixed(1)}" text-anchor="middle" font-size="64" font-weight="700" fill="${roomCol}" opacity="0.38" pointer-events="none">${m.idx + 1}</text>
            </g>`;
          })
          .join('');

    const cardsHtml = state.bpCards
      .map((card) => {
        const isPlaced = card.isReal && state.bpPlaced.has(card.compIdx);
        const isSel = state.bpSelectedCard === card.id;
        return `<div class="comp-card ${isPlaced ? 'placed' : ''} ${isSel ? 'selected' : ''}" data-card-id="${card.id}">
          ${card.svgHtml}
        </div>`;
      })
      .join('');

    const rightPanelHtml = state.bpShowingPreview
      ? `
        <div class="part-legend">${legendHtml}</div>
        <div class="feedback-box" style="margin-top:0;">
          <strong>先看透视蓝图：</strong>「${it.char}」是<strong>${structLabel}</strong>，共 ${it.comps.length} 个房间（${strokes.length} 画）。留意每个颜色块在田字格里真实占多大地方，看清了就开始动手拼！
        </div>
        <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn primary lg" id="startAssembleBpBtn">看清了，开始拼装零件 →</button>
        </div>
      `
      : `
        ${state.bpSolved ? `<div class="part-legend">${legendHtml}</div>` : ''}
        <div class="group-label">建材托盘（拖进左侧对应房间，或先点零件再点房间）</div>
        <div class="comp-tray" id="compTray">${cardsHtml}</div>
        <div class="feedback-box ${state.bpSolved ? 'good' : ''}" id="bpFeedback">
          ${state.bpSolved ? `拼装完工！${it.char} 的 ${it.comps.length} 个部件严丝合缝，记住这个占格比例，下一步亲手写！` : `还有 ${it.comps.length - state.bpPlaced.size} 个房间待拼装。里面混入了干扰零件，靠形状和记忆选，不靠颜色猜。`}
        </div>
      `;

    $('stageContainer').innerHTML = `
      <div class="stage-header">
        <div class="stage-title-wrap">
          <h2>结构蓝图：${it.char}
            <span class="tag-pill brand">${structLabel}</span>
            <span class="tag-pill">部首 ${it.radical}</span>
          </h2>
          <p class="stage-desc">每个房间都是按这个字真实的笔画比例画的，不是死方框。</p>
        </div>
        <div class="badge-row">
          ${!state.bpShowingPreview && !state.bpSolved ? '<button type="button" class="btn ghost sm" id="peekBpBtn">👁 偷看蓝图</button>' : ''}
          <button type="button" class="btn ghost sm" id="bpSpeakBtn">🔊 ${it.py}</button>
        </div>
      </div>

      <div class="blueprint-layout">
        <div class="tianzige-frame" id="bpBoard">
          <svg class="tzg-svg" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
            ${StrokeEngine.tianzigeGridMarkup()}
            <g transform="translate(0,900) scale(1,-1)">
              ${ghostAllPaths}
              ${placedPaths}
            </g>
            ${roomsSvg}
          </svg>
        </div>
        <div>${rightPanelHtml}</div>
      </div>

      <div class="stage-footer">
        <button type="button" class="btn ghost sm" id="bpBackBtn">← 回拼音工坊</button>
        <div style="display:flex;gap:8px;">
          ${!state.bpShowingPreview && !state.bpSolved ? '<button type="button" class="btn ghost sm" id="bpResetBtn">重拼</button>' : ''}
          <button type="button" class="btn primary ${state.bpSolved ? '' : 'hidden'}" id="bpNextBtn">下一步：笔顺建造 →</button>
        </div>
      </div>
    `;

    $('bpSpeakBtn').addEventListener('click', () => speakChar(it));
    $('bpBackBtn').addEventListener('click', () => goToStage(0));
    $('bpNextBtn').addEventListener('click', () => goToStage(2));

    if (state.bpShowingPreview) {
      $('startAssembleBpBtn').addEventListener('click', () => {
        state.bpShowingPreview = false;
        soundStep();
        renderBlueprintStage();
      });
    } else {
      const peekBtn = $('peekBpBtn');
      if (peekBtn) {
        peekBtn.addEventListener('click', () => {
          state.bpShowingPreview = true;
          renderBlueprintStage();
          setTimeout(() => {
            if (state.stageIdx === 1 && !state.bpSolved) {
              state.bpShowingPreview = false;
              renderBlueprintStage();
            }
          }, 1800);
        });
      }
      const resetBtn = $('bpResetBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          state.bpPlaced = new Set();
          state.bpSelectedCard = null;
          state.bpSolved = false;
          renderBlueprintStage();
        });
      }
      bindBlueprintAssembleEvents(compMetas);
    }
  }

  function tryPlaceComponent(cardId, roomIdx) {
    const it = currentItem();
    const card = state.bpCards.find((c) => c.id === cardId);
    if (!card || (card.isReal && state.bpPlaced.has(card.compIdx))) return;

    const fb = $('bpFeedback');
    // 允许相同部件文字的房间互换（例如“林”的左右两个木，“森”的三个木）
    const targetLabel = it.comps[roomIdx][0];
    const isExactMatch = card.isReal && (card.compIdx === roomIdx || (card.rawLabel === targetLabel && card.rawLabel !== '部件'));

    if (isExactMatch) {
      // 如果互换了同名部件（如林的两个木），标记 roomIdx 对应的真卡片为已放置
      if (card.compIdx !== roomIdx) {
        const other = state.bpCards.find((c) => c.isReal && c.compIdx === roomIdx);
        if (other) {
          const tmp = other.compIdx;
          other.compIdx = card.compIdx;
          card.compIdx = tmp;
        }
      }
      state.bpPlaced.add(roomIdx);
      state.bpSelectedCard = null;
      soundStep();

      if (state.bpPlaced.size === it.comps.length) {
        state.bpSolved = true;
        markStageComplete('blueprint');
        soundGood();
      }
      renderBlueprintStage();
    } else {
      soundOops();
      recordMiss(it.char);
      const cardEl = $('compTray').querySelector(`[data-card-id="${cardId}"]`);
      if (cardEl) {
        cardEl.classList.remove('shake');
        void cardEl.offsetWidth;
        cardEl.classList.add('shake');
      }
      if (fb) {
        fb.className = 'feedback-box bad';
        fb.textContent = card.isReal
          ? '这个零件是真的，但放错房间了！对比一下零件形状和格子的高矮宽窄。'
          : `「${card.label}」不是「${it.char}」的零件，它是干扰项，换一个试试！`;
      }
    }
  }

  function bindBlueprintAssembleEvents() {
    // Click room
    $('bpBoard').querySelectorAll('.room-hit').forEach((roomEl) => {
      roomEl.addEventListener('click', () => {
        if (!state.bpSelectedCard) {
          const fb = $('bpFeedback');
          if (fb) {
            fb.className = 'feedback-box';
            fb.textContent = '先在右边选一块零件，或者直接把零件拖进这个房间。';
          }
          return;
        }
        tryPlaceComponent(state.bpSelectedCard, Number(roomEl.dataset.roomIdx));
      });
    });

    // Cards: unified click + pointer drag
    $('compTray').querySelectorAll('.comp-card').forEach((cardEl) => {
      const cardId = cardEl.dataset.cardId;
      const card = state.bpCards.find((c) => c.id === cardId);
      if (!card || (card.isReal && state.bpPlaced.has(card.compIdx))) return;

      setupPointerDragOrTap(cardEl, {
        ghostHtml: () => `<div style="width:76px;height:76px;padding:6px;display:flex;align-items:center;justify-content:center;">${card.svgHtml}</div>`,
        onTap: () => {
          state.bpSelectedCard = state.bpSelectedCard === cardId ? null : cardId;
          soundStep();
          renderBlueprintStage();
        },
        onDrop: (clientX, clientY) => {
          const hit = findElementAt(clientX, clientY, '.room-hit');
          if (hit) {
            tryPlaceComponent(cardId, Number(hit.dataset.roomIdx));
          }
        },
        onHover: (clientX, clientY) => {
          $('bpBoard').querySelectorAll('.room-rect').forEach((el) => el.classList.remove('drop-hover'));
          const hit = findElementAt(clientX, clientY, '.room-hit');
          if (hit) {
            const rect = hit.querySelector('.room-rect');
            if (rect) rect.classList.add('drop-hover');
          }
        },
      });
    });
  }

  function renderSingleCharBlueprint(it, structLabel) {
    const strokes = it.gfx.strokes;
    const medians = it.gfx.medians;
    const colors = strokes.map((_, i) => StrokeEngine.COMPONENT_COLORS[i % StrokeEngine.COMPONENT_COLORS.length]);

    $('stageContainer').innerHTML = `
      <div class="stage-header">
        <div class="stage-title-wrap">
          <h2>结构蓝图：${it.char}
            <span class="tag-pill brand">${structLabel}</span>
            <span class="tag-pill">共 ${strokes.length} 画</span>
          </h2>
          <p class="stage-desc">这是独体字，不硬拆假偏旁。直接看清它在田字格的中线重心和每一笔走向。</p>
        </div>
        <button type="button" class="btn ghost sm" id="bpSpeakBtn">🔊 ${it.py}</button>
      </div>

      <div class="blueprint-layout">
        <div class="tianzige-frame">
          <svg class="tzg-svg" id="singleSvg" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
            ${StrokeEngine.tianzigeGridMarkup()}
            <g transform="translate(0,900) scale(1,-1)">
              ${strokes.map((sp) => `<path d="${sp}" fill="#2b3640" opacity="0.14" />`).join('')}
            </g>
            <g class="anim-layer"></g>
          </svg>
        </div>
        <div>
          <div class="feedback-box" style="margin-top:0;">
            <strong>独体字观察要点：</strong>留意哪一笔压在田字格竖中线或横中线上，上下左右哪边伸展。看完演示就可以直接去写！
          </div>
          <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn ghost" id="playSingleBtn">▶ 播放笔顺结构</button>
            <button type="button" class="btn primary" id="singleOkBtn">看清重心了，去写字 →</button>
          </div>
        </div>
      </div>

      <div class="stage-footer">
        <button type="button" class="btn ghost sm" id="bpBackBtn">← 回拼音工坊</button>
        <span></span>
      </div>
    `;

    $('bpSpeakBtn').addEventListener('click', () => speakChar(it));
    $('bpBackBtn').addEventListener('click', () => goToStage(0));

    const play = () => {
      if (state.activeAnim) state.activeAnim.cancel();
      state.activeAnim = StrokeEngine.playStrokeAnimation($('singleSvg'), strokes, medians, colors);
    };
    $('playSingleBtn').addEventListener('click', play);
    $('singleOkBtn').addEventListener('click', () => {
      markStageComplete('blueprint');
      soundGood();
      goToStage(2);
    });
    play();
  }

  // =========================================================================
  // STAGE 3: 笔顺建造（真·逐笔引导写字 + 看一眼默写退阶 + 自由格）
  // =========================================================================
  function getStrokeColorMap(it) {
    const map = new Array(it.gfx.strokes.length).fill(StrokeEngine.COMPONENT_COLORS[0]);
    it.comps.forEach(([, idxs], cIdx) => {
      const col = StrokeEngine.COMPONENT_COLORS[cIdx % StrokeEngine.COMPONENT_COLORS.length];
      idxs.forEach((si) => {
        map[si] = col;
      });
    });
    return map;
  }

  function renderWriteStage() {
    const it = currentItem();
    const strokes = it.gfx.strokes;
    const medians = it.gfx.medians;
    const strokeColors = getStrokeColorMap(it);
    const total = strokes.length;
    const mode = state.writeMode;

    // 决定底字透明度
    let guideOpacity = 0.14;
    if (mode === 'memory') {
      guideOpacity = state.writeMemoryHidden ? (state.writePeeking ? 0.16 : 0) : 0.22;
    } else if (mode === 'free') {
      guideOpacity = 0.08;
    }

    // 在默写偷看蓝图时，用彩色淡影提示部件框架
    const guidePaths = strokes
      .map((sp, i) => {
        const fill = mode === 'memory' && state.writePeeking ? strokeColors[i] : '#2b3640';
        return `<path d="${sp}" fill="${fill}" opacity="${guideOpacity}" />`;
      })
      .join('');

    // 已写对的笔画（逐笔模式）
    const donePaths =
      mode === 'free'
        ? ''
        : strokes
            .slice(0, state.writeStrokeIdx)
            .map((sp, i) => `<path d="${sp}" fill="${strokeColors[i]}" />`)
            .join('');

    // 当前笔提示（guide 模式默认给起点圆点，写错 2 次或点提示给完整走笔箭头）
    let hintMarkup = '';
    if (mode !== 'free' && state.writeStrokeIdx < total) {
      const curColor = strokeColors[state.writeStrokeIdx];
      if (state.writeShowHint || (mode === 'guide' && state.writeMisses >= 1)) {
        hintMarkup = StrokeEngine.renderHintGuideMarkup(medians[state.writeStrokeIdx], curColor);
      } else if (mode === 'guide') {
        const sp = StrokeEngine.toSvgPoint(medians[state.writeStrokeIdx][0]);
        hintMarkup = `<g pointer-events="none">
          <circle cx="${sp[0]}" cy="${sp[1]}" r="26" fill="${curColor}" opacity="0.24" />
          <circle cx="${sp[0]}" cy="${sp[1]}" r="12" fill="${curColor}" stroke="#fff" stroke-width="4" />
        </g>`;
      }
    }

    const pillsHtml = strokes
      .map((_, i) => {
        const cls = i < state.writeStrokeIdx ? 'done' : i === state.writeStrokeIdx ? 'current' : '';
        const bg = i < state.writeStrokeIdx ? `style="background:${strokeColors[i]}"` : '';
        return `<span class="stroke-pill ${cls}" ${bg}>${i + 1}</span>`;
      })
      .join('');

    const legendHtml = it.comps
      .map(([lbl, idxs], cIdx) => {
        const col = StrokeEngine.COMPONENT_COLORS[cIdx % StrokeEngine.COMPONENT_COLORS.length];
        const miniSvg = StrokeEngine.renderComponentTileSVG(strokes, medians, idxs, col);
        return `<span class="legend-chip"><span class="legend-dot" style="background:${col}"></span><span style="display:inline-flex;width:18px;height:18px;align-items:center;justify-content:center;">${miniSvg}</span></span>`;
      })
      .join('');

    let defaultMsg = '';
    if (state.writeSolved) {
      defaultMsg = `完工！「${it.char}」全部 ${total} 画按正确笔顺建好了。`;
    } else if (mode === 'guide') {
      defaultMsg = `正在写第 ${state.writeStrokeIdx + 1} / ${total} 画。从圆点处起笔，顺着方向一笔一划写。`;
    } else if (mode === 'memory') {
      defaultMsg = state.writeMemoryHidden
        ? `底字已藏好！凭结构记忆写第 ${state.writeStrokeIdx + 1} / ${total} 画，卡住可以点「偷看 2 秒蓝图」。`
        : `先用 3 秒记住部件结构，马上开始默写！`;
    } else {
      defaultMsg = `自由练写格：按刚才记下的结构和笔顺，自己完整写一遍。`;
    }

    const isLastWord = state.currentIdx >= state.sessionItems.length - 1;

    $('stageContainer').innerHTML = `
      <div class="stage-header">
        <div class="stage-title-wrap">
          <h2>笔顺建造：${it.char}
            <span class="tag-pill brand">${it.py}</span>
            <span class="tag-pill">${StrokeEngine.STRUCT_LABELS[it.struct] || ''}</span>
          </h2>
          <p class="stage-desc">每一笔按部件上色，先建好一个房间再建下一个，不再把字当图画瞎描。</p>
        </div>
        <div class="seg-control" role="tablist" aria-label="书写模式">
          <button type="button" class="seg-btn ${mode === 'guide' ? 'active' : ''}" data-wmode="guide">跟着建</button>
          <button type="button" class="seg-btn ${mode === 'memory' ? 'active' : ''}" data-wmode="memory">看一眼默写</button>
          <button type="button" class="seg-btn ${mode === 'free' ? 'active' : ''}" data-wmode="free">自由格</button>
        </div>
      </div>

      <div class="writer-layout">
        <div class="writer-box" id="writerBox">
          <svg id="writerSvg" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
            ${StrokeEngine.tianzigeGridMarkup()}
            <g transform="translate(0,900) scale(1,-1)">
              ${guidePaths}
              ${donePaths}
            </g>
            ${hintMarkup}
            <g class="anim-layer"></g>
          </svg>
          <canvas id="writerCanvas" width="680" height="680"></canvas>
        </div>

        <div>
          <div class="part-legend">${legendHtml}</div>

          ${
            mode !== 'free'
              ? `<div class="stroke-counter">
                  <span>当前进度：<strong>${Math.min(state.writeStrokeIdx, total)} / ${total} 画</strong></span>
                  <span style="font-size:12.5px;color:var(--ink-muted)">${state.writeSolved ? '已完工 ✓' : '按正确笔顺逐笔检测'}</span>
                </div>
                <div class="stroke-dots">${pillsHtml}</div>`
              : ''
          }

          <div class="writer-tools">
            <button type="button" class="btn ghost sm" id="demoAnimBtn">▶ 演示笔顺</button>
            ${mode !== 'free' && !state.writeSolved ? '<button type="button" class="btn ghost sm" id="hintStrokeBtn">💡 提示这一笔</button>' : ''}
            ${mode === 'memory' && state.writeMemoryHidden && !state.writeSolved ? '<button type="button" class="btn ghost sm" id="peekMemBtn">👁 偷看 2 秒蓝图</button>' : ''}
            <button type="button" class="btn ghost sm" id="clearWriteBtn">重来</button>
          </div>

          <div class="feedback-box ${state.writeSolved ? 'good' : ''}" id="writeFeedback">${defaultMsg}</div>
        </div>
      </div>

      <div class="stage-footer">
        <button type="button" class="btn ghost sm" id="writeBackBtn">← 回结构蓝图</button>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${mode === 'guide' && state.writeSolved ? '<button type="button" class="btn ghost" id="tryMemoryBtn">挑战「看一眼默写」</button>' : ''}
          ${mode === 'free' ? '<button type="button" class="btn primary" id="freeDoneBtn">写好了，标记完成</button>' : ''}
          <button type="button" class="btn primary ${state.writeSolved ? '' : 'hidden'}" id="writeNextBtn">
            ${isLastWord ? '今日建造完工 ✓' : `下一个字：${state.sessionItems[state.currentIdx + 1].char} →`}
          </button>
        </div>
      </div>
    `;

    // Mode switching
    $('stageContainer').querySelectorAll('[data-wmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.wmode;
        clearTimersAndAnim();
        state.writeMode = m;
        state.writeStrokeIdx = 0;
        state.writeMisses = 0;
        state.writeShowHint = false;
        state.writeSolved = false;
        state.writePeeking = false;
        state.freePaths = [];

        if (m === 'memory') {
          state.writeMemoryHidden = false;
          renderWriteStage();
          startMemoryCountdown();
        } else {
          state.writeMemoryHidden = false;
          renderWriteStage();
        }
      });
    });

    $('demoAnimBtn').addEventListener('click', () => {
      if (state.activeAnim) state.activeAnim.cancel();
      state.activeAnim = StrokeEngine.playStrokeAnimation($('writerSvg'), strokes, medians, strokeColors);
    });

    const hintBtn = $('hintStrokeBtn');
    if (hintBtn) {
      hintBtn.addEventListener('click', () => {
        state.writeShowHint = true;
        renderWriteStage();
        if (state.activeAnim) state.activeAnim.cancel();
        state.activeAnim = StrokeEngine.playStrokeAnimation($('writerSvg'), strokes, medians, strokeColors, {
          onlyIndex: state.writeStrokeIdx,
        });
      });
    }

    const peekBtn = $('peekMemBtn');
    if (peekBtn) {
      peekBtn.addEventListener('click', () => {
        state.writePeeking = true;
        renderWriteStage();
        if (state.peekTimer) clearTimeout(state.peekTimer);
        state.peekTimer = setTimeout(() => {
          state.writePeeking = false;
          if (state.stageIdx === 2 && state.writeMode === 'memory') renderWriteStage();
        }, 2000);
      });
    }

    $('clearWriteBtn').addEventListener('click', () => {
      clearTimersAndAnim();
      state.writeStrokeIdx = 0;
      state.writeMisses = 0;
      state.writeShowHint = false;
      state.writeSolved = false;
      state.freePaths = [];
      if (state.writeMode === 'memory') {
        state.writeMemoryHidden = false;
        renderWriteStage();
        startMemoryCountdown();
      } else {
        renderWriteStage();
      }
    });

    $('writeBackBtn').addEventListener('click', () => goToStage(1));
    $('writeNextBtn').addEventListener('click', advanceNext);

    const tryMemBtn = $('tryMemoryBtn');
    if (tryMemBtn) {
      tryMemBtn.addEventListener('click', () => {
        clearTimersAndAnim();
        state.writeMode = 'memory';
        state.writeStrokeIdx = 0;
        state.writeMisses = 0;
        state.writeShowHint = false;
        state.writeSolved = false;
        state.writeMemoryHidden = false;
        renderWriteStage();
        startMemoryCountdown();
      });
    }

    const freeDoneBtn = $('freeDoneBtn');
    if (freeDoneBtn) {
      freeDoneBtn.addEventListener('click', () => {
        if (state.freePaths.length < Math.min(2, it.gfx.strokes.length)) {
          soundOops();
          const fb = $('writeFeedback');
          fb.className = 'feedback-box bad';
          fb.textContent = '还没写够笔画哦，先在田字格里完整写一遍。';
          return;
        }
        state.writeSolved = true;
        markStageComplete('write');
        soundGood();
        renderWriteStage();
      });
    }

    setupWriterCanvas();
  }

  function startMemoryCountdown() {
    let sec = 3;
    const fb = $('writeFeedback');
    if (fb) fb.textContent = `看 3 秒记住部件结构（${sec}）…`;
    state.memoryTimer = setInterval(() => {
      sec -= 1;
      if (sec <= 0) {
        clearInterval(state.memoryTimer);
        state.memoryTimer = null;
        state.writeMemoryHidden = true;
        renderWriteStage();
      } else {
        const el = $('writeFeedback');
        if (el) el.textContent = `看 3 秒记住部件结构（${sec}）…`;
      }
    }, 1000);
  }

  function setupWriterCanvas() {
    const canvas = $('writerCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const it = currentItem();
    const strokes = it.gfx.strokes;
    const medians = it.gfx.medians;

    let drawing = false;
    let activePointerId = null;
    let currentPts = [];

    function redrawFree() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (state.writeMode !== 'free') return;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#1f2933';
      state.freePaths.forEach((path) => {
        if (path.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(path[0][0], path[0][1]);
        for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
        ctx.stroke();
      });
    }
    redrawFree();

    function getCanvasPt(e) {
      const rect = canvas.getBoundingClientRect();
      return [
        ((e.clientX - rect.left) * canvas.width) / rect.width,
        ((e.clientY - rect.top) * canvas.height) / rect.height,
      ];
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (state.writeMode !== 'free' && state.writeSolved) return;
      if (state.writeMode === 'memory' && !state.writeMemoryHidden) return;
      if (state.activeAnim) {
        state.activeAnim.cancel();
        state.activeAnim = null;
      }
      drawing = true;
      activePointerId = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      const pt = getCanvasPt(e);
      currentPts = [pt];
      e.preventDefault();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!drawing || e.pointerId !== activePointerId) return;
      const pt = getCanvasPt(e);
      const prev = currentPts[currentPts.length - 1];
      if (Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < 2.5) return;
      currentPts.push(pt);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 14;
      ctx.strokeStyle = state.writeMode === 'free' ? '#1f2933' : '#2e6b5e';
      ctx.beginPath();
      ctx.moveTo(prev[0], prev[1]);
      ctx.lineTo(pt[0], pt[1]);
      ctx.stroke();
      e.preventDefault();
    });

    function finishStroke(e) {
      if (!drawing || e.pointerId !== activePointerId) return;
      drawing = false;
      activePointerId = null;

      if (state.writeMode === 'free') {
        if (currentPts.length >= 2) state.freePaths.push(currentPts.slice());
        currentPts = [];
        return;
      }

      // 转换到 0..1024 SVG 坐标判定
      const svgPts = currentPts.map(([x, y]) => [(x / canvas.width) * 1024, (y / canvas.height) * 1024]);
      const expectedMed = medians[state.writeStrokeIdx];
      const res = StrokeEngine.evaluateStroke(svgPts, expectedMed);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (res.ok) {
        state.writeStrokeIdx += 1;
        state.writeMisses = 0;
        state.writeShowHint = false;

        if (state.writeStrokeIdx >= strokes.length) {
          state.writeSolved = true;
          markStageComplete('write');
          soundCelebrate();
        } else {
          soundStep();
        }
        renderWriteStage();
      } else {
        soundOops();
        state.writeMisses += 1;
        if (state.writeMisses >= 2) {
          state.writeShowHint = true;
          recordMiss(it.char);
        }
        renderWriteStage();
        const fb = $('writeFeedback');
        if (fb) {
          fb.className = 'feedback-box bad';
          fb.textContent = res.msg;
        }
        if (state.writeShowHint) {
          const strokeColors = getStrokeColorMap(it);
          state.activeAnim = StrokeEngine.playStrokeAnimation($('writerSvg'), strokes, medians, strokeColors, {
            onlyIndex: state.writeStrokeIdx,
          });
        }
      }
    }

    canvas.addEventListener('pointerup', finishStroke);
    canvas.addEventListener('pointercancel', finishStroke);
  }

  // =========================================================================
  // 完成总结页
  // =========================================================================
  function renderDoneScreen() {
    clearTimersAndAnim();
    updateRailAndHeader();
    soundCelebrate();

    const mins = Math.max(1, Math.round((Date.now() - state.startTime) / 60000));
    const cardsHtml = state.sessionItems
      .map((it) => {
        const misses = state.retryCounts[it.char] || 0;
        const note = misses === 0 ? '一次全通，很稳' : misses === 1 ? '小卡顿 1 次，已拿下' : `卡顿 ${misses} 次，已加入待巩固字本`;
        return `<div class="done-char-card">
          <div class="dc-top">
            <span class="dc-char">${it.char}</span>
            <span class="dc-py">${it.py}</span>
          </div>
          <div class="dc-note">${StrokeEngine.STRUCT_LABELS[it.struct] || ''} · ${note}</div>
        </div>`;
      })
      .join('');

    $('stageContainer').innerHTML = `
      <div class="done-wrap">
        <div class="done-seal">成</div>
        <h2 style="margin:0 0 6px;">今日建造完工！</h2>
        <p class="lead" style="margin:0;">本次共完成 ${state.sessionItems.length} 个字，用时约 ${mins} 分钟。练完就停，手和眼睛都歇一歇。</p>
        <div class="done-grid">${cardsHtml}</div>
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:16px;">
          <button type="button" class="btn ghost" id="doneBackBtn">换一组新字</button>
          <button type="button" class="btn primary" id="doneReplayBtn">用「看一眼默写」再测一遍</button>
        </div>
      </div>
    `;

    $('doneBackBtn').addEventListener('click', showSetupScreen);
    $('doneReplayBtn').addEventListener('click', () => {
      state.currentIdx = 0;
      state.stageIdx = 2;
      initCurrentStageState();
      state.writeMode = 'memory';
      state.writeMemoryHidden = false;
      renderWorkspace();
      startMemoryCountdown();
    });
  }

  function showSetupScreen() {
    clearTimersAndAnim();
    $('workspace').classList.add('hidden');
    $('setupScreen').classList.remove('hidden');
    $('backToSetupBtn').classList.add('hidden');
    updateReviewButton();
    renderTextbookPack();
  }

  // =========================================================================
  // 统一触摸/鼠标 拖拽与点按引擎（完美兼容 iPad Safari + 桌面）
  // =========================================================================
  function findElementAt(x, y, selector) {
    const ghost = $('dragGhost');
    ghost.classList.add('hidden');
    const el = document.elementFromPoint(x, y);
    ghost.classList.remove('hidden');
    if (!el) return null;
    return el.closest ? el.closest(selector) : null;
  }

  function setupPointerDragOrTap(el, handlers) {
    let startX = 0, startY = 0;
    let dragging = false;
    let pointerId = null;

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      startX = e.clientX;
      startY = e.clientY;
      dragging = false;
      pointerId = e.pointerId;
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointerId) return;
      const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
      const ghost = $('dragGhost');
      if (!dragging && dist >= 8) {
        dragging = true;
        ghost.innerHTML = handlers.ghostHtml();
        ghost.classList.remove('hidden');
      }
      if (dragging) {
        ghost.style.left = `${e.clientX}px`;
        ghost.style.top = `${e.clientY}px`;
        if (handlers.onHover) handlers.onHover(e.clientX, e.clientY);
      }
    });

    function end(e) {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      const ghost = $('dragGhost');
      if (dragging) {
        dragging = false;
        if (handlers.onDrop) handlers.onDrop(e.clientX, e.clientY);
        ghost.classList.add('hidden');
        ghost.innerHTML = '';
      } else {
        if (handlers.onTap) handlers.onTap();
      }
    }

    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', () => {
      pointerId = null;
      dragging = false;
      $('dragGhost').classList.add('hidden');
    });
  }

  // ----- Global Init -----
  function syncSoundButton() {
    $('soundToggle').textContent = state.prefs.sound ? '🔊 音效开' : '🔇 音效关';
  }

  function bindGlobalEvents() {
    syncSoundButton();
    $('soundToggle').addEventListener('click', () => {
      state.prefs.sound = !state.prefs.sound;
      savePrefs();
      syncSoundButton();
    });

    $('startBtn').addEventListener('click', () => startSession($('setupInput').value));
    $('reviewBtn').addEventListener('click', () => {
      const words = state.reviewBook.slice(0, 6).join(' ');
      $('setupInput').value = words;
      startSession(words);
    });
    $('backToSetupBtn').addEventListener('click', showSetupScreen);
    $('brandHome').addEventListener('click', showSetupScreen);

    // Textbook pack drawer events
    $('packToggle').addEventListener('click', () => {
      state.packExpanded = !state.packExpanded;
      renderTextbookPack();
    });
    $('packPickNextBtn').addEventListener('click', () => {
      const pack = getActiveTextbookPack();
      if (!pack) return;
      const unit = pack.units[state.packActiveUnitIdx] || pack.units[0];
      const unmastered = [];
      unit.lessons.forEach((ls) => {
        for (const ch of Array.from(ls.chars)) {
          if (!state.masteredMap[ch] && !unmastered.includes(ch)) unmastered.push(ch);
        }
      });
      if (!unmastered.length) {
        showSetupFeedback(`${unit.name} 已经全部练完啦！可以切到下一单元，或者直接点具体字复习。`);
        return;
      }
      showSetupFeedback('');
      setInputHanziList(unmastered.slice(0, 4));
      soundStep();
    });
    $('packClearSelBtn').addEventListener('click', () => {
      setInputHanziList([]);
    });
    $('setupInput').addEventListener('input', () => {
      if (state.packExpanded) renderTextbookPack();
    });
  }

  async function init() {
    bindGlobalEvents();
    renderSetup();
    try {
      await loadDict();
      updateReviewButton();
    } catch (err) {
      $('dictBadge').textContent = '字库加载异常';
      showSetupFeedback('无法加载本地字库数据，请通过网页地址打开（勿直接双击裸 HTML 文件）。');
    }
  }

  init();
})();

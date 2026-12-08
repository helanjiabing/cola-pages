/**
 * 规范汉语拼音引擎（部编版小学语文标准）
 * - 23 声母 / 3 介母 / 24 韵母 / 16 整体认读音节
 * - j/q/x 遇 ü 摘帽规则、标准标调规则
 * - 常见小学多音词上下文消歧
 * - 按易混音分组出真实干扰项（平翘舌、鼻边音、前后鼻音、复韵母），绝不编造非法拼音
 */
(function (global) {
  'use strict';

  const TONE_MARKS = {
    a: ['a', 'ā', 'á', 'ǎ', 'à', 'a'],
    o: ['o', 'ō', 'ó', 'ǒ', 'ò', 'o'],
    e: ['e', 'ē', 'é', 'ě', 'è', 'e'],
    i: ['i', 'ī', 'í', 'ǐ', 'ì', 'i'],
    u: ['u', 'ū', 'ú', 'ǔ', 'ù', 'u'],
    'ü': ['ü', 'ǖ', 'ǘ', 'ǚ', 'ǜ', 'ü'],
  };

  const CHAR_TO_BASE = {};
  Object.keys(TONE_MARKS).forEach((v) => {
    TONE_MARKS[v].forEach((ch, idx) => {
      if (idx >= 1 && idx <= 4) CHAR_TO_BASE[ch] = [v, idx];
    });
  });
  CHAR_TO_BASE['ń'] = ['n', 2];
  CHAR_TO_BASE['ň'] = ['n', 3];
  CHAR_TO_BASE['ǹ'] = ['n', 4];
  CHAR_TO_BASE['ḿ'] = ['m', 2];

  const WHOLE_SYLLABLES = [
    'zhi', 'chi', 'shi', 'ri', 'zi', 'ci', 'si',
    'yi', 'wu', 'yu', 'ye', 'yue', 'yuan', 'yin', 'yun', 'ying',
  ];
  const WHOLE_SET = new Set(WHOLE_SYLLABLES);

  const INITIALS = [
    'zh', 'ch', 'sh',
    'b', 'p', 'm', 'f', 'd', 't', 'n', 'l',
    'g', 'k', 'h', 'j', 'q', 'x',
    'r', 'z', 'c', 's', 'y', 'w',
  ];

  const MEDIALS = ['i', 'u', 'ü'];

  const FINALS = [
    'a', 'o', 'e', 'i', 'u', 'ü',
    'ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 'üe', 'er',
    'an', 'en', 'in', 'un', 'ün',
    'ang', 'eng', 'ing', 'ong',
  ];
  const FINAL_SET = new Set(FINALS);

  // 声母易混分组（只出真实声母）
  const INITIAL_GROUPS = [
    ['z', 'zh', 'c', 'ch', 's', 'sh', 'r'],
    ['n', 'l', 'd', 't'],
    ['b', 'p', 'm', 'f'],
    ['g', 'k', 'h'],
    ['j', 'q', 'x', 'y'],
    ['y', 'w', 'r', 'l'],
  ];

  // 韵母易混分组（只出真实韵母）
  const FINAL_GROUPS = [
    ['an', 'ang', 'en', 'eng', 'ai'],
    ['en', 'eng', 'in', 'ing', 'un'],
    ['in', 'ing', 'ün', 'un', 'ie'],
    ['ou', 'ao', 'iu', 'ui', 'ong'],
    ['ai', 'ei', 'ie', 'ui', 'ao'],
    ['ie', 'üe', 'ei', 'i', 'ü'],
    ['a', 'o', 'e', 'ao', 'ai'],
    ['i', 'u', 'ü', 'ui', 'iu'],
    ['un', 'ün', 'ong', 'eng', 'in'],
    ['er', 'e', 'en', 'ei', 'ao'],
  ];

  // 整体认读音节分组
  const WHOLE_GROUPS = [
    ['zhi', 'chi', 'shi', 'ri', 'zi', 'ci', 'si'],
    ['yi', 'wu', 'yu', 'ye', 'yue', 'yuan', 'yin', 'yun', 'ying'],
  ];

  // 常见小学多音词上下文消歧表
  const POLYPHONE_WORDS = {
    '音乐': ['yīn', 'yuè'], '乐曲': ['yuè', 'qǔ'], '乐器': ['yuè', 'qì'], '快乐': ['kuài', 'lè'], '欢乐': ['huān', 'lè'],
    '长大': ['zhǎng', 'dà'], '成长': ['chéng', 'zhǎng'], '班长': ['bān', 'zhǎng'], '家长': ['jiā', 'zhǎng'],
    '长短': ['cháng', 'duǎn'], '长江': ['cháng', 'jiāng'], '长城': ['cháng', 'chéng'], '长久': ['cháng', 'jiǔ'],
    '银行': ['yín', 'háng'], '行业': ['háng', 'yè'], '一行': ['yī', 'háng'], '行列': ['háng', 'liè'],
    '行走': ['xíng', 'zǒu'], '行动': ['xíng', 'dòng'], '行人': ['xíng', 'rén'], '不行': ['bù', 'xíng'],
    '睡觉': ['shuì', 'jiào'], '午觉': ['wǔ', 'jiào'], '觉得': ['jué', 'de'], '感觉': ['gǎn', 'jué'], '觉醒': ['jué', 'xǐng'],
    '着急': ['zháo', 'jí'], '着火': ['zháo', 'huǒ'], '睡着': ['shuì', 'zháo'], '看着': ['kàn', 'zhe'], '笑着': ['xiào', 'zhe'],
    '穿着': ['chuān', 'zhuó'], '沉着': ['chén', 'zhuó'],
    '因为': ['yīn', 'wèi'], '为什么': ['wèi', 'shén', 'me'], '为了': ['wèi', 'le'], '成为': ['chéng', 'wéi'], '作为': ['zuò', 'wéi'],
    '只有': ['zhǐ', 'yǒu'], '只要': ['zhǐ', 'yào'], '只是': ['zhǐ', 'shì'], '一只': ['yī', 'zhī'], '船只': ['chuán', 'zhī'],
    '土地': ['tǔ', 'dì'], '大地': ['dà', 'dì'], '草地': ['cǎo', 'dì'], '慢慢地': ['màn', 'màn', 'de'], '悄悄地': ['qiāo', 'qiāo', 'de'],
    '头发': ['tóu', 'fà'], '理发': ['lǐ', 'fà'], '发现': ['fā', 'xiàn'], '出发': ['chū', 'fā'], '发生': ['fā', 'shēng'],
    '重量': ['zhòng', 'liàng'], '重要': ['zhòng', 'yào'], '沉重': ['chén', 'zhòng'], '重新': ['chóng', 'xīn'], '重复': ['chóng', 'fù'],
    '数学': ['shù', 'xué'], '数字': ['shù', 'zì'], '数数': ['shǔ', 'shù'], '倒数': ['dào', 'shǔ'],
    '还有': ['hái', 'yǒu'], '还是': ['hái', 'shì'], '归还': ['guī', 'huán'], '还书': ['huán', 'shū'],
    '没有': ['méi', 'yǒu'], '淹没': ['yān', 'mò'], '沉没': ['chén', 'mò'], '没落': ['mò', 'luò'],
    '都是': ['dōu', 'shì'], '首都': ['shǒu', 'dū'], '都市': ['dū', 'shì'],
    '好奇': ['hào', 'qí'], '爱好': ['ài', 'hào'], '好学': ['hào', 'xué'], '好看': ['hǎo', 'kàn'], '好人': ['hǎo', 'rén'],
    '和平': ['hé', 'píng'], '柔和': ['róu', 'hé'], '暖和': ['nuǎn', 'huo'], '和面': ['huó', 'miàn'],
    '种子': ['zhǒng', 'zi'], '种类': ['zhǒng', 'lèi'], '种树': ['zhòng', 'shù'], '种地': ['zhòng', 'dì'],
    '干净': ['gān', 'jìng'], '饼干': ['bǐng', 'gān'], '干活': ['gàn', 'huó'], '树干': ['shù', 'gàn'],
    '教室': ['jiào', 'shì'], '教育': ['jiào', 'yù'], '教书': ['jiāo', 'shū'],
    '时间': ['shí', 'jiān'], '房间': ['fáng', 'jiān'], '中间': ['zhōng', 'jiān'], '间隔': ['jiàn', 'gé'],
    '天空': ['tiān', 'kōng'], '空气': ['kōng', 'qì'], '空地': ['kòng', 'dì'], '空白': ['kòng', 'bái'],
    '高兴': ['gāo', 'xìng'], '兴趣': ['xìng', 'qù'], '兴奋': ['xīng', 'fèn'], '复兴': ['fù', 'xīng'],
    '应该': ['yīng', 'gāi'], '答应': ['dā', 'yìng'], '回应': ['huí', 'yìng'],
    '漂亮': ['piào', 'liàng'], '漂流': ['piāo', 'liú'], '漂浮': ['piāo', 'fú'],
    '朝阳': ['zhāo', 'yáng'], '朝霞': ['zhāo', 'xiá'], '朝向': ['cháo', 'xiàng'], '朝代': ['cháo', 'dài'],
    '歌曲': ['gē', 'qǔ'], '乐曲': ['yuè', 'qǔ'], '弯曲': ['wān', 'qū'],
    '调皮': ['tiáo', 'pí'], '空调': ['kōng', 'tiáo'], '声调': ['shēng', 'diào'], '调查': ['diào', 'chá'],
    '下降': ['xià', 'jiàng'], '降落': ['jiàng', 'luò'], '投降': ['tóu', 'xiáng'],
    '捉迷藏': ['zhuō', 'mí', 'cáng'], '躲藏': ['duǒ', 'cáng'], '宝藏': ['bǎo', 'zàng'],
    '露珠': ['lù', 'zhū'], '露水': ['lù', 'shuǐ'], '露面': ['lòu', 'miàn'],
    '宁静': ['níng', 'jìng'], '安宁': ['ān', 'níng'], '宁愿': ['nìng', 'yuàn'],
    '联系': ['lián', 'xì'], '关系': ['guān', 'xì'], '系鞋带': ['jì', 'xié', 'dài'],
    '模仿': ['mó', 'fǎng'], '模糊': ['mó', 'hu'], '模样': ['mú', 'yàng'],
    '鲜血': ['xiān', 'xuè'], '血液': ['xuè', 'yè'], '流血': ['liú', 'xiě'],
    '折纸': ['zhé', 'zhǐ'], '折磨': ['zhé', 'mó'], '折腾': ['zhē', 'teng'],
    '转身': ['zhuǎn', 'shēn'], '转弯': ['zhuǎn', 'wān'], '转动': ['zhuàn', 'dòng'], '旋转': ['xuán', 'zhuǎn'],
    '传说': ['chuán', 'shuō'], '传递': ['chuán', 'dì'], '自传': ['zì', 'zhuàn'],
    '似乎': ['sì', 'hū'], '相似': ['xiāng', 'sì'], '似的': ['shì', 'de'],
    '摔倒': ['shuāi', 'dǎo'], '倒下': ['dǎo', 'xià'], '倒水': ['dào', 'shuǐ'], '倒影': ['dào', 'yǐng'],
    '放假': ['fàng', 'jià'], '假期': ['jià', 'qī'], '真假': ['zhēn', 'jiǎ'], '假山': ['jiǎ', 'shān'],
    '划船': ['huá', 'chuán'], '计划': ['jì', 'huà'],
    '到处': ['dào', 'chù'], '住处': ['zhù', 'chù'], '处理': ['chǔ', 'lǐ'], '相处': ['xiāng', 'chǔ'],
    '参加': ['cān', 'jiā'], '参观': ['cān', 'guān'], '人参': ['rén', 'shēn'],
    '弹琴': ['tán', 'qín'], '弹跳': ['tán', 'tiào'], '子弹': ['zǐ', 'dàn'],
    '当作': ['dàng', 'zuò'], '上当': ['shàng', 'dàng'], '当时': ['dāng', 'shí'], '当然': ['dāng', 'rán'],
    '摇晃': ['yáo', 'huàng'], '晃动': ['huàng', 'dòng'], '晃眼': ['huǎng', 'yǎn'],
    '试卷': ['shì', 'juàn'], '画卷': ['huà', 'juàn'], '卷起': ['juǎn', 'qǐ'],
    '圆圈': ['yuán', 'quān'], '花圈': ['huā', 'quān'], '羊圈': ['yáng', 'juàn'],
    '力量': ['lì', 'liàng'], '测量': ['cè', 'liáng'], '商量': ['shāng', 'liáng'],
    '困难': ['kùn', 'nán'], '难过': ['nán', 'guò'], '灾难': ['zāi', 'nàn'],
    '强大': ['qiáng', 'dà'], '坚强': ['jiān', 'qiáng'], '勉强': ['miǎn', 'qiǎng'], '倔强': ['jué', 'jiàng'],
    '散步': ['sàn', 'bù'], '分散': ['fēn', 'sàn'], '松散': ['sōng', 'sǎn'],
    '盛开': ['shèng', 'kāi'], '茂盛': ['mào', 'shèng'], '盛饭': ['chéng', 'fàn'],
    '挑选': ['tiāo', 'xuǎn'], '挑水': ['tiāo', 'shuǐ'], '挑战': ['tiǎo', 'zhàn'],
    '中国': ['zhōng', 'guó'], '中间': ['zhōng', 'jiān'], '中奖': ['zhòng', 'jiǎng'], '打中': ['dǎ', 'zhòng'],
    '爪子': ['zhuǎ', 'zi'], '鸡爪': ['jī', 'zhuǎ'], '张牙舞爪': ['zhāng', 'yá', 'wǔ', 'zhǎo'],
    '看见': ['kàn', 'jiàn'], '看书': ['kàn', 'shū'], '看守': ['kān', 'shǒu'], '看门': ['kān', 'mén'],
    '了解': ['liǎo', 'jiě'], '了不起': ['liǎo', 'bu', 'qǐ'],
    '安静': ['ān', 'jìng'], '安全': ['ān', 'quán'], '孩子': ['hái', 'zi'], '桌子': ['zhuō', 'zi'], '椅子': ['yǐ', 'zi'],
    '鸭子': ['yā', 'zi'], '本子': ['běn', 'zi'], '村子': ['cūn', 'zi'], '鹅卵石': ['é', 'luǎn', 'shí'],
    '葡萄': ['pú', 'tao'], '明白': ['míng', 'bai'], '知道': ['zhī', 'dao'],
  };

  function stripTone(py) {
    let base = '';
    let tone = 5;
    const s = String(py || '').trim().toLowerCase();
    for (const ch of s) {
      if (CHAR_TO_BASE[ch]) {
        base += CHAR_TO_BASE[ch][0];
        tone = CHAR_TO_BASE[ch][1];
      } else if (ch === 'v') {
        base += 'ü';
      } else {
        base += ch;
      }
    }
    return { base, tone };
  }

  /**
   * 规范标调：有 a 不放过，无 a 找 o e，i u 并列标在后，单个韵母不用说
   * 并自动处理 j/q/x 遇 ü 去两点
   */
  function applyTone(rawBase, tone) {
    let base = String(rawBase || '').toLowerCase();
    if (/^(j|q|x)ü/.test(base)) {
      base = base[0] + 'u' + base.slice(2);
    }
    if (!tone || tone === 5) return base;

    let targetIdx = -1;
    if (base.includes('a')) {
      targetIdx = base.indexOf('a');
    } else if (base.includes('o')) {
      targetIdx = base.indexOf('o');
    } else if (base.includes('e')) {
      targetIdx = base.indexOf('e');
    } else if (base.includes('iu')) {
      targetIdx = base.indexOf('iu') + 1; // 标在 u 上
    } else if (base.includes('ui')) {
      targetIdx = base.indexOf('ui') + 1; // 标在 i 上
    } else {
      for (let i = 0; i < base.length; i++) {
        if (TONE_MARKS[base[i]]) {
          targetIdx = i;
          break;
        }
      }
    }
    if (targetIdx === -1) return base;
    const ch = base[targetIdx];
    const marked = (TONE_MARKS[ch] && TONE_MARKS[ch][tone]) || ch;
    return base.slice(0, targetIdx) + marked + base.slice(targetIdx + 1);
  }

  /**
   * 将一个带调拼音拆解成规范小学结构：
   * - type: 'whole' | 'zero' | 'two' | 'three'
   * - slots: [{ role, expected, label }]
   * - tone: 1..5
   * - jqxRule: boolean (是否触发 j/q/x 见 ü 摘帽)
   */
  function analyzePinyin(py) {
    const { base, tone } = stripTone(py);
    if (WHOLE_SET.has(base)) {
      return {
        raw: applyTone(base, tone),
        base,
        tone,
        type: 'whole',
        typeLabel: '整体认读音节',
        ruleNote: '整体认读不能拆开拼，整块直接记读音！',
        jqxRule: false,
        slots: [{ role: 'whole', label: '整体认读', expected: base }],
      };
    }

    let init = '';
    let rest = base;
    for (const cand of INITIALS) {
      if (base.startsWith(cand)) {
        init = cand;
        rest = base.slice(cand.length);
        break;
      }
    }

    if (!init) {
      return {
        raw: applyTone(base, tone),
        base,
        tone,
        type: 'zero',
        typeLabel: '零声母音节',
        ruleNote: '这个音节没有声母，直接用韵母加声调。',
        jqxRule: false,
        slots: [{ role: 'final', label: '韵母', expected: rest || base }],
      };
    }

    // j/q/x 遇 ü 规则
    if ((init === 'j' || init === 'q' || init === 'x') && rest.startsWith('u')) {
      if (rest === 'u') {
        return {
          raw: applyTone(base, tone),
          base,
          tone,
          type: 'two',
          typeLabel: '两拼音节 · 摘帽规则',
          ruleNote: '小淘气 ü 见到 j、q、x，要摘掉两点写成 u。',
          jqxRule: true,
          slots: [
            { role: 'initial', label: '声母', expected: init },
            { role: 'final', label: '韵母', expected: 'ü' },
          ],
        };
      }
      if (rest === 'ue' || rest === 'un') {
        const trueFinal = rest === 'ue' ? 'üe' : 'ün';
        return {
          raw: applyTone(base, tone),
          base,
          tone,
          type: 'two',
          typeLabel: '两拼音节 · 摘帽规则',
          ruleNote: '小淘气 ü 见到 j、q、x，要摘掉两点写成 u。',
          jqxRule: true,
          slots: [
            { role: 'initial', label: '声母', expected: init },
            { role: 'final', label: '韵母', expected: trueFinal },
          ],
        };
      }
      if (rest === 'uan') {
        return {
          raw: applyTone(base, tone),
          base,
          tone,
          type: 'three',
          typeLabel: '三拼音节 · 摘帽规则',
          ruleNote: '三拼音节（声母+介母 ü+韵母 an），j/q/x 后面 ü 摘帽写成 u。',
          jqxRule: true,
          slots: [
            { role: 'initial', label: '声母', expected: init },
            { role: 'medial', label: '介母', expected: 'ü' },
            { role: 'final', label: '韵母', expected: 'an' },
          ],
        };
      }
    }

    if (FINAL_SET.has(rest)) {
      return {
        raw: applyTone(base, tone),
        base,
        tone,
        type: 'two',
        typeLabel: '两拼音节',
        ruleNote: '声母轻短，韵母响亮，两音快速连读。',
        jqxRule: false,
        slots: [
          { role: 'initial', label: '声母', expected: init },
          { role: 'final', label: '韵母', expected: rest },
        ],
      };
    }

    if (rest.length >= 2 && MEDIALS.includes(rest[0]) && FINAL_SET.has(rest.slice(1))) {
      return {
        raw: applyTone(base, tone),
        base,
        tone,
        type: 'three',
        typeLabel: '三拼音节',
        ruleNote: '声轻、介快、韵母响，三音连读很顺当。',
        jqxRule: false,
        slots: [
          { role: 'initial', label: '声母', expected: init },
          { role: 'medial', label: '介母', expected: rest[0] },
          { role: 'final', label: '韵母', expected: rest.slice(1) },
        ],
      };
    }

    return {
      raw: applyTone(base, tone),
      base,
      tone,
      type: 'two',
      typeLabel: '拼音拼读',
      ruleNote: '',
      jqxRule: false,
      slots: [
        { role: 'initial', label: '声母', expected: init },
        { role: 'final', label: '韵母', expected: rest || 'e' },
      ],
    };
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickFromGroups(expected, groups, fallbackPool, totalCount) {
    const pool = new Set();
    groups.forEach((g) => {
      if (g.includes(expected)) {
        g.forEach((item) => {
          if (item !== expected) pool.add(item);
        });
      }
    });
    const candidates = shuffle(Array.from(pool));
    const extras = shuffle(fallbackPool.filter((x) => x !== expected && !pool.has(x)));
    const distractors = candidates.concat(extras).slice(0, totalCount - 1);
    return shuffle([expected, ...distractors]);
  }

  /**
   * 为拼拼音结构模式生成严格符合声母/介母/韵母/整体认读规律的候选积木
   */
  function buildAssemblyChoices(analysis) {
    const groups = [];
    if (analysis.type === 'whole') {
      const target = analysis.slots[0].expected;
      groups.push({
        role: 'whole',
        title: '整体认读音节积木（整块选，不拆开）',
        tiles: pickFromGroups(target, WHOLE_GROUPS, WHOLE_SYLLABLES, 6),
      });
      return groups;
    }

    analysis.slots.forEach((slot) => {
      if (slot.role === 'initial') {
        groups.push({
          role: 'initial',
          title: '声母积木',
          tiles: pickFromGroups(slot.expected, INITIAL_GROUPS, INITIALS, 6),
        });
      } else if (slot.role === 'medial') {
        groups.push({
          role: 'medial',
          title: '介母积木（三拼中间音）',
          tiles: ['i', 'u', 'ü'],
        });
      } else if (slot.role === 'final') {
        groups.push({
          role: 'final',
          title: '韵母积木',
          tiles: pickFromGroups(slot.expected, FINAL_GROUPS, FINALS, 6),
        });
      }
    });
    return groups;
  }

  /**
   * 把用户放进槽里的积木和声调实时拼合成规范书写拼音
   */
  function assembleWrittenPinyin(slotValues, tone) {
    if (!slotValues.length || slotValues.some((v) => !v)) return '';
    let joined = slotValues.join('');
    // 处理 j/q/x + ü 摘帽
    if (/^(j|q|x)ü/.test(joined)) {
      joined = joined[0] + 'u' + joined.slice(2);
    }
    return applyTone(joined, tone);
  }

  /**
   * 为四选一模式生成 4 个真实、有区分度的规范拼音选项
   */
  function buildQuizOptions(targetPy, allReadingsPool) {
    const analysis = analyzePinyin(targetPy);
    const correct = analysis.raw;
    const validSet = new Set(allReadingsPool);
    const distractors = [];

    function tryAdd(cand) {
      if (!cand || cand === correct || distractors.includes(cand)) return;
      if (validSet.has(cand)) distractors.push(cand);
    }

    // 1. 同音不同调（最常见错因）
    const otherTones = shuffle([1, 2, 3, 4].filter((t) => t !== analysis.tone));
    for (const t of otherTones) {
      tryAdd(applyTone(analysis.base, t));
      if (distractors.length >= 1) break;
    }

    // 2. 同声母换易混韵母（如前后鼻音、复韵母）
    if (analysis.type === 'two' || analysis.type === 'three') {
      const fSlot = analysis.slots.find((s) => s.role === 'final');
      const iSlot = analysis.slots.find((s) => s.role === 'initial');
      const mSlot = analysis.slots.find((s) => s.role === 'medial');
      if (fSlot && iSlot) {
        const fCands = pickFromGroups(fSlot.expected, FINAL_GROUPS, FINALS, 6);
        for (const fc of fCands) {
          if (fc === fSlot.expected) continue;
          const base = iSlot.expected + (mSlot ? mSlot.expected : '') + fc;
          tryAdd(applyTone(base, analysis.tone));
          if (distractors.length >= 2) break;
        }
      }
      // 3. 换易混声母（如平翘舌、鼻边音）
      if (iSlot && fSlot) {
        const iCands = pickFromGroups(iSlot.expected, INITIAL_GROUPS, INITIALS, 6);
        for (const ic of iCands) {
          if (ic === iSlot.expected) continue;
          const base = ic + (mSlot ? mSlot.expected : '') + fSlot.expected;
          tryAdd(applyTone(base, analysis.tone));
          if (distractors.length >= 3) break;
        }
      }
    } else if (analysis.type === 'whole') {
      const wCands = pickFromGroups(analysis.base, WHOLE_GROUPS, WHOLE_SYLLABLES, 6);
      for (const wc of wCands) {
        if (wc === analysis.base) continue;
        tryAdd(applyTone(wc, analysis.tone));
        if (distractors.length >= 3) break;
      }
    }

    // 兜底：从真实字典读音池里补满 3 个干扰项
    if (distractors.length < 3) {
      const fallback = shuffle(allReadingsPool);
      for (const p of fallback) {
        if (p !== correct && !distractors.includes(p)) {
          distractors.push(p);
          if (distractors.length >= 3) break;
        }
      }
    }

    return shuffle([correct, ...distractors.slice(0, 3)]);
  }

  /**
   * 解析一段词/句中每个汉字的上下文读音（优先匹配多音词库）
   */
  function resolveContextPinyins(token, dictMap) {
    const chars = Array.from(token);
    const result = new Array(chars.length).fill(null);

    // 贪心匹配 3 字词、2 字词
    for (let len = 3; len >= 2; len--) {
      for (let i = 0; i <= chars.length - len; i++) {
        const sub = chars.slice(i, i + len).join('');
        if (POLYPHONE_WORDS[sub]) {
          const pys = POLYPHONE_WORDS[sub];
          for (let k = 0; k < len; k++) {
            if (!result[i + k]) result[i + k] = pys[k];
          }
        }
      }
    }

    // 其余按字典主读音
    for (let i = 0; i < chars.length; i++) {
      const entry = dictMap[chars[i]];
      if (!entry) continue;
      const all = Array.isArray(entry[0]) ? entry[0] : [entry[0]];
      if (!result[i]) {
        result[i] = all[0];
      }
    }
    return result;
  }

  global.PinyinEngine = {
    stripTone,
    applyTone,
    analyzePinyin,
    buildAssemblyChoices,
    assembleWrittenPinyin,
    buildQuizOptions,
    resolveContextPinyins,
    TONE_LIST: [
      { tone: 1, mark: 'ˉ', label: '一声', svg: '<svg width="28" height="18" viewBox="0 0 28 18"><line x1="4" y1="6" x2="24" y2="6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>' },
      { tone: 2, mark: 'ˊ', label: '二声', svg: '<svg width="28" height="18" viewBox="0 0 28 18"><line x1="6" y1="14" x2="22" y2="4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>' },
      { tone: 3, mark: 'ˇ', label: '三声', svg: '<svg width="28" height="18" viewBox="0 0 28 18"><polyline points="4,5 14,14 24,5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
      { tone: 4, mark: 'ˋ', label: '四声', svg: '<svg width="28" height="18" viewBox="0 0 28 18"><line x1="6" y1="4" x2="22" y2="14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>' },
      { tone: 5, mark: '·', label: '轻声', svg: '<svg width="28" height="18" viewBox="0 0 28 18"><circle cx="14" cy="9" r="3" fill="currentColor"/></svg>' },
    ],
  };
})(window);

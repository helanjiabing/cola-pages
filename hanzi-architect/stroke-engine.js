/**
 * 汉字矢量笔画与结构蓝图引擎
 * - 坐标系：Make Me a Hanzi 原始坐标 x∈[0,1024], y∈[-124,900]（Y轴向上）
 *   转换到标准 SVG viewBox="0 0 1024 1024"（Y轴向下）：svgY = 900 - rawY
 * - 支持任意部件子集裁剪成独立 SVG 建材卡片（零缺字/零豆腐块）
 * - 支持按真实包围盒比例绘制田字格房间
 * - 支持逐笔笔顺动画（基于 median mask）与防镜像/防倒插笔儿童友好手写判定
 */
(function (global) {
  'use strict';

  const COMPONENT_COLORS = [
    '#2E6B5E', // 松青
    '#C6693D', // 陶砖
    '#325D88', // 蓝图蓝
    '#9C7A2D', // 赭金
    '#7C5382', // 绛紫
  ];

  const STRUCT_LABELS = {
    lr: '左右结构',
    tb: '上下结构',
    lcr: '左中右结构',
    tmb: '上中下结构',
    full: '全包围结构',
    s_top: '上三包围',
    s_bot: '下三包围',
    s_left: '左三包围',
    s_ul: '左上包围',
    s_ur: '右上包围',
    s_ll: '左下包围',
    ol: '穿插结构',
    single: '独体字',
  };

  function toSvgPoint(pt) {
    return [pt[0], 900 - pt[1]];
  }

  function convertMedian(median) {
    return median.map(toSvgPoint);
  }

  /**
   * 从 SVG path 和 median 计算一组笔画在 0..1024 SVG 空间的真实包围盒
   */
  function computeBBox(strokes, medians, indices) {
    let minX = 1024, minY = 1024, maxX = 0, maxY = 0;
    let found = false;

    const numRe = /-?\d+(?:\.\d+)?/g;
    indices.forEach((idx) => {
      const sp = strokes[idx];
      if (sp) {
        const nums = sp.match(numRe);
        if (nums) {
          for (let i = 0; i + 1 < nums.length; i += 2) {
            const x = parseFloat(nums[i]);
            const y = 900 - parseFloat(nums[i + 1]);
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            found = true;
          }
        }
      }
      const med = medians && medians[idx];
      if (med) {
        med.forEach((pt) => {
          const x = pt[0];
          const y = 900 - pt[1];
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        });
      }
    });

    if (!found) {
      return { minX: 120, minY: 120, maxX: 904, maxY: 904, width: 784, height: 784, cx: 512, cy: 512, area: 784 * 784 };
    }

    minX = Math.max(0, minX);
    minY = Math.max(0, minY);
    maxX = Math.min(1024, maxX);
    maxY = Math.min(1024, maxY);
    const width = Math.max(1, maxX - minX);
    const height = Math.max(1, maxY - minY);
    return {
      minX, minY, maxX, maxY,
      width, height,
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      area: width * height,
    };
  }

  /**
   * 为房间点击/放置生成适合触摸的矩形框（保留真实比例，仅给极细笔画最小点击余量）
   */
  function getTouchableRoomRect(bbox) {
    const pad = 26;
    const minSize = 156;
    let x = bbox.minX - pad;
    let y = bbox.minY - pad;
    let w = bbox.width + pad * 2;
    let h = bbox.height + pad * 2;

    if (w < minSize) {
      const diff = minSize - w;
      x -= diff / 2;
      w = minSize;
    }
    if (h < minSize) {
      const diff = minSize - h;
      y -= diff / 2;
      h = minSize;
    }
    x = Math.max(16, Math.min(1008 - w, x));
    y = Math.max(16, Math.min(1008 - h, y));
    return { x, y, w, h, area: w * h };
  }

  /**
   * 构造独立建材卡片 SVG：只画该部件的真实矢量笔画，自动居中裁剪放大
   */
  function renderComponentTileSVG(strokes, medians, indices, color) {
    const bbox = computeBBox(strokes, medians, indices);
    const span = Math.max(bbox.width, bbox.height, 260);
    const pad = span * 0.16;
    const boxSize = span + pad * 2;
    const vx = bbox.cx - boxSize / 2;
    const vy = bbox.cy - boxSize / 2;

    const paths = indices
      .map((i) => `<path d="${strokes[i]}" fill="${color}" />`)
      .join('');

    return `<svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${boxSize.toFixed(1)} ${boxSize.toFixed(1)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g transform="translate(0,900) scale(1,-1)">${paths}</g>
    </svg>`;
  }

  /**
   * 田字格底线 SVG 片段
   */
  function tianzigeGridMarkup() {
    return `
      <g class="tzg-grid" stroke="#e4d8c0" stroke-width="4" fill="none">
        <line x1="512" y1="0" x2="512" y2="1024" stroke-dasharray="18 14" />
        <line x1="0" y1="512" x2="1024" y2="512" stroke-dasharray="18 14" />
        <line x1="0" y1="0" x2="1024" y2="1024" stroke="#f0e7d5" stroke-width="3" stroke-dasharray="12 18" />
        <line x1="1024" y1="0" x2="0" y2="1024" stroke="#f0e7d5" stroke-width="3" stroke-dasharray="12 18" />
      </g>`;
  }

  /**
   * 计算折线总长度
   */
  function polylineLength(pts) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    return len;
  }

  /**
   * 均匀重采样折线为 N 个点
   */
  function resample(pts, n) {
    if (!pts.length) return [];
    if (pts.length === 1) return Array.from({ length: n }, () => pts[0].slice());
    const total = polylineLength(pts);
    if (total < 1e-3) return Array.from({ length: n }, () => pts[0].slice());

    const step = total / (n - 1);
    const out = [pts[0].slice()];
    let acc = 0;
    let prev = pts[0];

    for (let i = 1; i < pts.length; i++) {
      let cur = pts[i];
      let d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
      while (acc + d >= step && out.length < n) {
        const t = (step - acc) / (d || 1);
        const nx = prev[0] + t * (cur[0] - prev[0]);
        const ny = prev[1] + t * (cur[1] - prev[1]);
        const np = [nx, ny];
        out.push(np);
        prev = np;
        d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
        acc = 0;
      }
      acc += d;
      prev = cur;
    }
    while (out.length < n) out.push(pts[pts.length - 1].slice());
    return out;
  }

  /**
   * 儿童友好型逐笔判定（防镜像、防倒插笔、同时不过度苛刻）
   * userPts & rawMedian 均为原始点集；rawMedian 将转成 SVG 0..1024 空间
   */
  function evaluateStroke(userPts, rawMedian) {
    const expected = convertMedian(rawMedian);
    const expLen = polylineLength(expected);
    const userLen = polylineLength(userPts);

    if (userPts.length < 2 || userLen < 18) {
      return { ok: false, code: 'short', msg: '这笔太短啦，顺着方向拉长一点。' };
    }

    const uStart = userPts[0];
    const uEnd = userPts[userPts.length - 1];
    const eStart = expected[0];
    const eEnd = expected[expected.length - 1];

    const startDist = Math.hypot(uStart[0] - eStart[0], uStart[1] - eStart[1]);
    const endDist = Math.hypot(uEnd[0] - eEnd[0], uEnd[1] - eEnd[1]);
    const revStartDist = Math.hypot(uStart[0] - eEnd[0], uStart[1] - eEnd[1]);
    const revEndDist = Math.hypot(uEnd[0] - eStart[0], uEnd[1] - eStart[1]);

    // 针对小点（如三点水的点、宝盖头的点）放宽角度校验，重点看位置
    const isShortDot = expLen < 165;

    if (!isShortDot) {
      // 反向/倒插笔检测：起点离终点更近、终点离起点更近，或整体向量反方向
      const evx = eEnd[0] - eStart[0];
      const evy = eEnd[1] - eStart[1];
      const uvx = uEnd[0] - uStart[0];
      const uvy = uEnd[1] - uStart[1];
      const evLen = Math.hypot(evx, evy);
      const uvLen = Math.hypot(uvx, uvy);

      // 对于非回环折笔，检查起止方向
      if (evLen > 90 && uvLen > 40) {
        const cos = (evx * uvx + evy * uvy) / (evLen * uvLen);
        if (cos < -0.25 || (revStartDist < startDist - 80 && revEndDist < endDist - 80)) {
          return { ok: false, code: 'reverse', msg: '写反方向啦！从亮起的圆点处起笔，顺着箭头走。' };
        }
      }
    }

    // 起点与终点容差（面向 9 岁手写友好，但防止乱写其他部位）
    const startTol = isShortDot ? 215 : 235;
    const endTol = isShortDot ? 230 : 255;

    if (startDist > startTol) {
      return { ok: false, code: 'start', msg: '起笔位置偏了一点，先看清这一笔从哪儿下笔。' };
    }
    if (endDist > endTol) {
      return { ok: false, code: 'end', msg: '收笔位置还没到位，再看看这一笔停在哪里。' };
    }

    // 长度比例与整体贴合度（防止把横折画成直斜线）
    const ratio = userLen / Math.max(expLen, 45);
    if (ratio < 0.35 || ratio > 2.45) {
      return {
        ok: false,
        code: 'length',
        msg: ratio < 0.35 ? '这一笔还没写完，再拉完整一点。' : '这一笔拉得太长了，收住一点。',
      };
    }

    const rUser = resample(userPts, 10);
    const rExp = resample(expected, 10);
    let sumDist = 0;
    let maxPtDist = 0;
    for (let i = 0; i < 10; i++) {
      const d = Math.hypot(rUser[i][0] - rExp[i][0], rUser[i][1] - rExp[i][1]);
      sumDist += d;
      if (d > maxPtDist) maxPtDist = d;
    }
    const avgDist = sumDist / 10;

    if (avgDist > 175 || maxPtDist > 310) {
      return { ok: false, code: 'shape', msg: '拐弯或路线有点偏，注意这一笔的形状再写一次。' };
    }

    return { ok: true, code: 'ok', msg: '' };
  }

  /**
   * 在一个 SVG 容器中播放完整或单笔顺动画
   */
  function playStrokeAnimation(svgEl, strokes, medians, strokeColors, options) {
    const opts = options || {};
    const onlyIndex = typeof opts.onlyIndex === 'number' ? opts.onlyIndex : null;
    const onDone = opts.onDone || function () {};
    let cancelled = false;
    const timers = [];

    const animLayer = svgEl.querySelector('.anim-layer');
    if (!animLayer) return { cancel: function () {} };
    animLayer.innerHTML = '';

    const indices = onlyIndex !== null ? [onlyIndex] : strokes.map((_, i) => i);
    const ns = 'http://www.w3.org/2000/svg';

    function animateOne(pos) {
      if (cancelled) return;
      if (pos >= indices.length) {
        onDone();
        return;
      }
      const idx = indices[pos];
      const med = convertMedian(medians[idx]);
      const len = Math.max(polylineLength(med), 60);
      const maskId = 'smask_' + idx + '_' + Math.floor(Math.random() * 1e6);
      const color = strokeColors[idx] || '#2E6B5E';

      const defs = document.createElementNS(ns, 'defs');
      const mask = document.createElementNS(ns, 'mask');
      mask.setAttribute('id', maskId);

      const poly = document.createElementNS(ns, 'polyline');
      poly.setAttribute('points', med.map((p) => p[0] + ',' + p[1]).join(' '));
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', '#ffffff');
      poly.setAttribute('stroke-width', '210');
      poly.setAttribute('stroke-linecap', 'round');
      poly.setAttribute('stroke-linejoin', 'round');
      poly.setAttribute('stroke-dasharray', String(len + 40));
      poly.setAttribute('stroke-dashoffset', String(len + 40));

      mask.appendChild(poly);
      defs.appendChild(mask);

      const g = document.createElementNS(ns, 'g');
      g.setAttribute('transform', 'translate(0,900) scale(1,-1)');
      g.setAttribute('mask', 'url(#' + maskId + ')');

      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', strokes[idx]);
      path.setAttribute('fill', color);
      g.appendChild(path);

      animLayer.appendChild(defs);
      animLayer.appendChild(g);

      const duration = Math.min(680, Math.max(260, len * 0.58));
      const startTime = performance.now();

      function tick(now) {
        if (cancelled) return;
        const p = Math.min(1, (now - startTime) / duration);
        // easeOutCubic
        const eased = 1 - Math.pow(1 - p, 3);
        poly.setAttribute('stroke-dashoffset', String((len + 40) * (1 - eased)));
        if (p < 1) {
          requestAnimationFrame(tick);
        } else {
          const t = setTimeout(() => animateOne(pos + 1), onlyIndex !== null ? 80 : 120);
          timers.push(t);
        }
      }
      requestAnimationFrame(tick);
    }

    animateOne(0);
    return {
      cancel: function () {
        cancelled = true;
        timers.forEach(clearTimeout);
      },
    };
  }

  /**
   * 渲染单笔起笔点 + 走笔方向提示（用于引导或写错2次后温和提示）
   */
  function renderHintGuideMarkup(rawMedian, color) {
    const pts = convertMedian(rawMedian);
    if (!pts.length) return '';
    const start = pts[0];
    const end = pts[pts.length - 1];
    const polyPoints = pts.map((p) => `${p[0]},${p[1]}`).join(' ');
    // 末端箭头角度
    const prev = pts.length >= 2 ? pts[pts.length - 2] : start;
    const ang = Math.atan2(end[1] - prev[1], end[0] - prev[0]);
    const aLen = 34;
    const ax1 = end[0] - aLen * Math.cos(ang - 0.55);
    const ay1 = end[1] - aLen * Math.sin(ang - 0.55);
    const ax2 = end[0] - aLen * Math.cos(ang + 0.55);
    const ay2 = end[1] - aLen * Math.sin(ang + 0.55);

    return `
      <g class="hint-guide" pointer-events="none">
        <polyline points="${polyPoints}" fill="none" stroke="${color}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="24 20" opacity="0.72" />
        <polyline points="${ax1.toFixed(1)},${ay1.toFixed(1)} ${end[0]},${end[1]} ${ax2.toFixed(1)},${ay2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" />
        <circle cx="${start[0]}" cy="${start[1]}" r="34" fill="${color}" opacity="0.22" />
        <circle cx="${start[0]}" cy="${start[1]}" r="18" fill="${color}" stroke="#fff" stroke-width="5" />
      </g>`;
  }

  global.StrokeEngine = {
    COMPONENT_COLORS,
    STRUCT_LABELS,
    toSvgPoint,
    convertMedian,
    computeBBox,
    getTouchableRoomRect,
    renderComponentTileSVG,
    tianzigeGridMarkup,
    evaluateStroke,
    playStrokeAnimation,
    renderHintGuideMarkup,
  };
})(window);

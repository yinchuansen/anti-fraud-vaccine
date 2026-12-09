/* ==========================================================================
 * common.js —— 全站公共脚本（每个页面都引入）
 * 功能：
 *   1. 导航栏滚动时背景平滑变化（加 / 移除 .scrolled 类）
 *   2. 移动端汉堡菜单展开 / 收起
 *   3. 滚动显现动画（IntersectionObserver，轻量）
 *   4. 页脚年份自动更新
 * ========================================================================== */

(function () {
  'use strict';

  /* ---------- 1. 导航栏滚动变色 ---------- */
  const header = document.querySelector('.site-header');
  function onScroll() {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 12);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll(); // 页面加载时先执行一次，处理刷新时已在页面中部的情况

  /* ---------- 2. 移动端汉堡菜单 ---------- */
  const toggle = document.querySelector('.nav-toggle');
  const navLinks = document.querySelector('.nav-links');
  if (toggle && navLinks) {
    toggle.addEventListener('click', function () {
      const open = navLinks.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.textContent = open ? '✕' : '☰';
    });
    // 点击任意菜单项后自动收起
    navLinks.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        navLinks.classList.remove('open');
        toggle.textContent = '☰';
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- 3. 滚动显现动画（给 .reveal 元素加 .visible） ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target); // 只触发一次，减少开销
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    // 老浏览器兜底：直接全部显示
    revealEls.forEach(function (el) { el.classList.add('visible'); });
  }

  /* ---------- 4. 页脚年份 ---------- */
  document.querySelectorAll('.footer-year').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();

/* ==========================================================================
 * 抗体机制（疫苗模型）—— 全站共用，暴露 window.Immunity
 * --------------------------------------------------------------------------
 * 档案只存在本机浏览器 localStorage，不上传任何信息。
 * 规则：
 *   1. 首次演练某类：该类抗体 = 本次答对率；
 *   2. 再次演练（加强针）：新抗体 = 当前抗体 × 0.4 + 本次答对率 × 0.6；
 *   3. 抗体随时间衰减：每满 7 天 -5 分，最多减 50 分（遗忘曲线简化模型）；
 *   4. 针对性补种只更新参与的类别，其余类别抗体保留。
 * ========================================================================== */
(function () {
  'use strict';

  const CFG = {
    decayEveryDays: 7,
    decayPoints: 5,
    decayCap: 50,
    oldWeight: 0.4,
    sessionWeight: 0.6
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function daysSince(iso, now) {
    const t = Date.parse(iso);
    if (!isFinite(t)) return 0;
    return Math.max(0, Math.floor(((now || new Date()).getTime() - t) / 86400000));
  }

  function empty() {
    return { version: 2, updatedAt: null, sessions: 0, categories: {} };
  }

  function load() {
    try {
      const raw = localStorage.getItem(IMMUNITY_STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.categories && typeof d.categories === 'object') {
          d.sessions = d.sessions || 0;
          return d;
        }
      }
    } catch (e) { /* 数据损坏或隐私模式：按空档案处理 */ }
    return empty();
  }

  function save(d) {
    try { localStorage.setItem(IMMUNITY_STORAGE_KEY, JSON.stringify(d)); } catch (e) {}
  }

  /* 当前抗体 = 上次接种值 − 随时间衰减（报告展示用，实时计算） */
  function decayed(entry, now) {
    if (!entry) return 0;
    const days = daysSince(entry.lastAt, now);
    const drop = Math.min(Math.floor(days / CFG.decayEveryDays) * CFG.decayPoints, CFG.decayCap);
    return clamp(Math.round((entry.antibody || 0) - drop), 0, 100);
  }

  function levelOf(v) {
    if (v >= 85) return { text: '强免疫', cls: 'ab-strong', color: '#16a34a' };
    if (v >= 60) return { text: '需巩固', cls: 'ab-mid', color: '#f97316' };
    return { text: '建议补种', cls: 'ab-low', color: '#dc2626' };
  }

  function formatDate(iso) {
    if (!iso) return '尚未接种';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '尚未接种';
    return d.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  /* 依据本次演练结果更新档案：只对本次参与的类别重算抗体 */
  function applySession(result) {
    const d = load();
    const byCat = {};
    (result.answers || []).forEach(function (a) {
      if (!byCat[a.category]) byCat[a.category] = { c: 0, t: 0 };
      byCat[a.category].t++;
      if (a.correct) byCat[a.category].c++;
    });
    const now = new Date();
    const at = result.finishedAt || now.toISOString();
    Object.keys(byCat).forEach(function (catId) {
      const s = byCat[catId];
      const rate = Math.round(s.c * 100 / s.t);
      const old = d.categories[catId];
      const base = old ? decayed(old, now) : 0;
      const next = old
        ? clamp(Math.round(base * CFG.oldWeight + rate * CFG.sessionWeight), 0, 100)
        : rate;
      d.categories[catId] = {
        antibody: next,
        doses: (old && old.doses ? old.doses : 0) + 1,
        lastAt: at,
        lastRate: rate,
        lastCorrect: s.c,
        lastTotal: s.t,
        history: (old && old.history ? old.history : [])
          .concat([{ at: at, antibody: next }]).slice(-10)
      };
    });
    d.sessions = (d.sessions || 0) + 1;
    d.updatedAt = at;
    save(d);
    return d;
  }

  window.Immunity = {
    load: load, save: save, decayed: decayed, levelOf: levelOf,
    formatDate: formatDate, applySession: applySession, config: CFG
  };
})();
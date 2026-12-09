/* ==========================================================================
 * atlas.js —— 「反诈图鉴」内容页逻辑
 * --------------------------------------------------------------------------
 * 功能：以 js/questions.js 的 CATEGORIES 为数据源，渲染 6 类骗局深度卡片。
 *       每张卡含：icon+名称、骗局描述(desc)、套路流程(箭头串联)、识别口诀、
 *       官方核实渠道；点击卡片头展开/收起详情，默认收起。
 * 说明：
 *   - 套路流程与口诀写在下方 ATLAS_DETAIL（按分类 id 组织），不修改 questions.js。
 *   - 缺少口诀/流程的分类自动使用 FALLBACK 通用兜底。
 *   - 纯前端渲染，不发起任何网络请求、不采集任何个人信息。
 * ========================================================================== */

(function () {
  'use strict';

  /* ========== 1. 官方核实渠道（全站统一标注） ========== */
  const CHANNELS = [
    { id: '96110', label: '反诈专线', num: '96110' },
    { id: '12333', label: '社保热线', num: '12333' },
    { id: '110', label: '报警电话', num: '110' },
    { id: '12345', label: '政务服务', num: '12345' }
  ];

  /* ========== 2. 分类深度内容映射（按 CATEGORIES 的 id 组织） ==========
   * steps：套路流程（3-4 步，渲染时用箭头串联）
   * mnemonic：一句话识别口诀
   * primary：该类最相关的核实渠道 id（在渠道列表中重点标注） */
  const ATLAS_DETAIL = {
    family: {
      steps: ['换号联系', '冒充亲友', '制造紧急', '诱导转账'],
      mnemonic: '亲友借钱先核实，原号视频问一句。',
      primary: '96110'
    },
    police: {
      steps: ['冒充身份', '涉嫌案件', '恐吓保密', '转入“安全账户”'],
      mnemonic: '公检法没有“安全账户”，电话办案全是假。',
      primary: '110'
    },
    medical: {
      steps: ['冒充社保', '冻结 / 补贴', '钓鱼链接', '套取卡密'],
      mnemonic: '医保社保认准 12333，链接要密码都是骗。',
      primary: '12333'
    },
    invest: {
      steps: ['包装项目', '保本高息', '小额返利', '大额收割'],
      mnemonic: '保本高息必是骗，理财先查金融牌照。',
      primary: '12345'
    },
    express: {
      steps: ['冒充客服', '理赔退款', '脱离平台', '索要验证码'],
      mnemonic: '理赔只在官方 App，验证码谁都不能给。',
      primary: '96110'
    },
    health: {
      steps: ['免费引流', '专家义诊', '包治百病', '高价推销'],
      mnemonic: '包治百病是骗局，看病要去正规医院。',
      primary: '12345'
    }
  };

  /* 通用兜底：新增分类若未配置口诀/流程，自动使用这套 */
  const FALLBACK = {
    steps: ['建立联系', '制造信任', '诱导掏钱', '完成诈骗'],
    mnemonic: '不轻信、不透露、不转账，可疑情况拨 96110。',
    primary: '96110'
  };

  function detailOf(id) {
    const d = ATLAS_DETAIL[id] || {};
    return {
      steps: (d.steps && d.steps.length) ? d.steps : FALLBACK.steps,
      mnemonic: d.mnemonic || FALLBACK.mnemonic,
      primary: d.primary || FALLBACK.primary
    };
  }

  /* ========== 3. 渲染 ========== */
  const grid = document.getElementById('atlas-grid');

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function render() {
    grid.innerHTML = CATEGORIES.map(function (cat) {
      const d = detailOf(cat.id);
      /* 套路流程：步骤 chip 之间用箭头串联 */
      const stepsHtml = d.steps.map(function (s, j) {
        return '<span class="atlas-step">' + esc(s) + '</span>' +
          (j < d.steps.length - 1 ? '<span class="atlas-arrow" aria-hidden="true">→</span>' : '');
      }).join('');
      /* 官方渠道：统一列出四项，重点标注该类最相关的一项 */
      const channelsHtml = CHANNELS.map(function (c) {
        return '<span class="atlas-channel' + (c.id === d.primary ? ' primary' : '') + '">' +
          esc(c.label) + ' <strong>' + c.num + '</strong></span>';
      }).join('');

      return '<div class="card atlas-card reveal" data-id="' + cat.id + '">' +
        '<button class="atlas-card-head" aria-expanded="false" aria-controls="atlas-body-' + cat.id + '">' +
          '<span class="atlas-icon" aria-hidden="true">' + cat.icon + '</span>' +
          '<span class="atlas-head-text">' +
            '<span class="atlas-name">' + esc(cat.name) + '</span>' +
            '<span class="atlas-desc">' + esc(cat.desc) + '</span>' +
          '</span>' +
          '<span class="atlas-chevron" aria-hidden="true">▾</span>' +
        '</button>' +
        '<div class="atlas-body-wrap">' +
          '<div class="atlas-body" id="atlas-body-' + cat.id + '">' +
            '<div class="atlas-body-inner">' +
              '<div class="atlas-block">' +
                '<div class="atlas-block-label">🔄 套路流程</div>' +
                '<div class="atlas-steps">' + stepsHtml + '</div>' +
              '</div>' +
              '<div class="atlas-block">' +
                '<div class="atlas-block-label">💡 识别口诀</div>' +
                '<div class="atlas-mnemonic">' + esc(d.mnemonic) + '</div>' +
              '</div>' +
              '<div class="atlas-block">' +
                '<div class="atlas-block-label">📞 官方核实渠道</div>' +
                '<div class="atlas-channels">' + channelsHtml + '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    /* 点击卡片头展开/收起（默认收起，动画见 style.css grid-template-rows 过渡） */
    grid.querySelectorAll('.atlas-card-head').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const card = btn.closest('.atlas-card');
        const open = card.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });

    /* 复用 .reveal 过渡：动态渲染后即触发显现（common.js 的观察器先于本脚本运行） */
    requestAnimationFrame(function () {
      grid.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('visible'); });
    });
  }

  render();
})();
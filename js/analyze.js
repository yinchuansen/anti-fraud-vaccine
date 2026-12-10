/* ==========================================================================
 * analyze.js —— 「骗局解剖台」逻辑
 * --------------------------------------------------------------------------
 * 功能：选取一条模拟诈骗短信样本 → 点「开始解剖」→ 逐条高亮短信中的危险话术
 *       （<mark> 标注），并逐条在下方给出通俗解释卡片。
 * 说明：
 *   - 纯前端规则匹配（智能标注危险话术），不发起任何网络请求、不采集任何个人信息。
 *   - 样本复用 js/questions.js 的题库（materializeQuestion 填充槽位），风格全站一致。
 *   - 规则库 RULES 可自由增删：每条含 name(名称)/tone(色调)/patterns(匹配正则)/explain(通俗解释)。
 * ========================================================================== */

(function () {
  'use strict';

  /* ========== 1. 危险话术规则库（智能标注依据） ==========
   * tone：red=高危 / orange=陷阱 / yellow=话术，对应不同高亮色。
   * patterns：正则数组，命中即标注。新增规则只需在此追加一项。 */
  const RULES = [
    /* ---- red：高危（直接骗钱 / 盗取隐私） ---- */
    {
      id: 'safe-account', name: '“安全账户”', tone: 'red',
      patterns: [/安全账户/, /监管账户/, /保护账户/, /保护账号/],
      explain: '公检法机关从不设立所谓“安全账户”“监管账户”“保护账户”，更不会要你转账“自证清白”。凡提到这类账户的，都是诈骗。'
    },
    {
      id: 'code', name: '索要验证码', tone: 'red',
      patterns: [/验证码/],
      explain: '短信验证码相当于银行卡的“临时钥匙”，一旦给出，对方就能转走你的钱。验证码谁都不能给，包括所谓“客服”“警察”。'
    },
    {
      id: 'sensitive', name: '索要敏感信息', tone: 'red',
      patterns: [/银行卡号/, /取款密码/, /身份证号/, /银行卡密码/, /银行卡信息/, /密码/],
      explain: '身份证号、银行卡号、取款密码是核心隐私。任何短信链接索要这些信息的，都是钓鱼，一律不给。'
    },
    {
      id: 'transfer', name: '陌生转账', tone: 'red',
      patterns: [/转入/, /转到/, /转这个/, /转账/, /汇入/, /先转/, /卡号/, /这个账号/, /这个账户/, /这个支付宝/, /朋友账号/, /支付宝账号/, /帮我垫/, /垫上/],
      explain: '要求把钱转到陌生私人账户、卡号，或先帮人“垫付”（而非官方正规渠道），是诈骗的最终目的。核实之前，一律不转账。'
    },
    {
      id: 'isolate', name: '隔离家人', tone: 'red',
      patterns: [/不得告知家人/, /别告诉[^，。]{0,6}(家人|爸妈|我妈|我爸)/, /千万别告诉/, /涉密/, /保密/, /别打[^，。]{0,4}电话/, /别打我旧号/, /不方便接/, /打不通/, /不得挂断/],
      explain: '要求“涉密”“保密”“别告诉家人”“别打电话”，是为了切断你与家人的联系，让你孤立无援、来不及核实。这是骗子的关键一步。'
    },
    /* ---- orange：陷阱（诱导你做出危险操作） ---- */
    {
      id: 'link', name: '钓鱼链接', tone: 'orange',
      patterns: [/点击链接/, /点链接/, /点击[^，。]{0,6}链接/],
      explain: '陌生短信里的链接多为钓鱼网站，点进去填写的银行卡号、密码会被直接盗走。陌生链接一律不点。'
    },
    {
      id: 'screen-share', name: '屏幕共享 / 陌生 App', tone: 'orange',
      patterns: [/屏幕共享/, /下载[^，。]{0,8}App/, /下载会议\s*App/],
      explain: '让你下载陌生 App、开启“屏幕共享”，对方就能实时看到你的银行卡密码、验证码。任何要求屏幕共享的“客服”“警察”都是骗子。'
    },
    {
      id: 'offplatform', name: '脱离官方平台', tone: 'orange',
      patterns: [/添加客服微信/, /客服微信/, /添加[^，。]{0,8}微信/, /办案民警\s*QQ/, /办案警官\s*QQ/, /客服\s*QQ/, /加[^，。]{0,6}QQ/],
      explain: '让你加微信、QQ 脱离官方平台办理，是为了避开监管、方便行骗。理赔、办案都只在官方渠道进行。'
    },
    {
      id: 'guarantee', name: '保本高息 / 返利', tone: 'orange',
      patterns: [/保本保息/, /保本/, /保息/, /高息/, /稳赚不赔/, /返利/, /返本/, /返租/, /溢价回购/, /原始股/, /财政担保/, /每天升值/, /拉人头/],
      explain: '高收益必然伴随高风险，“保本”和“高息”不可能同时成立。“返利”“返本”“溢价回购”“原始股”“拉人头奖励”都是非法集资 / 资金盘话术。'
    },
    {
      id: 'cure', name: '包治 / 夸大疗效', tone: 'orange',
      patterns: [/包治百病/, /包治/, /根治/, /包调理/, /预防癌症/, /防癌/, /抗癌/, /停药/, /无效退款/, /降压降糖/],
      explain: '宣称“包治百病”“根治慢性病”“防癌”“喝茶停药”违反医学常识，也违反广告法。高血压、糖尿病目前无法根治，只能规范控制，绝不能擅自停药。'
    },
    {
      id: 'free-bait', name: '免费引流', tone: 'orange',
      patterns: [/免费/, /义诊/, /养生讲座/, /专家讲座/, /健康讲座/, /名医/, /祖传/],
      explain: '“免费鸡蛋 / 体检 / 体验 / 旅游”“专家义诊”“名医会诊”“祖传秘方”都是引流诱饵，目的是把你骗进场再高价推销保健品、仪器。最好的防线是不进场。'
    },
    {
      id: 'fee-scam', name: '巧立名目收费', tone: 'orange',
      patterns: [/保证金/, /手续费/, /核查费/, /清关费/, /派送费/, /诉讼费/, /关税/, /运费/, /补缴/, /缴纳/],
      explain: '“保证金”“手续费”“核查费”“清关费”“重新派送费”都是骗你掏钱的幌子。正规理赔、办案、缴费不会用短信链接收这些费用。'
    },
    /* ---- yellow：话术（心理施压，催你失去判断） ---- */
    {
      id: 'urgency', name: '限时紧迫', tone: 'yellow',
      patterns: [/限时/, /逾期/, /今天截止/, /今日截止/, /截止/, /名额有限/, /24\s*小时/, /立即/, /马上/, /限量/, /仅限/, /今天/, /本周/],
      explain: '“限时”“逾期”“名额有限”“限量”“立即”是在制造紧迫感，催你来不及思考就掏钱。越催得急，越要停下来核实。'
    },
    {
      id: 'threat', name: '恐吓施压', tone: 'yellow',
      patterns: [/涉嫌/, /洗钱/, /通缉令/, /逮捕/, /冻结/, /停机/, /刑责/, /注销户籍/, /失信/, /强制执行/, /移交公安/, /销毁/, /扣押/, /被扣/, /骗保/, /盗刷/, /断缴/, /停用/, /停发/, /违规/],
      explain: '“涉嫌案件”“通缉令”“逮捕”“冻结账户”“停机刑责”都是伪造的恐吓道具，目的是让你恐慌之下乖乖照做。司法机关不会这样电话、短信办案。'
    },
    {
      id: 'impersonate', name: '冒充身份 / 异常借口', tone: 'yellow',
      patterns: [/换号/, /换手机号/, /借同事手机/, /借护士电话/, /借别人手机/, /借朋友手机/, /手机掉水里/, /手机没电/, /手机被偷/, /手机快没电/, /微信被封/, /新号码/],
      explain: '“换号了”“手机掉水里 / 被偷 / 没电”“借别人手机”“微信被封”是冒充亲友的标准借口，专为“无法用原号码核实”铺垫。涉及钱，务必拨打原号码或视频确认。'
    }
  ];

  /* ========== 2. 样本池（复用题库全部题目，按分类组织） ==========
   * 每次切换/换一条都随机抽题并重新填充槽位，使样本「换个样子」，体现动态生成。 */
  const POOL = {};
  CATEGORIES.forEach(function (c) {
    POOL[c.id] = QUESTIONS.filter(function (q) { return q.category === c.id; });
  });
  function randomOf(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  /* ========== 3. DOM 引用与状态 ========== */
  const chipsEl = document.getElementById('sample-chips');
  const senderEl = document.getElementById('d-sender');
  const textEl = document.getElementById('d-text');
  const btnDissect = document.getElementById('btn-dissect');
  const btnBack = document.getElementById('btn-back');
  const btnShuffle = document.getElementById('btn-shuffle');
  const progressEl = document.getElementById('d-progress');
  const resultEl = document.getElementById('d-result');
  const listEl = document.getElementById('d-list');
  const summaryEl = document.getElementById('d-summary');

  let currentCat = CATEGORIES[0].id; // 当前骗局类型
  let currentSample = null;          // 当前随机样本 { id, icon, catName, sender, text }
  let matches = [];       // 当前样本命中的危险话术（按出现顺序、互不重叠）
  let step = 0;           // 已解剖到第几条
  let timer = null;       // 逐条动画定时器
  const STEP_MS = 750;    // 每条高亮的间隔

  /* ========== 4. 工具函数 ========== */
  function escapeHTML(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* 扫描文本，返回互不重叠的命中片段（按位置排序，同位置取最长） */
  function findMatches(text) {
    const raw = [];
    RULES.forEach(function (rule) {
      rule.patterns.forEach(function (p) {
        const re = new RegExp(p.source, 'g'); // 每次新建，避免 lastIndex 残留
        let m;
        while ((m = re.exec(text)) !== null) {
          if (m[0].length === 0) { re.lastIndex++; continue; }
          raw.push({ rule: rule, start: m.index, end: m.index + m[0].length, phrase: m[0] });
        }
      });
    });
    raw.sort(function (a, b) { return a.start - b.start || (b.end - b.start) - (a.end - a.start); });
    const accepted = [];
    let lastEnd = -1;
    raw.forEach(function (m) {
      if (m.start >= lastEnd) { accepted.push(m); lastEnd = m.end; } // 跳过重叠，避免嵌套高亮
    });
    return accepted;
  }

  /* 把文本渲染为「带未激活高亮标记」的 HTML（mark 初始透明，逐条激活） */
  function buildTextHTML(text, ms) {
    let html = '';
    let pos = 0;
    ms.forEach(function (m, i) {
      html += escapeHTML(text.slice(pos, m.start));
      html += '<mark class="hl tone-' + m.rule.tone + '" data-i="' + i + '">' + escapeHTML(m.phrase) + '</mark>';
      pos = m.end;
    });
    html += escapeHTML(text.slice(pos));
    return html;
  }

  /* ========== 5. 样本切换 ========== */
  function renderChips() {
    chipsEl.innerHTML = CATEGORIES.map(function (c) {
      return '<button class="sample-chip" data-cat="' + c.id + '">' +
        '<span class="chip-icon" aria-hidden="true">' + c.icon + '</span>' + escapeHTML(c.name) +
        '</button>';
    }).join('');
    chipsEl.querySelectorAll('.sample-chip').forEach(function (btn) {
      btn.addEventListener('click', function () { pickSample(btn.dataset.cat); });
    });
  }

  function updateChipActive() {
    chipsEl.querySelectorAll('.sample-chip').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.cat === currentCat);
    });
  }

  /* 随机抽题并重新填充槽位：catId 指定类型则在该类题库抽，否则全库随机。
   * 兜底：优先抽到「能命中规则」的样本，避免解剖台出现空白（最多重试 15 次）。 */
  function pickSample(catId) {
    let pool;
    if (catId) {
      pool = (POOL[catId] && POOL[catId].length) ? POOL[catId] : QUESTIONS;
      currentCat = catId;
    } else {
      pool = QUESTIONS;
    }
    let raw, filled, ms;
    for (let tries = 0; tries < 15; tries++) {
      raw = randomOf(pool);
      filled = materializeQuestion(raw); // 每次重新随机槽位 → 换个样子
      ms = findMatches(filled.text);
      if (ms.length) break;               // 命中即采用，保证有内容可解剖
    }
    if (!catId) currentCat = raw.category;
    const cat = CATEGORIES.find(function (c) { return c.id === currentCat; }) || {};
    currentSample = { id: raw.id, icon: cat.icon || '✉️', catName: cat.name || '', sender: filled.sender, text: filled.text };

    resetDissect();
    senderEl.textContent = currentSample.sender;
    matches = ms;
    textEl.innerHTML = buildTextHTML(currentSample.text, matches);
    progressEl.textContent = '共 ' + matches.length + ' 处可疑话术待解剖';
    updateChipActive();
  }

  /* ========== 6. 解剖流程（逐条高亮 + 逐条解释） ========== */
  function resetDissect() {
    if (timer) { clearTimeout(timer); timer = null; }
    step = 0;
    listEl.innerHTML = '';
    resultEl.hidden = true;
    resultEl.style.display = 'none';
    summaryEl.innerHTML = '';
    btnDissect.disabled = false;
    btnDissect.textContent = '🔬 开始解剖';
  }

  function startDissect() {
    if (!matches.length) {
      progressEl.textContent = '这条样本未命中规则库中的话术';
      return;
    }
    resetDissect();
    resultEl.hidden = false;
    resultEl.style.display = 'block';
    btnDissect.disabled = true;
    btnDissect.textContent = '🔬 解剖中…';
    resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    revealNext();
  }

  function revealNext() {
    if (step >= matches.length) { finishDissect(); return; }
    revealOne(step);
    step++;
    progressEl.textContent = '已解剖 ' + step + ' / ' + matches.length + ' 处';
    timer = setTimeout(revealNext, STEP_MS);
  }

  /* 激活第 i 处高亮，并追加一张解释卡片 */
  function revealOne(i) {
    const m = matches[i];
    const mark = textEl.querySelector('mark[data-i="' + i + '"]');
    if (mark) mark.classList.add('active');

    const card = document.createElement('div');
    card.className = 'card dissect-item tone-' + m.rule.tone + ' anim-pop';
    card.innerHTML =
      '<div class="dissect-item-head">' +
        '<span class="dissect-num">' + (i + 1) + '</span>' +
        '<span class="dissect-phrase">“' + escapeHTML(m.phrase) + '”</span>' +
        '<span class="dissect-tag tone-' + m.rule.tone + '">' + escapeHTML(m.rule.name) + '</span>' +
      '</div>' +
      '<p class="dissect-explain">' + escapeHTML(m.rule.explain) + '</p>';
    listEl.appendChild(card);
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function finishDissect() {
    if (timer) { clearTimeout(timer); timer = null; }
    btnDissect.disabled = false;
    btnDissect.textContent = '🔄 重新解剖';
    summaryEl.innerHTML =
      '<div class="dissect-summary card">' +
        '<strong>🔬 共标注 ' + matches.length + ' 处危险话术。</strong>' +
        '<span>牢记防骗三原则：不轻信、不透露、不转账。遇到可疑情况，拨打反诈专线 96110。</span>' +
      '</div>';
  }

  /* ========== 7. 事件绑定与启动 ========== */
  btnDissect.addEventListener('click', startDissect);
  /* 换一条：全库随机抽题 + 重新填充槽位，演示「动态生成」 */
  btnShuffle.addEventListener('click', function () { pickSample(null); });
  /* 返回按钮：回到上一页；无历史记录时回首页 */
  btnBack.addEventListener('click', function () {
    if (window.history.length > 1) { window.history.back(); }
    else { window.location.href = 'index.html'; }
  });

  renderChips();
  pickSample(null); // 首屏随机一条
})();
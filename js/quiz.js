/* ==========================================================================
 * quiz.js —— 答题实战页逻辑（游戏闯关模式）
 * --------------------------------------------------------------------------
 * 流程：开始页 → 逐关答题（即时反馈）→ 关卡完成页 → … → 全部完成
 *       → 结果写入 localStorage → 自动跳转 report.html 生成报告
 * 数据：题目与分类全部来自 js/questions.js，本文件不硬编码任何题目，
 *       增删题目后关卡数、总题数、得分都会自动适配。
 * ========================================================================== */

(function () {
  'use strict';

  /* ---------- 随机抽题配置（改这里即可调整每次演练题量） ---------- */
  const FULL_PER_CAT = 2;   // 完整演练：每关从题库随机抽 2 题
  const BOOST_COUNT = 4;    // 加强针：专项随机抽 4 道该类型题

  /* Fisher-Yates 洗牌 + 无放回抽样：保证每次抽到的题目不同且不重复 */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function sample(arr, n) { return shuffle(arr).slice(0, Math.min(n, arr.length)); }
  function poolOf(catId) { return QUESTIONS.filter(function (q) { return q.category === catId; }); }

  /* ---------- 针对性补种：URL 带 ?category=<id> 时只练该类型 ---------- */
  const params = new URLSearchParams(window.location.search);
  const focusId = params.get('category');
  const focusCat = focusId ? CATEGORIES.find(function (c) { return c.id === focusId; }) : null;
  const isBoost = !!focusCat; // 补种/加强针模式

  /* ---------- 组装关卡：每次随机抽题，使两次演练遇到的题目不同 ---------- */
  let levels;
  if (isBoost) {
    /* 加强针：只练该类型，随机抽 BOOST_COUNT 道 */
    levels = [Object.assign({}, focusCat, { questions: sample(poolOf(focusId), BOOST_COUNT) })];
  } else {
    /* 完整演练：每关随机抽 FULL_PER_CAT 道 */
    levels = CATEGORIES
      .map(function (cat) { return Object.assign({}, cat, { questions: sample(poolOf(cat.id), FULL_PER_CAT) }); })
      .filter(function (lv) { return lv.questions.length > 0; });
  }
  const focusLevel = isBoost ? levels[0] : null;

  const totalQuestions = levels.reduce(function (n, lv) { return n + lv.questions.length; }, 0);

  /* ---------- DOM 引用 ---------- */
  const stage = document.getElementById('quiz-stage');
  const elLevel = document.getElementById('status-level');
  const elScore = document.getElementById('status-score');
  const elProgress = document.getElementById('status-progress');

  /* ---------- 演练状态 ---------- */
  let levelIdx = 0;      // 当前关卡下标
  let qIdx = 0;          // 当前关卡内题目下标
  let correctCount = 0;  // 累计答对题数
  const answers = [];    // 每题作答记录 { id, category, chosen, correct }
  let activeQ = null;    // 当前已随机化的题目（渲染与反馈共用，保证短信/解析一致）

  const LETTERS = ['A', 'B', 'C', 'D', 'E'];

  /* 当前免疫力得分（0~100，与报告页算法一致） */
  function currentScore() {
    return Math.round(correctCount * 100 / totalQuestions);
  }

  /* 刷新顶部状态栏：关卡 / 得分 / 进度条 */
  function updateStatus() {
    const lv = levels[levelIdx];
    if (lv) {
      elLevel.textContent = lv.icon + ' 第 ' + (levelIdx + 1) + ' 关 / 共 ' + levels.length + ' 关 · ' + lv.name;
    }
    elScore.textContent = '得分：' + currentScore();
    elProgress.style.width = (answers.length / totalQuestions * 100) + '%';
  }

  /* 切换画面后平滑滚动到舞台顶部（scroll-margin 已在 CSS 中避开固定导航） */
  function scrollToStage() {
    stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- 画面 1：开始页 ---------- */
  function renderStart() {
    /* 读取已有抗体档案，判断本次是「基础免疫」还是「加强针」 */
    let immunity = null;
    try { immunity = window.Immunity ? window.Immunity.load() : null; } catch (e) {}
    const hasBase = immunity && Object.keys(immunity.categories).length > 0;

    elLevel.textContent = isBoost ? '💉 加强针 · 专项补种' : '🎯 准备开始';
    const title = isBoost
      ? '加强针：' + focusLevel.icon + ' ' + focusLevel.name
      : '反诈模拟演练，准备好了吗？';

    let desc;
    if (isBoost) {
      const cur = immunity && immunity.categories[focusId]
        ? window.Immunity.decayed(immunity.categories[focusId]) : 0;
      desc = '这是针对<b>「' + focusLevel.name + '」</b>的专项补种，共 ' + totalQuestions + ' 条模拟短信。' +
             '当前抗体值 <b>' + cur + '</b>，答对可提升免疫水平。';
    } else if (hasBase) {
      desc = '欢迎回来！这是第 ' + ((immunity.sessions || 0) + 1) + ' 次演练（加强针）。' +
             '你将收到 ' + totalQuestions + ' 条<b>模拟诈骗短信</b>，覆盖 ' + levels.length + ' 类高发骗局。<br>答对可累积抗体，答错也能即时看清套路。';
    } else {
      desc = '接下来你将收到 ' + totalQuestions + ' 条<b>模拟诈骗短信</b>，覆盖 ' + levels.length + ' 类高发骗局。<br>这是你的第一针「基础免疫」——请选出最安全的做法，答错也没关系。';
    }

    stage.innerHTML =
      '<div class="card quiz-stage anim-pop">' +
        '<div class="stage-icon" aria-hidden="true">' + (isBoost ? '💉' : (hasBase ? '🔁' : '🧪')) + '</div>' +
        '<h2>' + title + '</h2>' +
        '<p>' + desc + '</p>' +
        '<ul class="stage-rules">' +
          '<li>短信改编自真实案例、每次随机生成，均为虚构演练，不会真实发送</li>' +
          '<li>每题三个选项，选择后立即查看解析</li>' +
          '<li>完成后抗体档案自动更新，可随时查看报告</li>' +
        '</ul>' +
        '<button class="btn btn-primary btn-lg" id="btn-start">' + (isBoost ? '开始补种 →' : '开始闯关 →') + '</button>' +
      '</div>';
    document.getElementById('btn-start').addEventListener('click', function () {
      renderQuestion();
    });
  }

  /* ---------- 画面 2：题目页 ---------- */
  function renderQuestion() {
    const lv = levels[levelIdx];
    /* 轻量随机化：每次渲染随机组合槽位，使同一关两次演练短信不同 */
    const q = materializeQuestion(lv.questions[qIdx]);
    activeQ = q;
    /* 全局第几题 = 之前关卡题数之和 + 本关下标 + 1 */
    const globalNo = levels.slice(0, levelIdx).reduce(function (n, l) { return n + l.questions.length; }, 0) + qIdx + 1;

    updateStatus();

    let optionsHtml = '';
    q.options.forEach(function (opt, i) {
      optionsHtml +=
        '<button class="option-btn" data-index="' + i + '">' +
          '<span class="option-letter">' + LETTERS[i] + '</span>' +
          '<span>' + opt + '</span>' +
        '</button>';
    });

    stage.innerHTML =
      '<div class="card quiz-card anim-pop">' +
        /* 模拟诈骗短信气泡：左上角【模拟短信】标识 */
        '<div class="sms-bubble">' +
          '<div class="sms-head">' +
            '<span class="badge-sim">【模拟短信】</span>' +
            '<span class="sms-sender">' + q.sender + '</span>' +
          '</div>' +
          '<p class="sms-text">' + q.text + '</p>' +
        '</div>' +
        '<p class="quiz-question-label">第 ' + globalNo + ' 题 / 共 ' + totalQuestions + ' 题 · 收到这条短信，你会怎么做？</p>' +
        '<div class="options">' + optionsHtml + '</div>' +
        '<div id="feedback-slot" aria-live="polite"></div>' +
      '</div>';

    stage.querySelectorAll('.option-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        onAnswer(Number(btn.dataset.index));
      });
    });

    scrollToStage();
  }

  /* ---------- 作答处理：即时反馈（答对绿 / 答错橙） ---------- */
  function onAnswer(chosen) {
    const lv = levels[levelIdx];
    const q = activeQ; // 复用渲染时的随机题目，反馈解析与短信一致
    const isCorrect = chosen === q.answer;

    /* 记录本题结果 */
    answers.push({ id: q.id, category: q.category, chosen: chosen, correct: isCorrect });
    if (isCorrect) correctCount++;
    updateStatus();

    /* 锁定全部选项，并标出对错 */
    stage.querySelectorAll('.option-btn').forEach(function (btn) {
      const i = Number(btn.dataset.index);
      btn.disabled = true;
      if (i === q.answer) btn.classList.add('is-correct');       // 正确选项标绿
      else if (i === chosen) btn.classList.add('is-wrong');      // 错选标橙
      else btn.classList.add('is-dim');                          // 其余淡出
    });

    /* 反馈面板：答对 → 套路解析；答错 → 正确思路拆解 */
    const feedbackHtml = isCorrect
      ? '<div class="feedback ok">' +
          '<div class="feedback-title">✅ 答对啦！免疫力 +1</div>' +
          '<p class="feedback-body"><strong>套路解析：</strong>' + q.analysis + '</p>' +
        '</div>'
      : '<div class="feedback no">' +
          '<div class="feedback-title">⚠️ 小心，这是骗子的套路</div>' +
          '<p class="feedback-body"><strong>正确思路拆解：</strong>' + q.guide + '</p>' +
          '<p class="feedback-body" style="margin-top:8px"><strong>正确答案：</strong>' + LETTERS[q.answer] + '. ' + q.options[q.answer] + '</p>' +
        '</div>';

    /* 下一按钮文案：下一题 / 进入下一关 / 生成报告 */
    const isLastQOfLevel = qIdx === lv.questions.length - 1;
    const isLastLevel = levelIdx === levels.length - 1;
    let nextLabel = '下一题 →';
    if (isLastQOfLevel && isLastLevel) nextLabel = '生成免疫力报告 📊';
    else if (isLastQOfLevel) nextLabel = '进入下一关 →';

    const slot = document.getElementById('feedback-slot');
    slot.innerHTML = feedbackHtml +
      '<div class="feedback-next"><button class="btn btn-primary" id="btn-next">' + nextLabel + '</button></div>';

    document.getElementById('btn-next').addEventListener('click', function () {
      if (isLastQOfLevel && isLastLevel) {
        finish();
      } else if (isLastQOfLevel) {
        renderLevelDone();
      } else {
        qIdx++;
        renderQuestion();
      }
    });

    /* 让反馈面板进入视野（手机端尤其重要） */
    slot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ---------- 画面 3：关卡完成过渡页 ---------- */
  function renderLevelDone() {
    const lv = levels[levelIdx];
    const lvCorrect = answers.filter(function (a) { return a.category === lv.id && a.correct; }).length;
    const nextLv = levels[levelIdx + 1];

    stage.innerHTML =
      '<div class="card quiz-stage anim-pop">' +
        '<div class="stage-icon" aria-hidden="true">' + lv.icon + '</div>' +
        '<h2>第 ' + (levelIdx + 1) + ' 关完成！</h2>' +
        '<p>「' + lv.name + '」本关答对 <b>' + lvCorrect + ' / ' + lv.questions.length + '</b> 题</p>' +
        '<p class="stage-score">当前免疫力得分：' + currentScore() + ' 分</p>' +
        '<p>下一关：' + nextLv.icon + ' ' + nextLv.name + '<br><small>' + nextLv.desc + '</small></p>' +
        '<button class="btn btn-primary btn-lg" id="btn-next-level">进入下一关 →</button>' +
      '</div>';

    document.getElementById('btn-next-level').addEventListener('click', function () {
      levelIdx++;
      qIdx = 0;
      renderQuestion();
    });
    scrollToStage();
  }

  /* ---------- 画面 4：全部完成 → 存结果 + 更新抗体档案 → 跳转报告页 ---------- */
  function finish() {
    const result = {
      version: 2,
      finishedAt: new Date().toISOString(),
      total: totalQuestions,
      correctCount: correctCount,
      score: currentScore(),
      mode: isBoost ? 'boost' : 'full',   // boost=专项补种，full=完整演练
      focusCategory: isBoost ? focusId : null,
      answers: answers
    };
    /* 结果仅保存在本机浏览器（无任何网络上传） */
    try {
      localStorage.setItem(RESULT_STORAGE_KEY, JSON.stringify(result));
    } catch (e) {
      /* 隐私模式等场景下 localStorage 不可用时，报告页会显示空状态提示 */
    }
    /* 更新长期抗体档案：加强针按权重提升，随时间衰减，补种只更新对应类别 */
    let newAntibody = null;
    try {
      if (window.Immunity) {
        const archive = window.Immunity.applySession(result);
        if (isBoost && archive.categories[focusId]) {
          newAntibody = window.Immunity.decayed(archive.categories[focusId]);
        }
      }
    } catch (e) {}

    elLevel.textContent = isBoost ? '💉 补种完成' : '🎉 全部关卡完成';
    elProgress.style.width = '100%';

    let doneMsg = '<p>共 ' + totalQuestions + ' 题，答对 <b>' + correctCount + '</b> 题</p>' +
                  '<p class="stage-score">本次得分：' + result.score + ' 分</p>';
    if (isBoost) {
      doneMsg += '<p>💉 「' + focusLevel.name + '」抗体已更新' +
                 (newAntibody !== null ? '，当前 <b>' + newAntibody + '</b>' : '') + '</p>';
    }

    stage.innerHTML =
      '<div class="card quiz-stage anim-pop">' +
        '<div class="stage-icon" aria-hidden="true">' + (isBoost ? '💉' : '🎉') + '</div>' +
        '<h2>' + (isBoost ? '补种完成！' : '演练完成！') + '</h2>' +
        doneMsg +
        '<p>正在生成你的可视化免疫力报告…</p>' +
        '<a class="btn btn-primary btn-lg" href="report.html">立即查看报告 📊</a>' +
      '</div>';
    scrollToStage();

    /* 1.6 秒后自动跳转报告页（上方按钮可供手动点击） */
    setTimeout(function () { window.location.href = 'report.html'; }, 1600);
  }

  /* ---------- 启动 ---------- */
  renderStart();
})();
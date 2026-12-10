/* ==========================================================================
 * report.js —— 免疫力报告页逻辑（Chart.js 动态可视化）
 * --------------------------------------------------------------------------
 * 数据来源：读取答题页写入 localStorage 的结果（RESULT_STORAGE_KEY），
 *           结合 js/questions.js 的分类定义，动态计算并绘图：
 *   1. 环形进度图：整体免疫力得分（0~100，中心显示分数）
 *   2. 柱状图：各类骗局答对率（按表现着色：绿=全对 / 橙=部分 / 红=薄弱）
 *   3. 文字总结：擅长识别 / 薄弱风险项（附科普建议）
 * 无演练记录时显示空状态，引导先去答题。
 * ========================================================================== */

(function () {
  'use strict';

  const root = document.getElementById('report-root');

  /* ---------- 读取演练结果 ---------- */
  let result = null;
  try {
    const raw = localStorage.getItem(RESULT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.answers) && parsed.total > 0) result = parsed;
    }
  } catch (e) { /* 数据损坏时按无记录处理 */ }

  /* ---------- 无记录：空状态 ---------- */
  if (!result) {
    root.innerHTML =
      '<div class="card empty-state anim-pop">' +
        '<div class="stage-icon" aria-hidden="true">📭</div>' +
        '<h2>还没有演练记录</h2>' +
        '<p>先完成一次答题演练，这里就会自动生成专属的反诈免疫力报告。</p>' +
        '<a class="btn btn-primary btn-lg" href="quiz.html">去答题演练 →</a>' +
      '</div>';
    return;
  }

  /* ---------- 计算整体得分与各类骗局答对率 ---------- */
  const score = Math.round(result.correctCount * 100 / result.total);

  /* 每个分类：按「本次实际作答」统计（随机抽题后，分母是本次作答题数而非题库总数） */
  const catStats = CATEGORIES.map(function (cat) {
    const answered = result.answers.filter(function (a) { return a.category === cat.id; });
    const total = answered.length;
    const correct = answered.filter(function (a) { return a.correct; }).length;
    return Object.assign({}, cat, {
      total: total,
      correct: correct,
      rate: total ? Math.round(correct * 100 / total) : 0
    });
  }).filter(function (c) { return c.total > 0; });

  /* ---------- 读取长期抗体档案；无档案时按本次结果兜底（兼容旧数据） ---------- */
  let archive = null;
  try { archive = window.Immunity ? window.Immunity.load() : null; } catch (e) {}
  if (!archive || !archive.categories || !Object.keys(archive.categories).length) {
    /* 老版本演练记录没有抗体档案：用本次答题就地折算一次，仅供展示 */
    const fallback = { categories: {}, sessions: 1 };
    catStats.forEach(function (c) {
      fallback.categories[c.id] = {
        antibody: c.rate, doses: 1, lastAt: result.finishedAt,
        lastCorrect: c.correct, lastTotal: c.total
      };
    });
    archive = fallback;
  }

  /* 每个分类的抗体画像：遍历全部 6 类（含未接种），保证报告始终可选任意「加强针」 */
  const antibodyProfile = CATEGORIES.map(function (c) {
    const entry = archive.categories[c.id] || null;
    const now = new Date();
    const value = entry && window.Immunity ? window.Immunity.decayed(entry, now) : (entry ? entry.antibody : 0);
    const raw = entry ? entry.antibody : 0;
    const days = entry && entry.lastAt ? Math.max(0, Math.floor((now - new Date(entry.lastAt)) / 86400000)) : 0;
    const level = window.Immunity ? window.Immunity.levelOf(value)
      : (value >= 85 ? { text: '强免疫', cls: 'ab-strong', color: '#16a34a' }
        : value >= 60 ? { text: '需巩固', cls: 'ab-mid', color: '#f97316' }
        : { text: '建议补种', cls: 'ab-low', color: '#dc2626' });
    return Object.assign({}, c, {
      antibody: value,
      rawAntibody: raw,
      decayedBy: Math.max(0, raw - value),
      doses: entry && entry.doses ? entry.doses : 0,
      lastAt: entry && entry.lastAt ? entry.lastAt : null,
      days: days,
      level: level
    });
  });

  /* 整体抗体 = 各类抗体均值（区别于「本次得分」） */
  const overallAntibody = Math.round(
    antibodyProfile.reduce(function (n, c) { return n + c.antibody; }, 0) / (antibodyProfile.length || 1)
  );
  const sessions = archive.sessions || 1;
  const needBoost = antibodyProfile.filter(function (c) { return c.antibody < 85; })
                                   .sort(function (a, b) { return a.antibody - b.antibody; });

  /* 免疫等级文案与配色 */
  function levelOf(s) {
    if (s >= 85) return { text: '🏅 免疫优秀', cls: 'lv-high', color: '#16a34a' };
    if (s >= 60) return { text: '💪 基础免疫', cls: 'lv-mid', color: '#f97316' };
    return { text: '🩹 需要加强', cls: 'lv-low', color: '#dc2626' };
  }
  const level = levelOf(score);

  /* 柱状图单柱配色：全对绿 / 部分对橙 / 全错红 */
  function rateColor(rate) {
    if (rate >= 100) return '#16a34a';
    if (rate >= 50) return '#f97316';
    return '#dc2626';
  }

  /* 演练完成时间（本地化显示） */
  const finishedText = new Date(result.finishedAt).toLocaleString('zh-CN', {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  /* ---------- 渲染页面结构 ---------- */
  const strong = catStats.filter(function (c) { return c.rate >= 100; });
  const weak = catStats.filter(function (c) { return c.rate < 100; })
                       .sort(function (a, b) { return a.rate - b.rate; }); // 最薄弱的排最前

  let strongHtml = '';
  if (strong.length) {
    strongHtml = '<ul class="strong-list">' + strong.map(function (c) {
      return '<li>' + c.icon + ' ' + c.name + ' <span class="rate">答对率 100%</span></li>';
    }).join('') + '</ul>';
  } else {
    strongHtml = '<p class="summary-empty">本次还没有全部答对的骗局类型，别灰心，再练一轮就会进步！</p>';
  }

  let weakHtml = '';
  if (weak.length) {
    weakHtml = weak.map(function (c) {
      return '<div class="weak-item">' +
        '<h3>⚠️ ' + c.icon + ' ' + c.name + '</h3>' +
        '<p class="weak-rate">答对率 ' + c.rate + '%（' + c.correct + ' / ' + c.total + ' 题）</p>' +
        '<p><strong>科普建议：</strong>' + c.advice + '</p>' +
      '</div>';
    }).join('');
  } else {
    weakHtml = '<p class="summary-empty">🎉 本次演练全部答对，免疫力满格！骗局会不断翻新，记得定期复练。</p>';
  }

  root.innerHTML =
    '<div class="report-head anim-pop">' +
      '<h1>📊 反诈免疫力报告</h1>' +
      '<p>演练时间：' + finishedText + ' · 报告仅保存在本机浏览器，不会上传任何信息</p>' +
    '</div>' +

    /* 第一行：环形得分图 + 关键数字 */
    '<div class="report-grid">' +
      '<div class="card chart-card">' +
        '<h2>整体免疫力得分</h2>' +
        '<p class="chart-sub">满分 100 分，分数越高越不容易上当</p>' +
        '<div class="chart-box"><canvas id="chart-score" aria-label="免疫力得分环形图"></canvas></div>' +
      '</div>' +
      '<div class="card chart-card">' +
        '<h2>本次演练概况</h2>' +
        '<p class="chart-sub">一眼看清整体表现</p>' +
        '<div class="score-stats">' +
          '<div class="stat-row"><span class="stat-label">本次答对</span><span class="stat-value">' + result.correctCount + ' / ' + result.total + ' 题</span></div>' +
          '<div class="stat-row"><span class="stat-label">累计接种</span><span class="stat-value">' + sessions + ' 次</span></div>' +
          '<div class="stat-row"><span class="stat-label">整体抗体值</span><span class="stat-value">' + overallAntibody + ' / 100</span></div>' +
          '<div class="stat-row"><span class="stat-label">薄弱风险项</span><span class="stat-value">' + weak.length + ' 类</span></div>' +
          '<div class="immune-level ' + level.cls + '">' + level.text + '（本次 ' + score + ' 分）</div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    /* 疫苗机制核心：抗体谱 —— 每类骗局当前抗体、接种次数、衰减、补种入口 */
    '<div class="card chart-card antibody-card">' +
      '<h2>🧬 反诈抗体谱</h2>' +
      '<p class="chart-sub">抗体值越高越不易上当；随时间会自然衰减，低于 85 建议打「加强针」</p>' +
      '<div class="antibody-list">' +
        antibodyProfile.map(function (c) {
          var dateText = c.lastAt
            ? (window.Immunity ? window.Immunity.formatDate(c.lastAt) : c.lastAt) + ' · 第 ' + c.doses + ' 针'
            : '尚未接种';
          return '<div class="antibody-item">' +
            '<div class="antibody-top">' +
              '<span class="antibody-name">' + c.icon + ' ' + c.name + '</span>' +
              '<span class="antibody-badge ' + c.level.cls + '">' + c.level.text + ' ' + c.antibody + '</span>' +
            '</div>' +
            '<div class="antibody-track"><div class="antibody-fill ' + c.level.cls + '" style="width:' + c.antibody + '%"></div></div>' +
            '<div class="antibody-meta">' +
              '<span>接种：' + dateText + '</span>' +
              (c.decayedBy > 0 ? '<span class="decay-tip">📉 已衰减 ' + c.decayedBy + ' 分</span>' : '') +
              '<a class="boost-link" href="quiz.html?category=' + c.id + '">💉 加强针 / 补种 →</a>' +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
      (needBoost.length
        ? '<div class="boost-advice"><strong>💉 加强针建议：</strong>优先补种 ' +
          needBoost.slice(0, 3).map(function (c) { return c.icon + c.name + '（抗体 ' + c.antibody + '）'; }).join('、') +
          '，点击对应卡片下方的「加强针」即可专项重练。</div>'
        : '<div class="boost-advice all-good"><strong>✅ 免疫状态良好：</strong>各类抗体均在 85 以上，抗体会随时间衰减，建议每隔一两个月复练一次。</div>') +
    '</div>' +

    /* 第二行：各类骗局答对率柱状图 */
    '<div class="card chart-card">' +
      '<h2>本次演练答对率</h2>' +
      '<p class="chart-sub">本次随机抽题的作答情况 · 绿色 = 全对 · 橙色 = 部分对 · 红色 = 全错</p>' +
      '<div class="chart-box tall"><canvas id="chart-category" aria-label="各类骗局答对率柱状图"></canvas></div>' +
    '</div>' +

    /* 第三行：文字总结 */
    '<div class="summary-grid">' +
      '<div class="card summary-card strong"><h2>✅ 擅长识别</h2>' + strongHtml + '</div>' +
      '<div class="card summary-card weak"><h2>⚠️ 薄弱风险项</h2>' + weakHtml + '</div>' +
    '</div>' +

    /* 底部操作按钮 */
    '<div class="report-actions">' +
      '<a class="btn btn-primary btn-lg" href="quiz.html">🔄 重新演练</a>' +
      '<a class="btn btn-outline btn-lg" href="index.html">返回首页</a>' +
    '</div>';

  /* ---------- Chart.js 全局字体（与页面一致，长辈友好） ---------- */
  if (!window.Chart) {
    /* 本地图表库缺失时的兜底提示（正常情况不会触发） */
    document.querySelectorAll('.chart-box').forEach(function (box) {
      box.innerHTML = '<p class="summary-empty">图表库加载失败，请确认 lib/chart.umd.min.js 文件存在。</p>';
    });
    return;
  }
  Chart.defaults.font.family = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
  Chart.defaults.font.size = 14;
  Chart.defaults.color = '#5b6472';

  /* ---------- 图 1：环形进度图（中心文字用自定义插件绘制） ---------- */
  const centerTextPlugin = {
    id: 'centerText',
    afterDraw: function (chart) {
      const area = chart.chartArea;
      if (!area) return;
      const cx = (area.left + area.right) / 2;
      const cy = (area.top + area.bottom) / 2;
      const ctx = chart.ctx;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 44px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = level.color;
      ctx.fillText(String(score), cx, cy - 12);
      ctx.font = '600 15px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#5b6472';
      ctx.fillText('免疫力分', cx, cy + 24);
      ctx.restore();
    }
  };

  new Chart(document.getElementById('chart-score'), {
    type: 'doughnut',
    data: {
      labels: ['免疫力得分', '待提升空间'],
      datasets: [{
        data: [score, 100 - score],
        backgroundColor: [level.color, '#efe9df'],
        borderWidth: 0,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      rotation: -90,          /* 从 12 点方向开始 */
      circumference: 360,
      cutout: '72%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (ctx) {
              return ctx.dataIndex === 0 ? '得分：' + score + ' / 100' : '待提升：' + (100 - score) + ' 分';
            }
          }
        }
      }
    },
    plugins: [centerTextPlugin]
  });

  /* ---------- 图 2：各类骗局答对率柱状图 ---------- */
  new Chart(document.getElementById('chart-category'), {
    type: 'bar',
    data: {
      labels: catStats.map(function (c) { return c.name; }),
      datasets: [{
        data: catStats.map(function (c) { return c.rate; }),
        backgroundColor: catStats.map(function (c) { return rateColor(c.rate); }),
        borderRadius: 8,
        maxBarThickness: 56
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          min: 0, max: 100,
          ticks: { callback: function (v) { return v + '%'; }, stepSize: 25 },
          grid: { color: '#f0ebe2' }
        },
        x: {
          grid: { display: false },
          ticks: { font: { size: 13 }, autoSkip: false, maxRotation: 45 }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (ctx) {
              const c = catStats[ctx.dataIndex];
              return '答对 ' + c.correct + ' / ' + c.total + ' 题（' + c.rate + '%）';
            }
          }
        }
      }
    }
  });
})();
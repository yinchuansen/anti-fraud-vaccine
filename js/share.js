/* ==========================================================================
 * share.js —— 「微信分享」页逻辑
 * --------------------------------------------------------------------------
 * 功能：微信扫一扫直开 / 复制网址 / 复制朋友圈文案 / Canvas 本地绘制并保存分享海报。
 * 说明：
 *   - 纯前端、无网络请求、不采集任何个人信息。
 *   - 二维码以 data URI 内嵌（与 assets/qr-site.png 同一张），保证离线双击打开时
 *     Canvas 不被本地文件「污染」，海报可正常导出 PNG。
 *   - 检测到微信内置浏览器（MicroMessenger）时显示「微信内打开 / 转发」引导条。
 * ========================================================================== */

(function () {
  'use strict';

  var SITE_URL = 'https://anti-fraud-vaccine-l9iazwut1ux.qoder.website';

  /* 站点二维码（720×720，ECC H），内嵌 data URI 供 Canvas 使用，避免 file:// 画布污染 */
  var QR_DATA_URI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAtAAAALQAQMAAACDmdXfAAAABlBMVEX///8AAABVwtN+AAAACXBIWXMAAA7EAAAOxAGVKw4bAAAEr0lEQVR4nO3dsZHjOgyAYXgcOHQJKsWlWaW5FJfgcIMd8y1JAAQk3V56fP4R3MkU9VEZhgSpFZkybiXFSy794pE71fb36P8tUso6Hq53lix9Q0NDQ0NPQz8Pidr16+ffUydevS0NeW/El/1cxqXIFRoaGhp6Kvra88I66ErUrmcb5/rz49Szz2JZxiK8yrm3PKGhoaGhoQ/pFr1Bu66NLjaXeYrGvZTW/2RzGWhoaGjo/xUdskwnPPvU8CFFfBkMGhoaGhr6iPa4bYsnSj9s9N5+yT/C3McDGhoaGnomOsXRslanv/qcpb7KZdTRU/8U0NDQ0NDQsotUoj/bMlkZ2WkpoXgSVsz+HtDQ0NDQ/yy9qaNvYx1dbJSzaVcb8tbut9RyH5fQ0NDQ0J9N16ZXLIaEknu9r1u0fC4TEtgaJ0I+l6m0FU+goaGhoeegnyJW//aQfXvLJvVCl7U29fXeXuK0BhoaGhoauj2nXb0UX38u7ep9SGxXzFLxZNUcBw0NDQ09C90nHiebm3g2KZlWotir2HKXz3FkDDnmMtDQ0NDQH03XRLVfMfttt5aGFUn8cKK3iy2qQUNDQ0NPQYcsUyPU0Z8SlrU2G3S/9S2sjt7766P2itDQ0NDQc9Aj28RlLeuaiDCxKP3ydjAkNDQ0NDR0SGClzWV8QhK+ebg/HvK3BOZFFavLQENDQ0PPQWusrbOfFKyRlrWc8Lgd1NFr+wINDQ0NDW0Vjj9t3L3YStoR3dtlzGXEnNUHhoaGhoaehb5m4pTr7Hnjrs1xNI4/1t4fhYaGhob+eFp0DvK23VdhZSwQ2qUP6e0PSXOfzbERaGhoaOhZ6BphDnKxp+qQKcuE0Hr5rXixJcTIMtDQ0NDQH08v7XcuxYuOcjSXSe0h4WnUtqdeQ0NDQ0PPQYtcPduI/hnZfj8kllAvD4Rnn1SEqVnmBQ0NDQ0NXWOx59a2+8pXwBbLZfeGpER1tpMiV+t005J+6/8UgYaGhoaeiJZcRy85a+gcJ23Q9Xq5bOvuxbKMrZhBQ0NDQ3843Zt8xSwtnm13ZaVFtXu7o4mth86JxlwGGhoaGnoGukfOMkWfOo+tWBKJUhPLXSsppT/qlzGBQUNDQ0PPQe+/kN6jdn13Ivx9Dt+ga/1P1h5Gj8UTaGhoaOiPpevylf+lcfO8qx8DSfX10B4SWFjuWso4hAgNDQ0NPRFdY/OZW1/jSmc40nLXZbcMtup7QUNDQ0NDNzps3N18ZD3MZd7W30d52GMlBjQ0NDT0jHSqo3uET5DokDZ90Q26vT3TVl//hoaGhoaG3kU6HrLduLuZs4RXebRnzp1OOREaGhoa+h+nw90aWlrvP8Iy1T4RjY27+WzHOCkIDQ0NDQ2t/+uPcAzE2+9jyB4XS3zhvR6tYVeih4aGhoaeg/bdWrdRRy+tSOIbenf19bhXd1M8KSHLQENDQ0NDH9AP+a1IosdDRHwP8U1fRWzu8+cEBg0NDQ09A92nKU0bu7VybOY4t3Fn/UlEu5OC0NDQ0NCfSsu4r6X4Gr3dv4YS/qrT/niI9T9DQ0NDQ89Ip3gNTSR9Fjdkn5LnOOk4ye8lemhoaGjoz6KnjP8Aqc22YZ9Zl5oAAAAASUVORK5CYII=';

  var SHARE_TEXT = '【反诈疫苗】给长辈的诈骗模拟演练🛡️ 基于真实案例改编，在安全沙箱里先「接一遍骗子的招」，练出反诈抗体。六大高发骗局闯关 + 可视化免疫力报告，免费公益、不采集隐私。点开或扫码即练：' + SITE_URL + ' （模拟演练·非真实消息）';

  /* ---------- DOM ---------- */
  var wxGuide = document.getElementById('wx-guide');
  var urlInput = document.getElementById('share-url');
  var btnCopyUrl = document.getElementById('btn-copy-url');
  var btnCopyText = document.getElementById('btn-copy-text');
  var btnSave = document.getElementById('btn-save-poster');
  var btnSave2 = document.getElementById('btn-save-poster-2');
  var toast = document.getElementById('share-toast');
  var canvas = document.getElementById('poster-canvas');
  var ctx = canvas.getContext('2d');

  /* ---------- 微信内检测 ---------- */
  if (/MicroMessenger/i.test(navigator.userAgent)) {
    wxGuide.hidden = false;
  }

  /* ---------- 轻提示 ---------- */
  var toastTimer = null;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1800);
  }

  /* ---------- 复制（clipboard 优先，降级 execCommand，兼容 file:// / 微信） ---------- */
  function copyText(text, okMsg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      showToast(ok ? okMsg : '复制失败，请长按手动复制');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showToast(okMsg); }, fallback);
    } else {
      fallback();
    }
  }

  btnCopyUrl.addEventListener('click', function () { copyText(SITE_URL, '网址已复制 ✓ 去微信粘贴吧'); });
  btnCopyText.addEventListener('click', function () { copyText(SHARE_TEXT, '朋友圈文案已复制 ✓'); });
  urlInput.addEventListener('focus', function () { urlInput.select(); });

  /* ---------- Canvas 圆角矩形（兼容无 roundRect 的环境） ---------- */
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------- 绘制分享海报 ---------- */
  function drawPoster(qrImg) {
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    /* 背景：深蓝 → 暖橙 多段渐变 */
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#16295e');
    g.addColorStop(0.55, '#1e3a8a');
    g.addColorStop(1, '#ea580c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* 背景装饰光斑 */
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.arc(640, 120, 150, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(80, 1050, 190, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(249,115,22,0.25)';
    ctx.beginPath(); ctx.arc(700, 700, 90, 0, Math.PI * 2); ctx.fill();

    /* 品牌区 */
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '64px serif';
    ctx.fillText('🛡️', 60, 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 56px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('反诈疫苗', 142, 116);
    ctx.fillStyle = '#ffd9b3';
    ctx.font = '600 34px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('给长辈的诈骗模拟演练', 60, 178);

    /* 模拟标识 pill */
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(60, 210, 330, 52, 26); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 26px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('🧪 模拟演练 · 非真实消息', 82, 245);

    /* 白色二维码卡 */
    ctx.fillStyle = '#ffffff';
    roundRect(75, 300, 600, 640, 28); ctx.fill();
    if (qrImg) ctx.drawImage(qrImg, 135, 340, 480, 480);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#06ad56';
    ctx.font = '800 36px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('微信扫一扫 · 直接打开', 375, 880);
    ctx.fillStyle = '#5b6472';
    ctx.font = '500 26px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('零风险沙箱 · 练出反诈抗体', 375, 920);

    /* 网址 */
    ctx.fillStyle = '#ffffff';
    ctx.font = '500 22px Consolas,monospace';
    ctx.fillText(SITE_URL, 375, 990);

    /* 反诈专线 pill */
    ctx.fillStyle = '#f97316';
    roundRect(225, 1020, 300, 56, 28); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('📞 反诈专线 96110', 375, 1057);

    /* 页脚 */
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '500 22px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('学科竞赛参赛展示作品 · 公益科普用途', 375, 1130);
    ctx.textAlign = 'left';
  }

  /* 先画一版（无 QR），QR 加载完成后补画，保证首屏即有海报 */
  drawPoster(null);
  var qr = new Image();
  qr.onload = function () { drawPoster(qr); };
  qr.src = QR_DATA_URI;

  /* ---------- 保存海报 PNG ---------- */
  function savePoster() {
    try {
      var data = canvas.toDataURL('image/png');
      var a = document.createElement('a');
      a.href = data;
      a.download = '反诈疫苗-分享海报.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('海报已保存 ✓ 发到家族群吧');
    } catch (e) {
      showToast('当前环境不支持导出，请长按保存二维码');
    }
  }
  btnSave.addEventListener('click', savePoster);
  btnSave2.addEventListener('click', savePoster);
})();
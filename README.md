# 反诈疫苗——给长辈的诈骗模拟演练平台

纯静态网站（HTML + CSS + JavaScript + Chart.js），无后端、无构建工具，双击 `index.html` 即可离线运行。

## 页面

| 页面 | 说明 |
| --- | --- |
| `index.html` | 首页：疫苗式「主动免疫」理念、安全保障 |
| `quiz.html` | 答题实战：六类骗局模拟短信闯关，支持 `?category=<id>` 加强针 |
| `analyze.html` | 骗局解剖台：逐句高亮危险话术并解释 |
| `atlas.html` | 反诈图鉴：六类骗局套路流程、识别口诀、官方核实渠道 |
| `report.html` | 免疫力报告：得分环形图、分类抗体谱、加强针入口 |
| `share.html` | 微信分享：二维码、复制链接、导出海报 |

## 目录

```
css/style.css          全站样式
js/questions.js        题库（6 类 × 10 题 = 60 题，模板槽位随机组合）
js/common.js           导航、动画、本地抗体档案（localStorage）
js/quiz.js             答题闯关逻辑
js/report.js           报告图表与加强针
js/analyze.js          解剖台规则引擎
js/atlas.js            图鉴内容
js/share.js            分享页（海报 Canvas、复制）
lib/chart.umd.min.js   Chart.js 4.4.3（本地引用，不走 CDN）
assets/qr-site.png     站点二维码
```

## 说明

- 所有「诈骗内容」均为虚构教学素材，页面全程标注【模拟演练 · 非真实消息】。
- 运行时不发起任何网络请求，不采集个人信息；答题记录只存在本机浏览器。
- 公开访问地址：https://anti-fraud-vaccine-l9iazwut1ux.qoder.website

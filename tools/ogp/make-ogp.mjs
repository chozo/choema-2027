// OGP 画像（public/ogp.png、1200×630）を作る：npm run ogp
//  1. index.html を ?debug で開き、絵馬に「大吉」と書いて掛ける
//  2. 願いが空に届いた場面をアプリの書き出し処理で描かせ、題名・遊び方・公開URLを重ねる
// 絵馬掛けの応援文は毎回変わらないよう、乱数を固定する。OGP_OUT=ファイル で別の場所へ試し撮りできる
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('../../tests/pw.js');
const root = new URL('../../', import.meta.url), W = 1200, H = 630;
const OUT = process.env.OGP_OUT || fileURLToPath(new URL('public/ogp.png', root));
const STROKES = [ // 板の座標（幅1000）。大・吉・下線
  [[170, 420], [270, 408], [400, 396]], [[290, 300], [286, 400], [250, 520], [160, 640]], [[290, 410], [330, 510], [420, 630]],
  [[580, 350], [700, 342], [830, 334]], [[704, 270], [704, 350], [704, 440]], [[620, 446], [700, 440], [795, 434]],
  [[630, 520], [634, 580], [642, 650]], [[632, 520], [710, 512], [790, 510], [784, 580], [774, 645]], [[645, 640], [710, 636], [772, 632]],
  [[140, 750], [380, 765], [620, 742], [860, 755]],
];
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } }), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => { let s = 2027; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; });
  await page.goto(new URL('index.html?debug', root).href);
  const scene = await page.evaluate(strokes => {
    const g = window.__game; g.manual(true); document.getElementById('btnStart').click(); g.step(1);
    let t = 0;
    strokes.forEach((s, n) => {
      if (n === strokes.length - 1) document.querySelector('[data-ink=kin]').click();
      g.touchDown(s[0][0], s[0][1], t);
      for (let i = 1; i < s.length; i++) for (let k = 1; k <= 8; k++) g.touchMove(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / 8, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / 8, t += 16);
      g.touchUp(t += 100);
    });
    g.start(); g.seek(7);
    return g.renderExport('scene').toDataURL('image/png');
  }, STROKES);
  const card = await browser.newPage({ viewport: { width: W, height: H } });
  await card.setContent(`<!doctype html><html lang="ja"><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0}
    body{position:relative;width:${W}px;height:${H}px;overflow:hidden;color:#fff6e0;background:#17143c;font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif;font-weight:600}
    .bg{position:absolute;left:-40px;top:-60px;width:1280px;filter:blur(14px) brightness(.62)}
    .scene{position:absolute;right:0;top:0;width:530px;-webkit-mask:linear-gradient(90deg,#0000,#000 16%)}
    .shade{position:absolute;inset:0;background:linear-gradient(90deg,#0e0c30e0,#0e0c3099 48%,#0e0c3000 64%)}
    h1{position:absolute;left:58px;top:92px;line-height:1.12;text-shadow:0 0 34px #ffb84a99,0 3px 12px #0008}
    h1 span{display:block;white-space:nowrap}.a{font-size:132px;letter-spacing:.02em}.b{font-size:116px;color:#ffd873;letter-spacing:.05em}
    p{position:absolute;left:62px;top:396px;font-size:39px;line-height:1.5;text-shadow:0 2px 10px #000a}
    .url{position:absolute;left:62px;bottom:42px;font-size:28px;color:#f3e3bd;text-shadow:0 2px 10px #000a}
  </style><img class="bg" src="${scene}"><img class="scene" src="${scene}"><div class="shade"></div>
  <h1><span class="a">超 絵馬</span><span class="b">2027</span></h1>
  <p>願いごとを書いて掛けると、<br>光になって天へ昇る</p>
  <div class="url">game.chozo.net/choema-2027</div></html>`);
  await card.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]).then(() => 0));
  await card.screenshot({ path: OUT });
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(`${OUT}（${W}×${H}、${Math.round(statSync(OUT).size / 1024)} KB）`);
} finally { await browser.close(); }

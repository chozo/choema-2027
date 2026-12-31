// OGP 画像（public/ogp.png、1200×630）を作る：npm run ogp
//  1. index.html を ?debug で開き、アプリの筆で絵馬に「世界平和」と一画ずつ書いて掛ける
//  2. 願いが空に届いた場面をアプリの書き出し処理で描かせ、題名・遊び方・公開URLを重ねる
// 絵馬掛けの応援文は毎回変わらないよう、乱数を固定する。OGP_OUT=ファイル で別の場所へ試し撮りできる
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('../../tests/pw.js');
const root = new URL('../../', import.meta.url), W = 1200, H = 630;
const OUT = process.env.OGP_OUT || fileURLToPath(new URL('public/ogp.png', root));
// 手書きの一画ずつ。1文字を 100×100 の枠で書き、CELLS の [左, 上, 幅, 高さ]（板の幅を1000とする）に置く。少しずつ大きさと高さを変えて手書きらしくする
const CELLS = [[62, 412, 204, 252], [288, 398, 206, 268], [518, 410, 196, 266], [738, 400, 206, 262]];
const GLYPHS = [
  [ // 世
    [[3, 41], [50, 37], [97, 33]], [[50, 9], [51, 40], [51, 66]], [[76, 10], [76, 40], [74, 65]], [[51, 66], [74, 63]],
    [[24, 14], [25, 50], [25, 90], [60, 91], [94, 87]],
  ], [ // 界
    [[23, 8], [24, 28], [26, 49]], [[23, 8], [50, 6], [78, 4], [77, 25], [74, 46]], [[25, 28], [75, 25]], [[50, 7], [50, 46]], [[26, 48], [74, 45]],
    [[50, 48], [36, 63], [5, 78]], [[51, 48], [68, 63], [97, 74]], [[38, 66], [37, 82], [23, 98]], [[65, 64], [66, 98]],
  ], [ // 平
    [[15, 14], [50, 12], [86, 9]], [[26, 23], [36, 42]], [[75, 20], [64, 41]], [[2, 55], [50, 52], [98, 48]], [[50, 12], [51, 55], [50, 99]],
  ], [ // 和
    [[43, 5], [29, 13], [11, 18]], [[2, 36], [28, 33], [53, 29]], [[28, 14], [29, 55], [28, 97]], [[28, 37], [18, 57], [1, 73]], [[30, 40], [41, 50], [51, 61]],
    [[62, 34], [63, 56], [64, 81]], [[62, 34], [79, 32], [96, 30], [95, 55], [92, 79]], [[64, 78], [92, 75]],
  ],
];
const STROKES = GLYPHS.flatMap((g, n) => g.map(s => s.map(([x, y]) => [CELLS[n][0] + x / 100 * CELLS[n][2], CELLS[n][1] + y / 100 * CELLS[n][3]])));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } }), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => { let s = 2027; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; });
  await page.goto(new URL('index.html?debug', root).href);
  const scene = await page.evaluate(strokes => {
    const g = window.__game; g.manual(true); document.getElementById('btnStart').click(); g.step(1);
    let t = 0;
    for (const s of strokes) {
      g.touchDown(s[0][0], s[0][1], t);
      for (let i = 1; i < s.length; i++) for (let k = 1; k <= 8; k++) g.touchMove(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / 8, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / 8, t += 16);
      g.touchUp(); t += 100;
    }
    if (g.state().ops !== strokes.length) throw new Error('書けなかった線がある');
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

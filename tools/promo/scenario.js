// 告知動画の台本。つかみ（願いが空へ昇る）→ 題字 → 筆で書く → 掛ける・応援 → 光になって昇る → 絵の願い → エンドカード。
// 神聖な雰囲気にするため、弾む字幕・揺れ・早送り・擬音は使わない。曲（make-bgm.mjs）の区切りは、この台本の時刻に合わせてある。
import { STROKES } from '../ogp/sekai-heiwa.mjs';
import { SHIAWASE } from './shiawase.mjs';

export const config = {
  slug: 'choema-2027',
  url: 'https://game.chozo.net/choema-2027/',
  game: { width: 540, height: 960 },
  serveDir: 'dist',
  gamePath: '/choema-2027/',
  gameQuery: 'debug', // window.__game を使う
  calm: true, // 字幕とカードをゆっくり浮かべる（stage.js）
  music: { file: 'tools/promo/bgm.wav', volume: 0.35 }, // 静かな動画なので曲が主役。掛ける音と鈴が埋もれない大きさにする
};

// 絵の願い：初日の出と富士。[色, 太さ, 線]
const arc = (cx, cy, r, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
const FUJI = [
  ['shu', 2, arc(500, 430, 88, 180, 360)], ...[200, 235, 270, 305, 340].map(d => ['shu', 1, [...arc(500, 430, 118, d, d, 1).slice(0, 1), ...arc(500, 430, 168, d, d, 1).slice(0, 1)]]),
  ['kon', 2, [[190, 745], [300, 640], [390, 520], [430, 455]]], ['kon', 2, [[430, 455], [500, 448], [570, 455]]], ['kon', 2, [[570, 455], [610, 520], [700, 640], [810, 745]]],
  ['kon', 1, [[392, 540], [430, 575], [465, 535], [500, 580], [535, 535], [572, 575], [608, 540]]], ['kin', 1, [[150, 780], [380, 790], [620, 776], [850, 786]]],
];

export default async function scenario(p) {
  const cap = (text, o = {}) => p.caption(text, { y: .66, dur: 2, ...o });
  const veil = async (sec = .5) => { p.flash({ rise: sec, dur: sec * 2.6, strength: 1 }); await p.wait(sec); }; // 淡い光に包まれて次の場面へ

  const mark = name => console.log(`\n  ${p.time.toFixed(2)}秒 ${name}`); // 曲と合わせるための時刻

  await p.seed(2027);
  await p.eval((_, w) => {
    const d = w.document, st = d.createElement('style'), $ = id => d.getElementById(id), G = w.__game;
    st.textContent = '#head,#zoom,#tools,#placer,#btnSound,#skip,#after,#done,#toast,#title{display:none!important}'; d.head.append(st); // 景色と絵馬だけを見せる
    const dot = d.createElement('div'); // 筆先の光
    dot.style.cssText = 'position:absolute;width:90px;height:90px;margin:-45px;border-radius:50%;pointer-events:none;opacity:0;background:radial-gradient(circle,#fffbe6 0 6%,#ffd98acc 14%,#ffc45a44 38%,#0000 70%)'; $('stage').append(dot);
    G.dot = (x, y, a) => { const h = G.home(); dot.style.left = h.x + (x - 500) * h.w / 1000 + 'px'; dot.style.top = h.y + y * h.w / 1000 + 'px'; dot.style.opacity = a; };
    let clock = 0;
    G.pen = (x, y, on) => { clock += 16; if (on === 1) G.touchDown(x, y, clock); else G.touchMove(x, y, clock); };
    G.blank = () => { if (G.state().mode === 'title') { $('btnStart').click(); G.step(1); } if (G.state().mode === 'hang') $('btnBack').click(); if (G.state().hasInk) $('btnClear').click(); G.step(.01); };
    G.brush = (ink, nib) => { d.querySelector(`[data-ink=${ink}]`).click(); d.querySelector(`[data-nib="${nib}"]`).click(); };
    G.draw = strokes => strokes.forEach(([ink, nib, s]) => { G.brush(ink, nib); G.pen(s[0][0], s[0][1], 1); for (let i = 1; i < s.length; i++) for (let k = 1; k <= 8; k++) G.pen(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / 8, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / 8); G.touchUp(); });
    G.hang = t => { G.start(); G.seek(t); G.step(.001); G.audio.drain(); };
  });

  // 0〜3秒 つかみ：願いが光になって、空へ
  await p.call('blank'); await p.call('draw', SHIAWASE.map(s => ['sumi', 1, s])); await p.call('hang', 4.15);
  p.zoom(1.22, 0, { x: .5, y: .3 }); await p.wait(.1);
  p.zoom(1.06, 3.4, { x: .5, y: .2 }); cap('その願い、天まで', { dur: 2.7, size: 48 });
  await p.wait(2.9);

  // 3〜6.2秒 題字（後ろで光が溶けていく）
  p.title({ title: '超 絵馬\n2027', sub: '願いごとを書いて掛けると\n光になって天へ昇る', dur: 3.1 }); await p.wait(2.7);
  await veil();

  // 6.2〜13秒 書く
  mark('書く'); p.zoom(1, 0); await p.call('blank'); await p.call('brush', 'sumi', 1);
  p.zoom(1.1, 7, { x: .5, y: .4 }); cap('願いごとを、書く', { dur: 3.4 }); await p.wait(.5);
  const len = s => s.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - s[i][0], q[1] - s[i][1]), 0), GAP = 70; // 線と線のあいだも、筆先が動く長さとして数える
  const total = STROKES.reduce((n, s) => n + len(s) + GAP, 0), frames = Math.round(5.2 * 30);
  let k = 0, pos = 0, down = false; // k 本目の線の、pos だけ進んだ所
  const at = (s, d) => { for (let i = 1; i < s.length; i++) { const l = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); if (d <= l) return [0, 1].map(c => s[i - 1][c] + (s[i][c] - s[i - 1][c]) * d / l); d -= l; } return s.at(-1); };
  while (k < STROKES.length) {
    let rest = total / frames;
    while (rest > .01 && k < STROKES.length) {
      const s = STROKES[k], L = len(s), step = Math.min(rest, 12);
      if (!down && pos === 0) { await p.call('pen', ...s[0], 1); down = true; }
      pos += step; rest -= step;
      if (down) { const q = at(s, Math.min(pos, L)); await p.call('pen', ...q, 0); await p.call('dot', ...q, 1); }
      if (down && pos >= L) { await p.call('touchUp'); down = false; }
      if (pos >= L + GAP) { k++; pos = 0; }
    }
    await p.wait(1 / 30);
  }
  if ((await p.state()).ops_.filter(o => o.type === 'ink').length < STROKES.length) throw new Error('書けなかった線がある');
  await p.call('dot', 0, 0, 0); await p.wait(.8);

  // 13〜21.6秒 掛ける → 応援 → 光になって昇る
  mark('掛ける'); p.zoom(1, 1, { x: .5, y: .5 }); await p.call('start'); await p.wait(.3);
  cap('神社に、掛ける', { dur: 1.7 }); await p.wait(.8);
  p.zoom(1.16, 1.8, { x: .5, y: .54 }); await p.wait(.7);
  p.speed(.45, { badge: false }); await p.wait(.2); cap('まわりの絵馬も\n応援してくれる', { y: .64, dur: 2.1, size: 40 }); await p.wait(1.6); // 光り始めるところをゆっくり見せる
  p.speed(1); mark('昇る'); p.zoom(1, 2.6, { x: .5, y: .3 }); await p.wait(.6);
  cap('願いは、光になって', { dur: 2.9 }); await p.wait(3.2);
  p.cover();
  await p.wait(.9);
  await veil();

  // 21.6〜25.4秒 絵の願いも
  mark('絵の願い'); await p.call('blank'); await p.call('draw', FUJI); await p.call('hang', 4.6); await p.call('step', .001);
  p.zoom(1.14, 0, { x: .5, y: .24 }); p.zoom(1.02, 4, { x: .5, y: .24 }); cap('文字でも、絵でも', { dur: 3 }); await p.wait(3.2);
  p.flash({ rise: .5, dur: 1.4, strength: 1 }); await p.wait(.5); // 光に包まれているあいだに、次を用意する

  // エンドカード（絵馬は、アプリの書き出し「絵馬だけ」を形どおりに切り抜く）
  await p.call('blank'); await p.call('draw', STROKES.map(s => ['sumi', 1, s])); await p.call('hang', 7);
  const logo = await p.eval((_, w) => {
    const c = w.document.createElement('canvas'), x = c.getContext('2d'); c.width = 1080; c.height = 960; x.translate(0, -480); x.beginPath();
    [[540, 494], [557, 520], [562, 618], [600, 614], [624, 632], [612, 648], [1014, 804], [1014, 856], [995, 850], [995, 1427], [93, 1427], [91, 845], [66, 857], [66, 804], [468, 648], [456, 632], [480, 614], [514, 618], [522, 520]].forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); // 屋根・板・紐の輪郭
    x.clip(); x.drawImage(w.__game.renderExport('ema'), 0, 0); return c.toDataURL('image/png');
  });
  mark('エンドカード');
  p.endCard({ logo, url: 'game.chozo.net/choema-2027', title: '超 絵馬 2027', sub: 'あなたの願いも、天へ', cta: '絵馬を書く', dur: 5 });
  await p.wait(5);
}

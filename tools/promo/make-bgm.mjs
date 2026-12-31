// 告知動画の BGM を一から合成して tools/promo/bgm.wav に書き出す。外部の音源は使っていない。
// 神聖な雰囲気：笙ふうの和音・おりん・鈴・箏・笛に、広い残響。拍を刻む太鼓や低いドローンは使わない（重くしない）。
// 音はニ長調の五音（D E F# A B）を中心にし、アプリの効果音（鈴と笙）と濁らないようにする。区切りの時刻は scenario.js に合わせる。
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const SR = 44100, SEC = 33, N = SR * SEC, TAU = Math.PI * 2;
const dry = [new Float32Array(N), new Float32Array(N)], wet = [new Float32Array(N), new Float32Array(N)];
let seed = 20270101; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2147483648) - 1;
const NOTE = { C: 0, 'C#': 1, D: 2, E: 4, F: 5, 'F#': 6, G: 7, A: 9, B: 11 };
const hz = n => { const m = /^([A-G]#?)(\d)$/.exec(n); return 440 * 2 ** ((NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12); };
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function put(t0, dur, vol, pan, send, f) {
  const i0 = Math.round(t0 * SR), n = Math.floor(dur * SR), l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4);
  for (let k = 0; k < n; k++) { const i = i0 + k; if (i < 0 || i >= N) continue; const v = f(k / SR, k) * vol; dry[0][i] += v * l; dry[1][i] += v * r; wet[0][i] += v * l * send; wet[1][i] += v * r * send; }
}
// 笙ふう：ゆっくり膨らんで引く、倍音の澄んだ和音
function sho(t, dur, notes, vol = .03, attack = 1.4, release = 1.8) {
  notes.forEach((n, i) => [-1, 1].forEach(s => {
    const f = hz(n) * (1 + s * .0011), ph = Math.abs(rnd()) * TAU;
    put(t, dur + release, vol, s * (.25 + .5 * i / notes.length), .7, x => {
      const e = sm(x / attack) * (1 - sm((x - dur) / release)) * (.86 + .14 * Math.sin(TAU * .21 * x + i)); let v = 0;
      for (let h = 1; h <= 6 && h * f < 7000; h++) v += Math.sin(TAU * f * h * x + ph * h) * [1, .5, .34, .2, .1, .06][h - 1];
      return v * e;
    });
  }));
}
// おりん：長く澄んで揺れる
function orin(t, n, vol = .16, pan = 0, decay = 1) {
  const f = hz(n);
  put(t, 7, vol, pan, .8, x => (1 - Math.exp(-x * 400)) * (Math.sin(TAU * f * x) * Math.exp(-x * .62 * decay) + .6 * Math.sin(TAU * f * 1.0025 * x) * Math.exp(-x * .7 * decay) + .3 * Math.sin(TAU * f * 2.74 * x) * Math.exp(-x * 1.7) + .12 * Math.sin(TAU * f * 5.2 * x) * Math.exp(-x * 4)));
}
// 鈴：細かい高い音の重なり
function suzu(t, vol = .02, n = 16, span = .9) {
  for (let i = 0; i < n; i++) { const f = 2900 + Math.abs(rnd()) * 3600, u = i / n; put(t + u * span + Math.abs(rnd()) * .03, .7, vol * (1 - u * .6), rnd() * .7, .8, x => (Math.sin(TAU * f * x) + .5 * Math.sin(TAU * f * 1.47 * x)) * Math.exp(-x * 13) * Math.min(1, x * 900)); }
}
// 箏：はじいた弦（Karplus-Strong）
function koto(t, n, vol = .2, pan = 0) {
  const f = hz(n), len = SR / f, size = Math.floor(len), frac = len - size, buf = new Float32Array(size + 1); let lp = 0;
  for (let i = 0; i <= size; i++) { lp += (rnd() - lp) * .5; buf[i] = lp; }
  let i = 0, prev = 0; const loss = Math.pow(.001, 1 / (f * 3.6));
  put(t, 4, vol, pan, .55, x => { const a = buf[i], j = (i + 1) % (size + 1), b = buf[j], y = a * frac + b * (1 - frac); const o = (y * .62 + prev * .38) * loss; prev = y; buf[i] = o; i = j; return a * 1.7 * (1 - sm((x - 3) / 1)); });
}
// 笛：息のまじる、ゆれる音。[音, 秒] を続けて吹く
function fue(t, seq, vol = .075) {
  let ph = 0, lp = 0, f = hz(seq[0][0]); const ends = []; let s = 0; for (const q of seq) { s += q[1]; ends.push(s); }
  put(t, s + .6, vol, -.08, .8, x => {
    let i = ends.findIndex(e => x < e); if (i < 0) i = seq.length - 1; const st = i ? ends[i - 1] : 0, u = x - st;
    f += (hz(seq[i][0]) - f) * .0012; ph += f * (1 + .0055 * Math.sin(TAU * 4.8 * x) * sm((u - .35) / .7)) / SR; lp += (rnd() - lp) * .25;
    const e = sm(x / .18) * (1 - sm((x - s + .15) / .7)) * (.72 + .28 * sm(u / .3)) ;
    return (Math.sin(TAU * ph) + .28 * Math.sin(TAU * ph * 2) + .1 * Math.sin(TAU * ph * 3) + lp * .22) * e;
  });
}
// 光のつぶ：上へ昇っていく小さな音
function rise(t, notes, gap, vol = .05) { notes.forEach((n, i) => { const f = hz(n); put(t + i * gap, 2.6, vol * (.6 + .4 * i / notes.length), Math.sin(i * 1.9) * .6, .9, x => Math.sin(TAU * f * x) * Math.exp(-x * 2.4) * Math.min(1, x * 300) + .25 * Math.sin(TAU * f * 3.01 * x) * Math.exp(-x * 7)); }); }

// ---- 曲 ----（秒は動画の時刻）
const D = ['D4', 'A4', 'B4', 'E5', 'F#5'], G = ['G3', 'D4', 'A4', 'B4', 'F#5'], Bm = ['B3', 'F#4', 'A4', 'D5', 'E5'], A = ['A3', 'E4', 'B4', 'D5', 'E5'], TOP = ['D4', 'F#4', 'A4', 'D5', 'E5', 'A5'];
// 0〜3 つかみ
orin(0, 'D5', .2); sho(-.6, 3.4, TOP, .03, .9); rise(.5, ['A5', 'B5', 'D6', 'E6', 'F#6', 'A6', 'B6', 'D7'], .24, .06);
// 3〜6.2 題字
orin(3, 'A4', .17, -.2); suzu(3.05, .02); sho(3, 2.8, G, .031); fue(3.5, [['A5', 1], ['B5', .5], ['A5', .5], ['F#5', 1]], .07);
// 6.2〜13 書く：箏を静かに
sho(6.1, 3, D, .02); sho(9.3, 3.2, Bm, .021);
[['D4', 0], ['A4', .42], ['D5', .84], ['E5', 1.26], ['F#5', 1.9], ['E5', 2.5], ['B4', 2.95], ['A4', 3.4], ['B3', 3.9], ['F#4', 4.3], ['B4', 4.7], ['D5', 5.1], ['E5', 5.6], ['F#5', 6.05], ['A5', 6.4]].forEach(([n, t], i) => koto(6.45 + t, n, .27, (i % 5 - 2) * .16));
// 13〜21.6 掛ける → 応援 → 昇る
sho(12.9, 2.6, G, .026); orin(14, 'D5', .15, .15); [['B4', 14.6], ['D5', 15], ['A4', 15.5]].forEach(([n, t]) => koto(t, n, .2));
sho(15.4, 2.6, A, .032, 1.6); sho(17.6, 3.9, TOP, .042, 1.8); fue(16.4, [['E5', .8], ['F#5', .5], ['A5', 1.2], ['B5', .6], ['D6', 2]], .085);
rise(17, ['D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'E6', 'F#6', 'A6', 'B6', 'D7'], .27, .06); orin(19.6, 'A5', .1, -.3);
// 21.6〜25.4 絵の願い
sho(21.4, 3.6, Bm, .03, 1); sho(23.2, 2, G, .022, 1); rise(21.9, ['F#5', 'A5', 'B5', 'D6', 'E6', 'A6'], .33, .055); fue(22, [['F#5', .9], ['E5', .6], ['A5', 1.6]], .07); [['B3', 21.7], ['F#4', 22.1], ['D5', 22.5], ['G4', 23.4], ['B4', 23.8]].forEach(([n, t]) => koto(t, n, .18));
// 25.4〜31 エンドカード
orin(25.4, 'D5', .22); orin(25.42, 'A4', .1, -.4); suzu(25.5, .024, 22, 1.3); sho(25.1, 4, TOP, .036, 1.2, 2.4); koto(26.4, 'D4', .2, -.2); koto(26.8, 'A4', .2); koto(27.2, 'D5', .2, .2); koto(27.7, 'F#5', .18, .1); koto(28.4, 'A5', .16); orin(28.9, 'D6', .07, .3);

// ---- 残響（広いお堂の響き）：櫛形8本＋全域通過
function reverb(src, off) {
  const x = new Float32Array(N), out = new Float32Array(N); for (let i = Math.round(.028 * SR); i < N; i++) x[i] = src[i - Math.round(.028 * SR)];
  for (const d of [1687, 1801, 2053, 2251, 2399, 2617, 2797, 2999]) { const len = d + off, b = new Float32Array(len), g = Math.pow(.001, len / SR / 3.4); let j = 0, lp = 0; for (let i = 0; i < N; i++) { const y = b[j]; lp += (y - lp) * .55; b[j] = x[i] + lp * g; out[i] += y * .125; if (++j === len) j = 0; } }
  for (const d of [556, 441, 341, 225]) { const len = d + (off >> 2), b = new Float32Array(len); let j = 0; for (let i = 0; i < N; i++) { const y = b[j], v = out[i] + y * .5; out[i] = y - v * .5; b[j] = v; if (++j === len) j = 0; } }
  return out;
}
const rv = [reverb(wet[0], 0), reverb(wet[1], 37)], mix = [0, 1].map(c => dry[c].map((v, i) => v * .8 + rv[c][i] * .95));
let peak = 0; for (const m of mix) { let lo = 0, prev = 0; for (let i = 0; i < N; i++) { const y = .994 * (lo + m[i] - prev); prev = m[i]; lo = y; m[i] = y; peak = Math.max(peak, Math.abs(y)); } } // 低いにごりを削る
const out = Buffer.alloc(44 + N * 4); out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) out.writeInt16LE(Math.round(mix[c][i] / peak * .89 * 32767), 44 + i * 4 + c * 2);
const file = fileURLToPath(new URL('bgm.wav', import.meta.url)); fs.writeFileSync(file, out); console.log(`${file}（${SEC} 秒）`);

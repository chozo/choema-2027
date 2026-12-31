// 判定・計算のテスト（ブラウザ不要）。index.html の <script id="core"> を取り出して評価する
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const box = { Intl }; vm.createContext(box);
vm.runInContext(html.match(/<script id="core">([\s\S]*?)<\/script>/)[1], box);
const C = box.EmaCore, app = html.match(/<script id="app">([\s\S]*?)<\/script>/)[1];
const stroke = (pts, type = 'ink') => { const s = C.newStroke(type, 'sumi', 25); pts.forEach(p => C.addPoint(s, p[0], p[1], 16)); C.finishStroke(s); return s; };

test('単一ファイル：外部読み込み・送信がない', () => {
  assert.doesNotThrow(() => new vm.Script(app));
  assert.ok(!/<iframe\b/i.test(html)); assert.deepEqual(html.match(/<link\b[^>]*>/gi), ['<link rel="icon" href="./favicon.svg" type="image/svg+xml">'], '同じフォルダの favicon だけ'); assert.ok(!/<script[^>]+src=/i.test(html)); assert.ok(!/@import|@font-face|\burl\(/.test(html));
  assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|new Image\(/.test(html));
  assert.ok(!/<a\s+href=/i.test(html), 'リンクは createElement で作る');
  assert.deepEqual([...html.matchAll(/https?:\/\/[^'"\s]+/g)].map(m => m[0]).sort(), ['https://game.chozo.net/choema-2027/', 'https://game.chozo.net/choema-2027/', 'https://game.chozo.net/choema-2027/ogp.png', 'https://x.com/intent/post?text=']);
  assert.ok(!/ctx?\.filter\s*=/.test(html)); assert.ok(!/\/(home|Users)\//.test(html));
});
test('端末に保存するのは音の設定だけ', () => assert.deepEqual([...html.matchAll(/localStorage\.setItem\('([^']+)'/g)].map(m => m[1]), ['my-ema-sound']));
test('板の内外判定', () => {
  assert.ok(C.inside(C.INNER, 500, 500)); assert.ok(C.inside(C.INNER, 500, 80));
  for (const [x, y] of [[100, 100], [900, 100], [500, 30], [10, 500], [500, 850], [990, 500]]) assert.ok(!C.inside(C.INNER, x, y), `${x},${y}`);
  for (const [x, y] of C.INNER) assert.ok(C.inside(C.OUTER, x + (500 - x) * .01, y + (430 - y) * .01));
});
test('筆：速いほど細く、太さは基準の範囲内。払いは細くなる', () => {
  const slow = stroke(Array.from({ length: 20 }, (_, i) => [200 + i * 4, 500])), fast = stroke(Array.from({ length: 20 }, (_, i) => [100 + i * 40, 500]));
  assert.ok(slow.pts[15][2] > fast.pts[15][2]); assert.equal(fast.tail, .3); assert.equal(slow.tail, undefined);
  for (const p of [...slow.pts, ...fast.pts]) assert.ok(p[2] > 0 && p[2] <= 25 * 1.13);
});
test('板に触れない線は対象外、横切る線は対象', () => {
  assert.ok(!C.touchesBoard(stroke([[-100, 50], [-80, 90]]))); assert.ok(C.touchesBoard(stroke([[-100, 500], [1100, 500]]))); assert.ok(C.touchesBoard(stroke([[500, 500]])));
});
test('全部消すは元に戻せる・空の判定', () => {
  const ops = [stroke([[400, 400], [500, 500]])]; assert.ok(C.hasInk(ops));
  ops.push({ type: 'clear' }); assert.ok(!C.hasInk(ops)); assert.equal(C.visibleOps(ops).length, 0);
  ops.pop(); assert.ok(C.hasInk(ops)); assert.ok(!C.hasInk([stroke([[400, 400]], 'erase')]));
});
test('打った文字は板に収まり、文字が欠けない', () => {
  for (const t of ['合格', '家族みんなが元気でいられますように', 'あ'.repeat(40), '一行目\n二行目', '👨‍👩‍👧健康']) {
    const o = C.textOp(t, 'sumi'); assert.equal(o.cols.flat().join(''), t.replace(/\n/g, ''));
    const h = Math.max(...o.cols.map(c => c.length)) * o.size * 1.06, w = o.cols.length * o.size * 1.3;
    assert.ok(h <= 541 && w <= 801, t); assert.ok(o.size >= 26, `${t} ${o.size}`);
  }
  assert.equal(C.textOp('  \n ', 'sumi').cols.length, 0);
for (const t of ['家族みんなが、ずっと元気でいられますように', '志望校に合格できますように', 'ずっと、もっと、仲よくいられますように！']) {
    const c = C.textOp(t, 'sumi').cols; assert.ok(c.at(-1).length > 1, t); assert.ok(c.every(k => !/^[、。！っゃゅょ]/.test(k[0])), JSON.stringify(c)); }
});
test('応援絵馬：位置から見て必ず自分の絵馬の方向を指す（500回）', () => {
  const want = { left: '右のやつの', right: '左のやつの', up: '下のやつの', down: '上のやつの' }, seen = new Set();
  for (let s = 0; s < 500; s++) {
    const ch = C.pickCheers(C.rng(s)); let base = 0;
    for (const k of Object.keys(want)) {
      const all = ch[k].lines.join(''), S = C.SIDES[k], v = C.WORD_VEC[S.word], dx = C.USER.x - S.x, dy = C.USER.y - S.y;
      assert.ok(all.includes(want[k]) && all.includes('願い') && all.includes('叶') && all.endsWith('ように') && !all.includes('＿'));
      const ax = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; assert.equal(ax.join(), [v[0], v[1]].join());
      if (all === want[k] + '願いが叶いますように' && !ch[k].sub) base++; seen.add(all.slice(5) + ch[k].sub);
    }
    assert.ok(base >= 1); assert.equal(new Set(Object.keys(want).map(k => ch[k].lines.map(l => l.replace(/^[上下左右]/, '')).join('') + ch[k].sub)).size, 4);
  }
  assert.ok(seen.size >= 7);
});
test('配置：隣の4枚は自分の絵馬と重ならない', () => {
  const r = o => [o.x - o.w / 2, o.y, o.x + o.w / 2, o.y + o.w * .86], u = r(C.USER);
  for (const k in C.SIDES) { const a = r(C.SIDES[k]); assert.ok(a[2] <= u[0] || a[0] >= u[2] || a[3] <= u[1] || a[1] >= u[3], k); assert.ok(a[0] >= 0 && a[2] <= 540); }
  assert.equal(C.USER.x, 270);
});
test('光の明滅は緩やか（毎秒の変化が小さく、消えない）', () => {
  for (let t = C.TL.glow1; t < 40; t += 1 / 60) { const a = C.glowAt(t), b = C.glowAt(t + 1 / 60); assert.ok(Math.abs(a - b) * 60 < .3); assert.ok(a > .6 && a <= 1.001); }
});
test('願いは板の上から天へ昇り、最後に消える', () => {
  for (const bb of [{ x0: 200, y0: 300, x1: 800, y1: 700 }, { x0: 480, y0: 200, x1: 520, y1: 800 }, { x0: 490, y0: 490, x1: 510, y1: 510 }]) {
    assert.equal(C.wishAt(C.TL.rise0, bb), null); assert.equal(C.wishAt(C.TL.fade1, bb), null);
    let y = 1e9; for (let t = C.TL.rise0 + .01; t < C.TL.fade1; t += .05) { const m = C.wishAt(t, bb); assert.ok(m.y <= y + 1e-6); y = m.y; }
    const p = C.wishAt(C.TL.peak, bb); assert.ok(p.a > .99 && p.y === 80); assert.ok((bb.y1 - bb.y0) * p.s <= 129 && (bb.x1 - bb.x0) * p.s <= 331);
  }
});
test('光の粒：書いた線から出て上へ昇る。演出後も続く', () => {
  const src = [[300, 400], [700, 600]], ps = C.makeParticles(src, C.rng(3), 230, 30); assert.equal(ps.length, 260);
  for (const p of ps) { const a = C.particleAt(p, p.t0 + .01), b = C.particleAt(p, p.t0 + p.life * .6); assert.ok(b.y < a.y); assert.ok(a.y > 520); assert.equal(C.particleAt(p, p.t0 - .1), null); }
  assert.ok(ps.filter(p => C.particleAt(p, 60)).length > 5); assert.equal(C.makeParticles([], C.rng(1), 9, 9).length, 0);
});
test('共有：対応時だけ share、投稿文に願いの中身を含まない', () => {
  assert.equal(C.shareMethod({ share() {}, canShare: () => true }, {}), 'share'); assert.equal(C.shareMethod({ share() {}, canShare: () => false }, {}), 'download');
  assert.equal(C.shareMethod({}, {}), 'download'); assert.equal(C.shareMethod({ share() {}, canShare() { throw 1; } }, {}), 'download');
  assert.equal(C.pasteKey('MacIntel'), '⌘ + V'); assert.equal(C.pasteKey('Win32'), 'Ctrl + V'); assert.equal(C.pasteKey(), 'Ctrl + V');
  const u = new URL(C.xUrl()); assert.equal(u.hostname, 'x.com'); assert.equal(u.searchParams.get('text'), C.SHARE_TEXT); assert.equal(u.searchParams.get('url'), 'https://game.chozo.net/choema-2027/');
  assert.equal(C.fileName('scene', new Date(2027, 0, 2, 3, 4)), 'cho-ema-2027-scene-20270102-0304.png');
});
test('起動時はタイトル。絵馬はタイトルの位置から書く位置へ、ちょうど重なって移る', () => {
  assert.match(app, /var app = \{ mode: 'title'/); assert.match(html, /<main id="stage" class="title">/); assert.match(html, /<button class="go" id="btnStart">絵馬を書く<\/button>/);
  const pose = t => { const { x, y, w } = C.openAt(t); return [x, y, w]; }, p = o => [o.x, o.y, o.w];
  assert.deepEqual(pose(0), p(C.TITLE)); assert.deepEqual(pose(C.OPEN), p(C.WRITE)); assert.deepEqual(pose(9), p(C.WRITE)); assert.ok(C.OPEN <= .8, '待たせない');
  assert.ok(C.RAILS.includes(C.TITLE.y + C.HOOK[1] * C.TITLE.w / 1000), '紐が横木に掛かる');
  let w = 0; for (let t = 0; t <= C.OPEN; t += .02) { const o = C.openAt(t); assert.ok(o.w >= w); w = o.w; }
});

test('作品名：見える所はすべて「超 絵馬 2027」で、旧名が残っていない', () => {
  const NAME = '超 絵馬 2027'; assert.equal(html.match(/<title>(.*?)<\/title>/)[1], NAME);
  assert.deepEqual([...html.matchAll(/<h1>(.*?)<\/h1>/g)].map(m => m[1]), [NAME, NAME], 'ヘッダーとタイトル画面');
  assert.equal(C.WATERMARK, NAME + ' game.chozo.net'); assert.equal(C.SHARE_TEXT + ' ' + C.SITE, '絵馬に願いごとを書きました。 #超絵馬2027 https://game.chozo.net/choema-2027/', '投稿文');
  assert.ok(C.SHARE_TEXT.endsWith(' #超絵馬2027')); assert.ok(new URL(C.xUrl()).searchParams.get('text').includes('#超絵馬2027'));
  assert.ok(!/マイ[\s・･]*絵馬/.test(html)); // my-ema は内部の識別子（音の設定）だけ
  assert.deepEqual([...html.matchAll(/[\w/.-]*my-?ema[\w/-]*/gi)].map(m => m[0]).sort(), ['my-ema-sound', 'my-ema-sound']);
});

/* ---- 拡大 ---- */
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} / ${b}`), at = (v, u) => [v.x + (u[0] - 500) * .5 * v.z, v.y + u[1] * .5 * v.z];
const center = [(C.PORT.x0 + C.PORT.x1) / 2, (C.PORT.y0 + C.PORT.y1) / 2];
test('拡大：段は 100・150・200・300%。半端な倍率からも次の段へ', () => {
  assert.equal([...C.ZOOMS].join(), '1,1.5,2,3'); let z = 1; const up = []; for (let i = 0; i < 5; i++) up.push(z = C.nextZoom(z, 1)); assert.equal(up.join(), '1.5,2,3,3,3');
  assert.equal(C.nextZoom(1.73, 1), 2); assert.equal(C.nextZoom(1.73, -1), 1.5); assert.equal(C.nextZoom(1, -1), 1);
});
test('拡大：100% は v2 の書く位置とまったく同じで、そこへ飛ばずにつながる', () => {
  for (const v of [{ z: 1, x: -999, y: 999 }, { z: .2, x: 0, y: 0 }]) { const h = C.clampView(v); assert.equal([h.z, h.x, h.y].join(), [1, C.WRITE.x, C.WRITE.y].join()); }
  const v = C.zoomView(C.HOME, 1.001, 0, 160); near(v.x, C.HOME.x, 1); near(v.y, C.HOME.y, 1);
  assert.equal([...C.toBoard(C.HOME, 270, 168)].join(), '500,0');
});
test('拡大：指の下（中心）の板の点が、その場に留まる', () => {
  let v = C.zoomView(C.HOME, 2, ...center); const p = [200, 350], u = C.toBoard(v, ...p), w = C.zoomView(v, 2.6, ...p), q = at(w, u); near(q[0], p[0]); near(q[1], p[1]);
  const g = C.pinchStart(v, [220, 380], [320, 380]), mid = C.toBoard(v, 270, 380), n = C.pinchMove(g, [210, 390], [340, 390]), m = at(n, mid); // 間隔 100→130、中心は (275,390) へ
  near(n.z, 2 * 130 / 114); near(m[0], 275); near(m[1], 390); near(C.pinchMove(C.pinchStart(v, [220, 380], [320, 380]), [212.9, 380], [327.1, 380]).z, 2, .02); // 効き始めで倍率が飛ばない
  const g2 = C.pinchStart(v, [220, 380], [320, 380]), pan = C.pinchMove(g2, [250, 400], [358, 400]); assert.equal(pan.z, v.z, '間隔がほぼ同じなら倍率は変えず移動だけ'); assert.ok(pan.x > v.x && pan.y > v.y);
});
test('拡大：どの倍率でも板の全範囲に届き、窓から外れない', () => {
  for (const z of [1.05, 1.2, 1.5, 2, 2.4, 3]) {
    for (const u of [...C.INNER, [500, 430]]) { // その点を窓の中央へ寄せようとしたとき、窓の中に見える
      const v = C.clampView({ z, x: center[0] - (u[0] - 500) * .5 * z, y: center[1] - u[1] * .5 * z }), p = at(v, u); assert.ok(C.inPort(v, p), `${z} ${u} → ${p}`);
    }
    for (const x of [-1e5, 0, 1e5]) for (const y of [-1e5, 0, 1e5]) { const v = C.clampView({ z, x, y }), a = at(v, [0, 0]), b = at(v, [1000, 860]); // 余白は最大でも窓の2割
      assert.ok(a[0] <= 108 && b[0] >= 432 && a[1] <= C.PORT.y0 + 100 && b[1] >= C.PORT.y1 - 100, `${z} ${a} ${b}`); }
  }
});
test('拡大：窓の外へ出た線は、縁で止まる', () => {
  const v = C.clampView({ z: 2, x: 270, y: 0 }); assert.ok(!C.inPort(v, [270, 100]) && !C.inPort(v, [270, 700]) && !C.inPort(v, [-5, 300]) && C.inPort(v, [270, 300])); assert.ok(C.inPort(C.HOME, [270, 100]), '100% では制限しない');
  assert.equal([...C.edgePoint([270, 600], [290, 666])].map(Math.round).join(), '280,633'); assert.equal([...C.edgePoint([500, 300], [580, 300])].join(), '540,300');
});
test('横長の画面：絵馬がパネルに隠れず、縦画面より大きい。縦に戻すと元の値', () => {
  const keep = JSON.stringify([C.WRITE, C.TITLE, C.PORT, C.HOME]);
  for (const [w, h] of [[900, 720], [960, 760], [1280, 720], [1692, 951], [1920, 1080], [2560, 1080], [844, 390]]) {
    const S = C.setLayout(w, h), u = Math.min(w / S.w, h / S.h), s = C.WRITE.w / 1000; assert.ok(S.wide, w + 'x' + h);
    assert.ok(C.WRITE.w * u > 500 * Math.min(w / 540, h / 960) * 1.15, `${w}x${h} の板の幅`);
    assert.ok(C.WRITE.x - 526 * s >= 0 && C.WRITE.x + 526 * s <= C.PORT.x1); assert.ok(C.WRITE.y - 158 * s >= 0 && C.WRITE.y + 875 * s <= 720);
    const T = C.TITLE, t = T.w / 1000; assert.ok(T.x - 526 * t >= 0 && T.x + 526 * t <= C.PORT.x1 + 1, 'タイトルの絵馬');
    const cam = C.hangCam(); assert.ok((0 - cam.x) / cam.z >= -C.EXTRA && (S.w - cam.x) / cam.z <= C.W + C.EXTRA, '景色が画面の端まである');
    const tc = C.titleCam(); assert.ok(-tc.x / tc.z >= -C.EXTRA && (S.w - tc.x) / tc.z <= C.W + C.EXTRA && -tc.y / tc.z >= 0 && (720 - tc.y) / tc.z <= C.H, 'タイトルの景色');
    for (const z of [1.5, 2, 3]) for (const [bx, by] of C.OUTER) { // 拡大しても、板のどの角も窓の中へ寄せられる
      const k = s * z, v = C.clampView({ z, x: (C.PORT.x0 + C.PORT.x1) / 2 - (bx - 500) * k, y: 360 - by * k }), px = v.x + (bx - 500) * k, py = v.y + by * k;
      assert.ok(px >= C.PORT.x0 && px <= C.PORT.x1 && py >= C.PORT.y0 && py <= C.PORT.y1, `${w}x${h} ${z}倍 ${bx},${by}`);
    }
  }
  for (const [w, h] of [[390, 844], [360, 640], [768, 1024], [1000, 1000]]) assert.ok(!C.setLayout(w, h).wide);
  assert.equal(JSON.stringify([C.WRITE, C.TITLE, C.PORT, C.HOME]), keep);
});

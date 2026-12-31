// 画面テスト：タイトルから入り、本物のマウス／タッチ操作で書く → 掛ける → 書き出す。画像は screenshots/ へ
// 公開用の dist/choema-2027/ を開く（npm run test:screen が先にビルドする）
'use strict';
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url'), { chromium } = require('./pw');
const root = path.join(__dirname, '..'), OUT = path.join(root, 'screenshots'), URL0 = pathToFileURL(path.join(root, 'dist/choema-2027/index.html')).href;
fs.mkdirSync(OUT, { recursive: true });
const NAME = '超 絵馬 2027', CSS = '*{transition:none!important}';
let ng = 0; const check = (n, ok, x = '') => { if (!ok) ng++; console.log((ok ? '  ok  ' : '  NG  ') + n + (x !== '' ? '  (' + x + ')' : '')); };
const seg = (...p) => p; // 「大吉」と朱の丸・金の線を、人の手のような折れ線で書く
const DAI = [seg([170, 420], [270, 408], [400, 396]), seg([290, 300], [286, 400], [250, 520], [160, 640]), seg([290, 410], [330, 510], [420, 630])];
const KICHI = [seg([580, 350], [700, 342], [830, 334]), seg([704, 270], [704, 350], [704, 440]), seg([620, 446], [700, 440], [795, 434]), seg([630, 520], [634, 580], [642, 650]), seg([632, 520], [710, 512], [790, 510], [784, 580], [774, 645]), seg([645, 640], [710, 636], [772, 632])];
const HEART = [Array.from({ length: 30 }, (_, i) => { const a = i / 29 * Math.PI * 2; return [500 + 52 * Math.pow(Math.sin(a), 3), 735 - 3.3 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; })];

const snap = (n, p) => p.screenshot({ path: path.join(OUT, n + '.png') });
const near = (a, b, e) => Math.abs(a - b) <= e;
const opened = (p, sel) => p.evaluate(sel => { let h = ''; const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { h = this.href + ' ' + this.target; }; document.querySelector(sel).click(); HTMLAnchorElement.prototype.click = o; return h; }, sel), isX = h => h.startsWith('https://x.com/intent/post?text=') && h.endsWith('_blank');
const atOn = async (x, y, p) => { const b = await p.locator('#cv').boundingBox(), h = await p.evaluate(() => window.__game.home()), k = b.width / h.sw; return [b.x + (h.x + (x - 500) * h.w / 1000) * k, b.y + (h.y + y * h.w / 1000) * k]; };
const dragOn = async (pts, p, steps = 7) => { const q = []; for (const a of pts) q.push(await atOn(a[0], a[1], p)); await p.mouse.move(...q[0]); await p.mouse.down(); for (let i = 1; i < q.length; i++) await p.mouse.move(...q[i], { steps }); await p.mouse.up(); };
(async () => {
  const br = await chromium.launch(), only = process.argv[2]; // 例: node tests/screens.js export
  const open = async (part, enter = true) => {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true });
  const page = await ctx.newPage(), errs = [], reqs = []; page.setDefaultTimeout(10000); // 失敗したら早く止まる
  page.on('pageerror', e => errs.push(String(e))); page.on('console', m => m.type() === 'error' && errs.push(m.text())); page.on('request', r => /^https?:/.test(r.url()) && reqs.push(r.url()));
  await page.goto(URL0 + '?debug'); await page.evaluate(() => window.__game.manual(true));
  const st = () => page.evaluate(() => window.__game.state()), step = () => page.evaluate(() => window.__game.step(0));
  await page.addStyleTag({ content: CSS }); // CSS の切り替えを待たずに撮る
  if (enter) { await page.click('#btnStart'); await page.evaluate(() => window.__game.step(1)); } // タイトルから書く画面へ
  const shot = n => snap(n, page);
  const at = (x, y) => atOn(x, y, page), drag = pts => dragOn(pts, page, part === '書く' ? 7 : 3); // 書き味を見るのは「書く」だけなので、ほかの準備は軽く
  const alpha = (x, y) => page.evaluate(([x, y]) => window.__game.inkCanvas.getContext('2d').getImageData(x, y, 1, 1).data[3], [x, y]);
  const hash = () => page.evaluate(() => { const d = window.__game.inkCanvas.getContext('2d').getImageData(0, 0, 1000, 860).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i]; return n; });

  const letters = async () => { for (const s of [...DAI, ...KICHI]) await drag(s); };
  const colors = async () => { await page.click('[data-ink=shu]'); await page.click('[data-nib="0"]'); for (const s of HEART) await drag(s);
    await page.click('[data-ink=kin]'); await page.click('[data-nib="1"]'); await drag([[90, 790], [350, 805], [650, 780], [910, 795]]); };
  const close = async () => { check(part + '：エラーなし', !errs.length, errs.join('|')); check(part + '：外部通信なし', !reqs.length, reqs.join('|')); await ctx.close(); };
  return { ctx, page, st, step, shot, at, drag, alpha, hash, letters, colors, close };
  };

  const title = async () => {
  const { page, st, step, shot, drag, alpha, hash, close } = await open('タイトル', false); await step(); await shot('00_title'); await shot('25_title_new');
  const vis = id => page.locator(id).isVisible();
  check('起動直後はタイトル画面', (await st()).mode === 'title' && await vis('#title h1') && await vis('#btnStart')); check('タイトル画面とタブの作品名', await page.innerText('#title h1') === NAME && await page.title() === NAME, await page.innerText('#title h1')); check('書く道具は出ていない', !await vis('#tools') && !await vis('#btnHang') && !await vis('#head'));
  await drag([[200, 300], [500, 500], [800, 400]]); check('タイトルでは描けない', (await st()).ops === 0 && await hash() === 0 && (await st()).mode === 'title');
  await page.click('#btnSound'); check('タイトルで音 OFF', !(await st()).sound); await page.click('#btnSound'); check('タイトルで音 ON', (await st()).sound);
  const box = await page.locator('#btnStart').boundingBox(); check('「絵馬を書く」は幅8割・高さ44px以上', box.width >= 390 * .8 && box.height >= 44, Math.round(box.width) + '×' + Math.round(box.height));
  await page.click('#btnStart'); check('押すと書く画面へ移り始める', (await st()).mode === 'write' && (await st()).opening);
  for (let i = 0; i < 3; i++) await page.mouse.click(box.x + box.width * .85, box.y + box.height / 2); check('連打しても道具に当たらない', !await vis('#typer') && (await st()).ops === 0);
  await page.evaluate(() => window.__game.step(.27)); await shot('00_title_to_write');
  await page.evaluate(() => window.__game.step(.4)); check('移り終わると道具が使え、タイトルは消える', !(await st()).opening && await vis('#btnHang') && await vis('#head') && !await vis('#title') && !await vis('#btnStart')); await shot('00_title_after');
  await drag([[200, 400], [500, 420], [800, 400]]); check('移ったあと、実際に書ける', (await st()).ops === 1 && await alpha(500, 416) > 200);
  await close();
  // 移る途中で書き始めても、書いた線が失われない
  const q = await open('移る途中', false); await q.page.click('#btnStart'); await q.page.evaluate(() => window.__game.step(.1)); await q.drag([[200, 400], [500, 420], [800, 400]]);
  check('移る途中で書き始めても書ける', !(await q.st()).opening && (await q.st()).ops === 1 && await q.alpha(500, 416) > 200); await q.close();
  // 手動の時計を使わず、実時間とキーボードで
  const c3 = await br.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }), p3 = await c3.newPage(); await p3.goto(URL0 + '?debug'); await p3.focus('#btnStart'); await p3.keyboard.press('Enter');
  await p3.waitForFunction(() => { const s = window.__game.state(); return s.mode === 'write' && !s.opening; }, null, { timeout: 20000 }); check('実時間・Enter キー・動きを減らす設定でも移る', true); await c3.close();
  };
  const write = async () => {
  const { ctx, page, st, step, shot, at, drag, alpha, hash, letters, colors, close } = await open('書く'); await step(); await shot('01_write_empty'); await shot('26_write_new_title'); check('書く画面の見出しの作品名', await page.isVisible('#head h1') && await page.innerText('#head h1') === NAME);
  await page.click('#btnHang'); check('何も書いていないと掛けられず、案内が出る', (await st()).mode === 'write' && await page.locator('#toast.show').count() === 1);
  await letters();
  check('マウスで9本書けた', (await st()).ops === 9); check('書いた場所に墨が乗った', await alpha(704, 390) > 200);
  await colors();
  const before = await hash(); await page.evaluate(() => window.__game.redraw()); const again = await hash(); check('描き直しても書いた時と同じ形', Math.abs(before - again) / before < .001, before + ' / ' + again);
  await page.click('[data-ink=midori]'); await page.click('[data-nib="2"]'); await drag([[-30, 300], [150, 330], [-30, 420]]); await drag([[300, 40], [520, 130], [760, 60]]);
  await step(); await shot('02_clip'); check('板の外・縁には乗らない', await alpha(8, 340) === 0 && await alpha(330, 60) === 0 && await alpha(60, 320) > 0);
  await page.click('#eraser'); await drag([[60, 250], [70, 330], [60, 430]]); check('消しゴムで消える', await alpha(62, 320) === 0);
  await page.click('#btnUndo'); check('元に戻すで復活', await alpha(60, 320) > 0); await page.click('#btnUndo'); await page.click('#btnUndo');
  const n = (await st()).ops, h0 = await hash(); await page.click('#btnClear'); check('全部消す', await hash() === 0); await page.click('#btnUndo'); check('全部消すも元に戻せる', await hash() === h0 && (await st()).ops === n);
  await drag([[-30, 20], [60, 30]]); check('板に触れない線は履歴に残らない', (await st()).ops === n);
  // 指（タッチ）
  const cdp = await ctx.newCDPSession(page), T = async (type, x, y) => { const p = x == null ? [] : [{ x: (await at(x, y))[0], y: (await at(x, y))[1], id: 1 }]; await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p }); };
  await page.click('[data-ink=kon]'); await T('touchStart', 120, 300); for (let i = 1; i < 12; i++) await T('touchMove', 120 + i * 6, 300 + i * 2); await T('touchEnd');
  check('指のスワイプでも1本書けた', (await st()).ops === n + 1); check('指で動かしてもページは動かない', await page.evaluate(() => scrollY === 0)); await page.click('#btnUndo');
  await page.evaluate(() => { document.querySelector('#toast').classList.remove('show'); window.__game.redraw(); }); await step(); await shot('03_write_done');
  // 打つ
  await page.click('[data-ink=sumi]'); await page.click('#btnClear'); await page.click('#btnType'); await page.fill('#typed', '家族みんなが、ずっと元気でいられますように'); await shot('04_type_input'); await page.click('#tyOk'); await step(); await shot('05_type_place');
  await drag([[500, 500], [540, 520]]); await page.click('#plOk'); check('打った文字が1つの操作として入る', (await st()).ops === n + 2 && await hash() > 0);
  await page.click('#btnUndo'); await page.click('#btnUndo'); check('打つ前の絵に戻る', await hash() === h0);

  await close();
  };
  const zoom = async () => {
  const { ctx, page, st, step, shot, alpha, hash, close } = await open('拡大'), S = 390 / 540, view = async () => (await st()).view;
  const box = await page.locator('#cv').boundingBox(), px = (x, y) => [box.x + x * S, box.y + y * S]; // 画面（540×960 の単位）→ 実際の位置
  const on = async (x, y) => { const v = await view(); return px(v.x + (x - 500) * .5 * v.z, v.y + y * .5 * v.z); }; // 板の点 → いま映っている位置
  const line = async pts => { const q = []; for (const a of pts) q.push(await on(...a)); await page.mouse.move(...q[0]); await page.mouse.down(); for (const a of q.slice(1)) await page.mouse.move(...a, { steps: 12 }); await page.mouse.up(); };
  const swipe = async (a, b) => { await page.mouse.move(...px(...a)); await page.mouse.down(); await page.mouse.move(...px(...b), { steps: 6 }); await page.mouse.up(); };
  const rate = () => page.textContent('#rate');
  const cdp = await ctx.newCDPSession(page), T = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map((q, i) => ({ x: px(...q)[0], y: px(...q)[1], id: q[2] ?? i + 1 })) });
  // 画面・書き出し画像の明るさ。pose = その絵の中での板の位置。線の上と、線から外れた所を比べる
  const dark = (pose, exp) => page.evaluate(([P, exp, on, off]) => {
    const g = window.__game, src = exp ? g.renderExport(exp) : document.querySelector('#cv'), c = src.getContext('2d'), k = src.width / 540;
    const lum = (x, y) => { const d = c.getImageData(Math.round((P.x + (x - 500) * P.w / 1000) * k), Math.round((P.y + y * P.w / 1000) * k), 1, 1).data; return d[0] * .3 + d[1] * .6 + d[2] * .1; }, med = a => a.map(p => lum(...p)).sort((a, b) => a - b)[a.length >> 1];
    return [med(on), med(off)].map(Math.round); }, [pose, exp, ON, OFF]);
  const ON = [], OFF = []; for (let x = 630; x <= 870; x += 20) { ON.push([x, 700]); OFF.push([x, 650], [x, 750]); }
  const okDark = d => d[0] < d[1] - 60;

  await step(); await shot('17_zoom_100');
  check('最初は100%。縮小は押せず、「動かす」は出ない', await rate() === '100%' && await page.isDisabled('#btnOut') && !await page.isVisible('#btnMove'));
  const seen = []; for (let i = 0; i < 3; i++) { await page.click('#btnIn'); seen.push(await rate() + '=' + (await view()).z); } check('＋で段階的に拡大', seen.join() === '150%=1.5,200%=2,300%=3' && await page.isDisabled('#btnIn'), seen.join());
  await page.click('#btnOut'); check('−で1段もどる', await rate() === '200%'); await page.click('#btnWhole'); check('「全体を見る」で100%に戻る', await rate() === '100%' && (await view()).x === 270 && (await view()).y === 168);
  const small = await page.evaluate(() => { document.querySelector('#zoomed').classList.remove('gone'); const r = [...document.querySelectorAll('#zoom button')].map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }); document.querySelector('#zoomed').classList.add('gone'); return Math.min(...r); }); check('拡大のボタンは44px以上', small >= 44, small.toFixed(1));
  check('窓の下端と道具の上端が合っている', await page.evaluate(() => { const s = document.querySelector('#stage').getBoundingClientRect(); return Math.abs((document.querySelector('#tools').getBoundingClientRect().top - s.top) / s.width * 540 - EmaCore.PORT.y1) < 3; }));

  // 200%で、1本指（マウス）は書く。「動かす」の間だけ移動
  await page.click('#btnIn'); await page.click('#btnIn'); await page.click('#btnMove'); const v0 = await view(); await swipe([400, 500], [200, 380]); const v1 = await view();
  check('「動かす」中は1本指で移動し、線は書かれない', (await st()).ops === 0 && await hash() === 0 && near(v1.x - v0.x, -200, 2) && near(v1.y - v0.y, -120, 2)); await step(); await shot('18_zoom_200');
  await page.click('[data-nib="1"]'); check('筆を選ぶと、書くほうに戻る', !(await st()).hand); await line([[600, 700], [900, 700]]);
  const s1 = await st(), P = s1.ops_[0].pts; check('200%で書いた線が、板の座標で正しい', s1.ops === 1 && near(P[0][0], 600, 2) && P.every(p => near(p[1], 700, 2)) && near(P.at(-1)[0], 900, 4), `${P[0].map(Math.round)} → ${P.at(-1).map(Math.round)}`);
  const thick = () => page.evaluate(() => { const d = window.__game.inkCanvas.getContext('2d').getImageData(700, 600, 1, 200).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] / 255; return n; }), t2 = await thick();
  await line([[640, 560], [700, 500], [760, 560], [700, 610], [640, 560]]); await step(); await shot('19_zoom_200_drawn'); await page.click('#btnUndo'); check('拡大中の「元に戻す」', (await st()).ops === 1 && await rate() === '200%' && await alpha(700, 500) === 0);
  await page.click('#eraser'); await line([[700, 640], [700, 760]]); check('拡大中の消しゴム', await alpha(700, 700) === 0 && await alpha(800, 700) > 200); await page.click('#btnUndo'); check('消しゴムも戻せる', await alpha(700, 700) > 200); await page.click('[data-nib="1"]');
  // 端とクリップ
  await page.click('#btnIn'); await page.click('#btnMove');
  const bring = async u => { for (let i = 0; i < 8; i++) { const v = await view(), d = [270 - v.x - (u[0] - 500) * .5 * v.z, 392 - v.y - u[1] * .5 * v.z].map(k => Math.max(-200, Math.min(200, k))); if (Math.hypot(...d) < 3) break; await swipe([270 - d[0] / 2, 392 - d[1] / 2], [270 + d[0] / 2, 392 + d[1] / 2]); } }; // なぞって u を窓の中央へ寄せる
  for (const [name, u] of [['左上', [40, 270]], ['頂点', [500, 80]], ['左下', [40, 820]], ['右下', [960, 820]]]) {
    await bring(u); const v = await view(), p = [v.x + (u[0] - 500) * .5 * v.z, v.y + u[1] * .5 * v.z]; check('300%で板の端まで届く：' + name, p[0] > 0 && p[0] < 540 && p[1] > 152 && p[1] < 633, p.map(Math.round).join());
  }
  for (let i = 0; i < 3; i++) await swipe([500, 600], [40, 180]); const w0 = await view(); await swipe([500, 600], [40, 180]); check('端より先へは動かない', (await view()).x === w0.x && (await view()).y === w0.y);
  await page.click('[data-nib="2"]'); await line([[900, 780], [985, 780], [985, 850], [900, 850]]); await step(); await shot('21_zoom_300_edge'); check('端でも書け、板の外には乗らない', await alpha(940, 780) > 200 && await alpha(985, 800) === 0 && await alpha(940, 845) === 0); await page.click('#btnUndo');
  await page.click('[data-nib="1"]'); // 窓の外（帯・道具の下）では見えない線を書かない
  await page.click('#btnMove'); await bring([500, 430]); await page.click('[data-nib="1"]');
  { const v = await view(), n = (await st()).ops; await page.mouse.move(...px(270, 580)); await page.mouse.down(); await page.mouse.move(...px(270, 760), { steps: 8 }); await page.mouse.up(); const s = await st(), low = Math.max(...s.ops_.at(-1).pts.map(p => p[1])), lim = (633 - v.y) / .5 / v.z; check('道具の下に隠れた所へは線が伸びない', s.ops === n + 1 && low <= lim + .1 && low > lim - 6, low.toFixed(1) + ' / ' + lim.toFixed(1)); await page.click('#btnUndo');
    await swipe([270, 77], [240, 70]); check('上の帯からは書き始めない', (await st()).ops === n); }

  // 100%・掛けたあと・書き出し
  await page.click('#btnWhole'); await step(); await shot('20_zoom_back_100'); let d = await dark({ x: 270, y: 168, w: 500 }); check('100%に戻しても同じ位置に見える', okDark(d), d.join(' < ')); const h2 = await hash();
  await page.evaluate(() => window.__game.redraw()); check('描き直しても同じ形', near(await hash() / h2, 1, .001)); await line([[600, 700], [900, 700]]); await page.click('#btnUndo');
  await page.click('#btnClear'); await line([[600, 700], [900, 700]]); const t1 = await thick(); check('同じ筆なら、板の上の太さは100%でも200%でもほぼ同じ', near(t2 / t1, 1, .3), t1.toFixed(1) + ' / ' + t2.toFixed(1)); await page.click('#btnUndo'); await page.click('#btnUndo');
  await page.click('#btnIn'); await page.click('#btnIn'); await page.click('#btnHang'); let s = await st(); check('掛けると拡大は解除され、ボタンも消える', s.mode === 'hang' && s.view.z === 1 && !await page.isVisible('#zoom'));
  await page.evaluate(() => window.__game.seek(1)); d = await dark({ x: 270, y: 446, w: 216 }); check('掛けた絵馬でも同じ位置', okDark(d), d.join(' < ')); await shot('22_zoom_hung');
  d = await dark({ x: 270, y: 446, w: 216 }, 'scene'); check('書き出し（景色）でも同じ位置', okDark(d), d.join(' < ')); d = await dark({ x: 270, y: 320, w: 450 }, 'ema'); check('書き出し（絵馬だけ）でも同じ位置', okDark(d), d.join(' < '));
  await page.click('#skip'); await page.click('#btnBack'); check('書き直すは100%から', await rate() === '100%' && (await st()).ops === 1);

  // 2本指
  const n = (await st()).ops, h = await hash(), u0 = [500, (400 - 168) / .5];
  await T('touchStart', [230, 400]); await T('touchMove', [236, 404]); await T('touchMove', [244, 410]); check('（1本目の指で書きかけている）', (await st()).live && await hash() !== h);
  await T('touchStart', [220, 400], [320, 400]); check('2本目が触れたら、書きかけは消える', !(await st()).live && await hash() === h);
  for (let i = 1; i <= 10; i++) await T('touchMove', [220 - i * 8, 400], [320 + i * 8, 400]); let v = await view(), y = v.y + u0[1] * .5 * v.z; check('ピンチアウトで拡大、中心は指の間に留まる', v.z > 1.8 && near(v.x, 270, 3) && near(y, 400, 3), await rate() + ` 中心のずれ ${(v.x - 270).toFixed(1)}, ${(y - 400).toFixed(1)}`);
  for (let i = 1; i <= 8; i++) await T('touchMove', [140 + i * 5, 400 - i * 6], [400 + i * 5, 400 - i * 6]); const w = await view(); check('2本指でそのまま移動（倍率は変わらない）', near(w.z, v.z, .01) && near(w.x - v.x, 40, 2) && near(w.y - v.y, -48, 2));
  await T('touchEnd', [180, 352]); await T('touchMove', [260, 300]); await T('touchMove', [300, 450]); check('1本だけ残った指では書かれない', !(await st()).live); await T('touchEnd');
  check('ピンチの間、線は増えていない', (await st()).ops === n && await hash() === h);
  await T('touchStart', [200, 300]); await T('touchMove', [240, 320]); await T('touchMove', [280, 330]); await T('touchEnd'); check('指を全部離したあとは、また1本指で書ける', (await st()).ops === n + 1); await page.click('#btnUndo');
  await T('touchStart', [120, 400], [420, 400]); for (let i = 1; i <= 10; i++) await T('touchMove', [120 + i * 13, 400], [420 - i * 13, 400]); await T('touchEnd'); check('ピンチインで縮小し、100%で止まる', (await view()).z === 1 && await rate() === '100%' && (await st()).ops === n);

  // 文字を打つ
  await page.click('#btnIn'); await page.click('#btnIn'); await page.click('#btnType'); await page.fill('#typed', '家内安全'); await page.click('#tyOk'); check('文字を置くときは全体表示になる', await rate() === '100%');
  await page.click('#btnIn'); const a0 = (await st()).placing, c0 = await on(...a0); await page.mouse.move(...c0); await page.mouse.down(); await page.mouse.move(c0[0] - 60 * S, c0[1], { steps: 5 }); await page.mouse.up(); const a1 = (await st()).placing; check('拡大中も、文字は指についてくる', near(a1[0] - a0[0], -80, 2) && near(a1[1], a0[1], 1), a1.map(Math.round).join()); await step(); await shot('23_zoom_text');
  await T('touchStart', [270, 400]); await T('touchMove', [290, 420]); await T('touchStart', [220, 400], [320, 400]); await T('touchMove', [180, 400], [360, 400]); await T('touchEnd'); check('文字を置く間のピンチでは、文字は動かない', (await st()).placing.join() === a1.join() && (await view()).z > 1.5);
  await page.click('#plOk'); s = await st(); check('拡大したまま置いた文字が、その位置に入る', s.ops === n + 1 && s.ops_.at(-1).x === a1[0] && await hash() > h); await page.click('#btnUndo'); check('文字も元に戻せる', await hash() === h); await page.click('#btnWhole');

  // PC のホイール
  const wheel = async (x, y, ctrl) => { const c = await page.evaluate(() => window.__wheels); if (ctrl) await page.keyboard.down('Control'); await page.mouse.wheel(x, y); await page.waitForFunction(c => window.__wheels > c, c, { timeout: 5000 }); if (ctrl) await page.keyboard.up('Control'); }; // 届くのを待ってから確かめる
  await page.evaluate(() => { window.__wheels = 0; window.addEventListener('wheel', e => { window.__wheels++; window.__delta = [e.deltaX, e.deltaY]; }); });
  await page.mouse.move(...px(200, 350)); const uw = [(200 - 270) / .5 + 500, (350 - 168) / .5]; await wheel(0, 100); check('100%のホイールだけでは何も起きない', (await view()).z === 1);
  for (let i = 0; i < 3; i++) await wheel(0, -100, true); v = await view(); const q = [v.x + (uw[0] - 500) * .5 * v.z, v.y + uw[1] * .5 * v.z]; check('Ctrl+ホイールで、カーソルの位置を中心に拡大', v.z > 1.9 && near(q[0], 200, 2) && near(q[1], 350, 2), await rate());
  await wheel(30, 40); const dl = await page.evaluate(() => window.__delta); check('拡大中はホイールで移動', dl[0] > 0 && dl[1] > 0 && near((await view()).x - v.x, -dl[0], 1) && near((await view()).y - v.y, -dl[1], 1), '届いた移動量 ' + dl); for (let i = 0; i < 6; i++) await wheel(0, 100, true); check('Ctrl+ホイールで100%まで戻る', (await view()).z === 1 && (await st()).ops === n);
  await close();
  };
  const hang = async () => {
  const { page, st, shot, hash, letters, colors, close } = await open('掛ける'); await letters(); await colors(); const h0 = await hash();
  await page.click('#btnHang'); let s = await st(); check('掛けた', s.mode === 'hang' && s.particles === 260, s.points + ' 点から発光');
  check('4枚の向き', s.cheers.left.lines.join('').includes('右のやつ') && s.cheers.right.lines.join('').includes('左のやつ') && s.cheers.up.lines.join('').includes('下のやつ') && s.cheers.down.lines.join('').includes('上のやつ'));
  for (const [t, name] of [[.45, '06_fly'], [1.3, '07_hung'], [2.4, '08_glow'], [3.9, '09_rise'], [5.0, '10_rise2'], [7.0, '11_peak'], [8.6, '12_fade']]) { await page.evaluate(t => window.__game.seek(t), t); await shot(name); }
  await page.evaluate(() => { for (let i = 0; i < 40; i++) window.__game.step(.05); }); s = await st(); check('時間を進めると終わり、共有ボタンが出る', s.done); check('ボタンが下の応援絵馬に被らない', await page.evaluate(() => { const c = document.querySelector('#cv').getBoundingClientRect(); return (document.querySelector('#btnShare').getBoundingClientRect().top - c.top) / c.height * 960; }) >= 798); await shot('13_after');

  await page.click('#btnReplay'); check('もう一度見る', !(await st()).done); await page.click('#skip'); check('演出をとばす', (await st()).done);
  await page.click('#btnBack'); check('書き直す：書いたものは残る', (await st()).mode === 'write' && await hash() === h0);
  await page.click('#btnSound'); check('音 OFF', !(await st()).sound); await close();
  };
  const exporting = async () => {
  const { page, shot, letters, colors, close } = await open('書き出し'); await letters(); await colors(); await page.click('#btnHang'); await page.click('#skip');
  await page.click('#btnShare');
  for (const [b, name, re] of [['#pkScene', 'export_scene', /^cho-ema-2027-scene-/], ['#pkEma', 'export_ema', /^cho-ema-2027-ema-/]]) {
    await page.click(b); await page.waitForFunction(() => !document.querySelector('#shSave').disabled && document.querySelector('#shot').naturalWidth > 0); await shot('14_sheet_' + name);
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#shSave')]), f = path.join(OUT, name + '.png'); await d.saveAs(f); const buf = fs.readFileSync(f);
    check(name + ' は 1080×1920 の PNG', buf.readUInt32BE(16) === 1080 && buf.readUInt32BE(20) === 1920 && re.test(d.suggestedFilename()), Math.round(buf.length / 1024) + 'KB ' + d.suggestedFilename());
  }
  // スマホ：「SNSに投稿」で、画像・文章・URL を付けて共有の一覧を開く。閉じたら案内だけ。共有できないブラウザでは「Xに投稿」になり、コピーか保存に切り替える
  const reopen = async ok => { await page.click('#shClose'); await page.evaluate(ok => { Object.defineProperty(navigator, 'canShare', { value: () => ok, configurable: true }); }, ok); await page.click('#btnShare'); await page.click('#pkEma'); await page.waitForFunction(() => !document.querySelector('#shPost').disabled); };
  await page.evaluate(() => { window.__sh = []; Object.defineProperty(navigator, 'share', { configurable: true, value: d => { window.__sh.push({ n: d.files.length, type: d.files[0].type, size: d.files[0].size, name: d.files[0].name, text: d.text, active: navigator.userActivation.isActive }); return window.__fail ? Promise.reject(new DOMException('x', window.__fail)) : Promise.resolve(); } }); });
  await reopen(true); check('スマホ：ボタンは「SNSに投稿」「画像を保存」「とじる」', await page.innerText('#shPost') === 'SNSに投稿' && !await page.locator('#shOther').isVisible() && await page.locator('#shSave').isVisible()); await shot('41_sns_phone');
  await page.click('#shPost'); const [g] = await page.evaluate(() => window.__sh); check('SNSに投稿：選んだ画像を付けて共有を開く', !!g && g.n === 1 && g.type === 'image/png' && g.size > 1e5 && /^cho-ema-2027-ema-/.test(g.name) && g.active, g && g.name); check('SNSに投稿：文章とURLも渡す', !!g && g.text.includes('#超絵馬2027') && g.text.includes('https://game.chozo.net/choema-2027/'));
  await page.evaluate(() => { window.__fail = 'AbortError'; }); await page.click('#shPost'); await page.waitForSelector('#toast.show'); check('SNSに投稿：閉じただけなら画面は変わらない', !await page.locator('#xguide').isVisible() && /一覧にない/.test(await page.innerText('#toast')));
  await page.evaluate(() => { navigator.clipboard.write = async i => { window.__clip = i[0].types[0]; }; }); await reopen(false); check('共有できないスマホでは「Xに投稿」', await page.innerText('#shPost') === 'Xに投稿'); await page.click('#shPost'); await page.waitForSelector('#xguide:not(.gone)'); check('共有できないスマホ：コピーして案内', await page.evaluate(() => window.__clip) === 'image/png' && /長押し/.test(await page.innerText('#xHow'))); await shot('42_x_phone_guide'); check('X投稿リンク（スマホ）', isX(await opened(page, '#xOpen'))); await page.click('#xBack');
  await page.click('#shClose'); await close();
  };
  const size = async ([w, h, name]) => {
    const c2 = await br.newContext({ viewport: { width: w, height: h } }), p = await c2.newPage(); await p.goto(URL0 + '?debug'); await p.addStyleTag({ content: CSS }); await snap('00_title_' + name, p); const over = await p.evaluate(() => [...document.querySelectorAll('#title h1,#title p,#btnStart')].some(b => { const g = document.createRange(); g.selectNodeContents(b); const r = b.id ? b.getBoundingClientRect() : g.getBoundingClientRect(), s = document.querySelector('#stage').getBoundingClientRect(); return r.left < s.left - .5 || r.right > s.right + .5 || r.bottom > s.bottom + .5 || b.scrollWidth > b.clientWidth + 1; })); check(`${w}×${h} でタイトルが切れない`, !over);
    await p.click('#btnStart'); await p.waitForFunction(() => !window.__game.state().opening, null, { timeout: 20000 }); for (const s of [...DAI, ...KICHI]) await dragOn(s, p); await snap('15_write_' + name, p);
    const cut = await p.evaluate(() => [...document.querySelectorAll('#tools button')].filter(b => { const r = b.getBoundingClientRect(); return r.bottom > innerHeight + .5 || r.right > innerWidth + .5 || r.left < 0 || b.scrollWidth > b.clientWidth + 1; }).map(b => b.textContent)); check(`${w}×${h} でボタンが切れない`, !cut.length, cut.join());
    await p.click('#btnIn'); await p.click('#btnIn'); await p.waitForTimeout(400); await snap('24_zoom_' + name, p);
    const bad = await p.evaluate(() => { const s = document.querySelector('#stage').getBoundingClientRect(), a = [...document.querySelectorAll('#zoom button,#rate,#head h1,#lead,#btnSound')].map(b => { let r = b.getBoundingClientRect(); if (b.closest('#head')) { const g = document.createRange(); g.selectNodeContents(b); r = g.getBoundingClientRect(); } return { t: b.id || b.tagName, l: r.left, r: r.right, u: r.top, d: r.bottom, over: b.tagName === 'BUTTON' && b.scrollWidth > b.clientWidth + 1 }; });
      return a.filter((x, i) => x.over || x.l < s.left - .5 || x.r > s.right + .5 || a.some((y, j) => j > i && x.l < y.r - 1 && y.l < x.r - 1 && x.u < y.d - 1 && y.u < x.d - 1)).map(x => x.t); }); check(`${w}×${h} で拡大のボタンが切れず、題字と重ならない`, !bad.length, bad.join()); await p.click('#btnWhole');
    if (name === 'pc') { await p.click('#btnHang'); await p.waitForFunction(() => window.__game.state().done, null, { timeout: 50000 }); check('実時間でも最後まで進む', true, '音: ' + (await p.evaluate(() => window.__game.state().audio))); }
    else { await p.evaluate(() => { window.__game.manual(true); window.__game.start(); window.__game.seek(20); }); }
    await snap('16_after_' + name, p); await c2.close();
  }
  // 横長の画面（PC）：大きく出る・拡大中も正しい場所に書ける・文字を置ける・途中で窓の形を変えても失われない
  const wide = async () => {
    const c4 = await br.newContext({ viewport: { width: 1440, height: 810 } }), p = await c4.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0 + '?debug'); await p.addStyleTag({ content: CSS }); await p.evaluate(() => window.__game.manual(true));
    const st = () => p.evaluate(() => window.__game.state()), step = () => p.evaluate(() => window.__game.step(0)), box = () => p.locator('#stage').boundingBox();
    let b = await box(); check('横長では画面いっぱいに出る', near(b.width, 1440, 1) && near(b.height, 810, 1), Math.round(b.width) + '×' + Math.round(b.height)); await snap('30_wide_title', p);
    await p.click('#btnStart'); await p.evaluate(() => window.__game.step(1)); for (const s of [...DAI, ...KICHI]) await dragOn(s, p, 3); await step(); await snap('31_wide_write', p);
    const s0 = await st(), q = s0.ops_[0].pts; check('横長：書いた線が板の座標で正しい', s0.ops === 9 && near(q[0][0], 170, 2) && near(q[0][1], 420, 2) && near(q[q.length - 1][0], 400, 2), q[0].slice(0, 2).map(Math.round).join());
    await p.click('#btnIn'); await p.click('#btnIn'); const v = (await st()).view, h = await p.evaluate(() => window.__game.home()), k = 1440 / h.sw, m = h.w / 1000 * v.z, to = (x, y) => [(v.x + (x - 500) * m) * k, (v.y + y * m) * k];
    await p.mouse.move(...to(450, 500)); await p.mouse.down(); await p.mouse.move(...to(550, 500), { steps: 5 }); await p.mouse.move(...to(1400, 500), { steps: 10 }); await p.mouse.up(); await step(); await snap('32_wide_zoom', p);
    const l = (await st()).ops_[9].pts, edge = 500 + (h.sw - 420 - v.x) / m; check('横長：200%でも正しい場所に書け、パネルの下へは伸びない', near(l[0][0], 450, 2) && near(l[0][1], 500, 2) && l[l.length - 1][0] <= edge + 1, Math.round(l[l.length - 1][0]) + ' / ' + Math.round(edge));
    await p.click('#btnType'); await p.fill('#typed', '家内安全'); await snap('33_wide_type', p); await p.click('#tyOk'); await step(); await snap('34_wide_place', p); check('横長：文字を置く', !!(await st()).placing && await p.locator('#plOk').isVisible()); await p.click('#plOk');
    const n = (await st()).ops; await p.setViewportSize({ width: 390, height: 844 }); await p.waitForFunction(() => !window.__game.home().wide); await step(); await snap('35_wide_to_tall', p); check('書いている途中で縦長にしても残る', (await st()).ops === n && (await st()).view.z === 1);
    await p.setViewportSize({ width: 1440, height: 810 }); await p.waitForFunction(() => window.__game.home().wide); await p.click('#btnHang'); await p.evaluate(() => window.__game.seek(7)); await snap('36_wide_peak', p); await p.evaluate(() => window.__game.seek(12)); await snap('37_wide_after', p);
    await p.click('#btnShare'); await p.waitForFunction(() => document.querySelector('#shot').naturalWidth > 0); check('横長でも書き出しは 1080×1920', await p.evaluate(() => { const i = document.querySelector('#shot'); return i.naturalWidth === 1080 && i.naturalHeight === 1920; })); await snap('38_wide_sheet', p);
    // Xに投稿（PC）：画像をコピー → 案内 → 投稿画面。コピーできなければ保存する
    await c4.grantPermissions(['clipboard-read', 'clipboard-write']); await p.bringToFront(); await p.click('#pkScene'); await p.click('#shPost'); await p.waitForSelector('#xguide:not(.gone)'); await snap('39_x_guide', p);
    const clip = await p.evaluate(async () => { const it = (await navigator.clipboard.read())[0]; if (!it.types.includes('image/png')) return null; const b = await createImageBitmap(await it.getType('image/png')); return b.width + 'x' + b.height; });
    check('Xに投稿：画像がクリップボードに入る', clip === '1080x1920', clip); check('Xに投稿：貼り付けの案内が出る', /コピーしました/.test(await p.innerText('#xState')) && /V を押すと/.test(await p.innerText('#xHow')), await p.innerText('#xHow')); check('X投稿リンク', isX(await opened(p, '#xOpen'))); await p.click('#xBack');
    const [d3] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => { navigator.clipboard.write = () => Promise.reject(new Error('x')); document.querySelector('#shPost').click(); })]); await p.waitForSelector('#xguide:not(.gone)'); check('Xに投稿：コピーできなければ保存して案内する', /保存しました/.test(await p.innerText('#xState')) && (await p.innerText('#xHow')).includes(d3.suggestedFilename())); await p.click('#xBack');
    const out = await p.evaluate(() => [...document.querySelectorAll('#sheet button,#sheet img')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight; }).length); check('横長：画像シートが切れない', out === 0);
    // PC：主役は「Xに投稿」。「ほかで共有」は、共有に対応するブラウザでだけ出る
    const pcSheet = async ok => { await p.click('#shClose'); await p.evaluate(ok => { window.__n = 0; Object.defineProperty(navigator, 'canShare', { value: () => ok, configurable: true }); Object.defineProperty(navigator, 'share', { value: async d => { window.__n = d.files.length; }, configurable: true }); }, ok); await p.click('#btnShare'); await p.waitForFunction(() => !document.querySelector('#shPost').disabled); return [await p.innerText('#shPost'), await p.locator('#shOther').isVisible()].join(); };
    check('PC：共有に対応しないと「ほかで共有」は出ない', await pcSheet(false) === 'Xに投稿,false'); check('PC：対応していれば「ほかで共有」が出る', await pcSheet(true) === 'Xに投稿,true'); await snap('43_wide_sheet_share', p); await p.click('#shOther'); check('PC：「ほかで共有」で画像を渡す', await p.evaluate(() => window.__n) === 1);
    check('横長：エラーなし', !errs.length, errs.join()); await c4.close();
  };
  // 互いに独立なので同時に進める（メモリの少ない環境でも動くよう3本まで）
  const timed = (n, f) => async () => { if (only && only !== n) return; const t = Date.now(); await f(); console.log('  -- ' + n + ' ' + ((Date.now() - t) / 1000).toFixed(1) + '秒'); };
  const lanes = [[timed('title', title), timed('write', write), timed('small', () => size([360, 640, 'small']))], [timed('hang', hang), timed('zoom', zoom)], [timed('pc', () => size([1280, 800, 'pc'])), timed('export', exporting), timed('wide', wide)]];
  await Promise.all(lanes.map(async l => { for (const f of l) await f(); }));
  await br.close(); console.log(ng ? `\nNG ${ng} 件` : '\nすべて合格'); process.exit(ng ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

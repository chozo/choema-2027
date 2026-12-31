// 公開用ファイルを dist/choema-2027/ に生成する。dist/ は毎回空にするので直接編集しない。
// https://game.chozo.net/choema-2027/ が dist/choema-2027/ に対応する。
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url), at = p => fileURLToPath(new URL(p, root));
const out = 'dist/choema-2027/';
rmSync(at('dist'), { recursive: true, force: true });
mkdirSync(at(out), { recursive: true });
cpSync(at('index.html'), at(out + 'index.html'));
// favicon・OGP 画像は public/ が原本。出力フォルダの直下に置く。
cpSync(at('public'), at(out), { recursive: true, filter: src => !src.endsWith('.DS_Store') });
console.log(out + ' を作りました');

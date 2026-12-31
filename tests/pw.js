// 画面テスト共通：playwright-core ＋ Chromium 系のブラウザ（ヘッドレス）で起動する。
// ブラウザの起動はこのファイルだけで行う。呼び出し側は chromium.launch() でよい。
//   - 環境変数 PW_CHROME_PATH があれば、その実行ファイルを使う
//     （Playwright の Chromium・ヘッドレス版、Chrome が標準外の場所にある場合など）
//   - 無ければ、インストール済みの Google Chrome を使う
// PW_CHROME_PATH はシェルの設定ファイルに書く。このファイルやプロジェクトにパスを書かない。
//   - 2D Canvas は CPU で描く。GPU だと線の縁の濃さが描くたびに少し変わり、「描き直しても同じ形」を画素で比べられない
//     （Mac の Chrome で確認。アプリの描画の不具合ではない）
const { chromium: base } = require('playwright-core');

const chromium = {
  launch: (opts = {}) => base.launch({
    headless: true,
    args: ['--disable-accelerated-2d-canvas'],
    ...(process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH } : { channel: 'chrome' }),
    ...opts,
  }),
};

module.exports = { chromium };

// Phần dùng chung: phục vụ game qua máy chủ nội bộ, mở trong trình duyệt thật, gom lỗi JavaScript.
// Game KHÔNG nạp gì từ thư mục này.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NM = path.join(GOC, 'node_modules');

export const DIEN_THOAI = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
export const DIEN_THOAI_NHO = { viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
export const MAY_TINH = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 };

export const KHOA_LUU = 'genshinFanGame_saveData_v1';
// Save tối thiểu có bật "Bỏ qua Opening": dùng đúng đường vào game có sẵn (runGameLaunch, opening.js).
export const LUU_VAO_THANG = { [KHOA_LUU]: JSON.stringify({ version: 2, savedAt: 1, player: { characterName: 'KiemTra' }, settings: { skipOpening: true, fullscreen: false } }) };

// Lỗi đã biết, chưa sửa: vẫn in ra ở cuối mỗi lần chạy nhưng không tính là hỏng. Sửa xong thì XOÁ dòng tương ứng.
// Không thêm dòng mới để cho qua một thay đổi của chính mình (xem KIEM_TRA.md phần B).
export const LOI_DA_BIET = [
  { mau: /camera is not defined .*07-input-handlers\.js/, ghi: 'Xoay màn hình khi còn ở màn tiêu đề: camera is not defined (07-input-handlers.js, sự kiện resize)' },
];
export const daGapLoiCu = new Set();

export const moTrinhDuyet = () =>
  chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2' };
const cacMayChu = new Map();
async function diaChi(goc) {
  if (!cacMayChu.has(goc)) {
    const sv = http.createServer((q, r) => {
      const p = path.join(goc, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
      if (!p.startsWith(goc) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; r.end(); return; }
      r.setHeader('content-type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p));
    });
    await new Promise(ok => sv.listen(0, '127.0.0.1', ok)); sv.unref(); cacMayChu.set(goc, sv);
  }
  return `http://127.0.0.1:${cacMayChu.get(goc).address().port}/`;
}

// Tailwind Play CDN biên dịch lúc chạy; ở đây build sẵn từ đúng các class của game (cùng bản 3.4.17).
const cssTheoGoc = new Map();
function cssTailwind(goc) {
  if (!cssTheoGoc.has(goc)) {
    const vao = path.join(GOC, 'bao-cao', 'tw-vao.css'); fs.mkdirSync(path.dirname(vao), { recursive: true });
    fs.writeFileSync(vao, '@tailwind base;@tailwind components;@tailwind utilities;');
    cssTheoGoc.set(goc, execFileSync(process.execPath, [path.join(NM, 'tailwindcss/lib/cli.js'), '-i', vao, '--content', `${goc}/index.html,${goc}/scripts/**/*.js`],
      { cwd: GOC, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString());
  }
  return cssTheoGoc.get(goc);
}

/** Mở game. luu: localStorage đặt trước; goc: thư mục chứa bản game (mặc định: bản đang sửa). */
export async function moGame(tb, { goc = GOC, may = DIEN_THOAI, luu = LUU_VAO_THANG, vaoGame = true, truyVan = '' } = {}) {
  const ctx = await tb.newContext(may), FA = path.join(NM, '@fortawesome/fontawesome-free');
  // Thư viện CDN lấy từ node_modules, còn lại (phông chữ) chặn: kết quả không phụ thuộc mạng.
  await ctx.route(u => u.hostname !== '127.0.0.1', rt => {
    const u = rt.request().url();
    if (u.includes('/three.js/r128/three.min.js')) return rt.fulfill({ path: path.join(NM, 'three/build/three.min.js'), contentType: 'text/javascript' });
    if (u.includes('cdn.tailwindcss.com')) return rt.fulfill({ contentType: 'text/javascript', body: `{const s=document.createElement('style');s.textContent=${JSON.stringify(cssTailwind(goc))};document.addEventListener('DOMContentLoaded',()=>document.head.append(s));}` });
    if (u.includes('font-awesome') && u.includes('/css/')) return rt.fulfill({ path: path.join(FA, 'css/all.min.css'), contentType: 'text/css' });
    if (u.includes('/webfonts/')) return rt.fulfill({ path: path.join(FA, 'webfonts', path.basename(new URL(u).pathname)) });
    return rt.abort();
  });
  await ctx.addInitScript(d => { for (const k in d) if (localStorage.getItem(k) === null) localStorage.setItem(k, d[k]); }, luu);
  const pg = await ctx.newPage(); pg.loi = [];
  pg.on('pageerror', e => {
    const s = String(e.stack || e).split('\n').slice(0, 2).join(' | '), cu = LOI_DA_BIET.find(l => l.mau.test(s));
    if (cu) daGapLoiCu.add(cu.ghi); else pg.loi.push(s);
  });
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pg.loi.push('console: ' + m.text().slice(0, 200)); });
  await pg.goto(await diaChi(goc) + truyVan);
  if (vaoGame) await choVaoGame(pg);
  return pg;
}
export async function choVaoGame(pg, ms = 60000) {
  await pg.waitForFunction(() => window.player && player.mesh && window.partyState && partyState.some(Boolean) && !window.isOpeningActive, null, { timeout: ms })
    .catch(() => { throw new Error('Không vào được gameplay' + (pg.loi[0] ? ': ' + pg.loi[0] : '')); });
  await pg.evaluate(() => { window.__khung = 0; const f = () => { window.__khung++; requestAnimationFrame(f); }; f(); });
  await pg.waitForFunction(() => __khung > 3, null, { timeout: ms });
}

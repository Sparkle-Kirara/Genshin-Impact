// Ảnh trước/sau: so bản đang sửa với bản trên nhánh chính.
// node kiem-tra/so-sanh.mjs [nhánh]      mặc định: main     -> bao-cao/truoc-sau.png
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { GOC, moTrinhDuyet } from './chung.mjs'; import { chupGame, ghep } from './chup.mjs';
const nhanh = process.argv[2] || 'main', truoc = path.join(GOC, 'bao-cao/ban-goc');
fs.rmSync(truoc, { recursive: true, force: true }); fs.mkdirSync(truoc, { recursive: true });
execFileSync('tar', ['-x', '-C', truoc], { input: execFileSync('git', ['archive', nhanh, 'index.html', 'scripts', 'style', 'assets'], { cwd: GOC, maxBuffer: 1 << 28 }) });
const tb = await moTrinhDuyet();
await ghep(tb, [await chupGame(tb, truoc), await chupGame(tb, GOC)], ['trước', 'sau'], path.join(GOC, 'bao-cao/truoc-sau.png'));
await tb.close(); console.log('Đã lưu bao-cao/truoc-sau.png'); process.exit(0);

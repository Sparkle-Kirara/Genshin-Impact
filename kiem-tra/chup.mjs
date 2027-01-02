// Chụp bảng ảnh: npm run chup   -> bao-cao/moi-canh.png
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { GOC, KHOA_LUU, moTrinhDuyet, moGame, DIEN_THOAI, DIEN_THOAI_NHO, MAY_TINH } from './chung.mjs';

const khung = async (pg, n) => { const a = await pg.evaluate(() => __khung); await pg.waitForFunction(b => __khung >= b, a + n, { timeout: 60000 }); };
/** Trả về danh sách {ten, anh(Buffer)} cho một bản game. */
export async function chupGame(tb, goc = GOC) {
  const ra = [], chup = async (pg, ten) => { ra.push({ ten, anh: await pg.screenshot({ type: 'jpeg', quality: 80 }) }); };
  for (const [ten, may] of [['Vào game · điện thoại 844×390', DIEN_THOAI], ['Vào game · điện thoại 640×360', DIEN_THOAI_NHO], ['Vào game · máy tính', MAY_TINH]]) {
    const pg = await moGame(tb, { goc, may }); await khung(pg, 12); await chup(pg, ten); await pg.context().close();
  }
  // Màn mở đầu: chờ tới lúc mời chạm. Bản cũ đi qua màn logo nên chờ lâu hơn.
  for (const [ten, may, gio] of [['Mở đầu · sáng', DIEN_THOAI, 11], ['Mở đầu · hoàng hôn', DIEN_THOAI, 17], ['Mở đầu · đêm', MAY_TINH, 22]]) {
    const pg = await moGame(tb, { goc, may, vaoGame: false, luu: { [KHOA_LUU]: JSON.stringify({ version: 2, savedAt: 1, player: { characterName: 'KiemTra' }, settings: { skipOpening: false } }) } });
    await pg.addInitScript(g => { Date.prototype.getHours = () => g; }, gio); await pg.reload(); await pg.waitForSelector('#start-overlay.show', { timeout: 90000 }); await pg.waitForTimeout(2500); await chup(pg, ten);
    if (gio === 17 && await pg.evaluate(() => !!window.OpeningScene)) { await pg.click('#btn-start-game'); await pg.waitForFunction(() => OpeningScene.openness > .3, null, { timeout: 60000 }); await chup(pg, 'Mở đầu · cổng mở'); }
    await pg.context().close();
  }
  const pg = await moGame(tb, { goc });
  await pg.evaluate(() => { const f = () => { player.stats.hp = player.stats.maxHp; for (const e of enemies) if (e.isSlime) e.position.set(44, e.position.y, 44); requestAnimationFrame(f); }; f(); });
  for (const [ten, x, z] of [['Tháp Canh Cổ', 5, -24], ['Rừng Tây', -20, -22], ['Hồ Gương', -24, 30], ['Bãi Đá Thử Thách', -5, -5]]) {
    await pg.evaluate(([x, z]) => { player.position.set(x, getTerrainHeight(x, z) + player.height / 2 + .1, z); player.velocity.set(0, 0, 0); }, [x, z]); await khung(pg, 25); await chup(pg, ten);
  }
  if (await pg.evaluate(() => !!window.SkyIsles)) for (const [ten, x, z, th, ph] of [['Cổng Gió', 6, -41.2, .9, .3], ['Bến Diều', 9, -62.5, .5, .4], ['Đảo Mạch Nước', -15.5, -80, .9, .4], ['Đảo Lò Gốm', 29, -78, -.6, .4], ['Đảo Cột Sét', 9.5, -96.5, .5, .35], ['Đài Vọng Phong', 6, -116, 0, .35]]) {
    await pg.evaluate(([x, z, th, ph]) => { player.position.set(x, getInitialGroundY(x, z, .4, .4) + player.height / 2 + .05, z); player.velocity.set(0, 0, 0); cameraState.targetTheta = cameraState.currentTheta = th; cameraState.targetPhi = cameraState.currentPhi = ph; cameraState.targetDistance = 11; cameraState.currentFocus.copy(player.position); }, [x, z, th, ph]);
    await khung(pg, 18); await chup(pg, 'Vọng Phong: ' + ten);
  }
  await pg.evaluate(() => { cameraState.targetTheta = cameraState.currentTheta = Math.PI / 4; cameraState.targetPhi = cameraState.currentPhi = Math.PI / 6; cameraState.targetDistance = 9; });
  await pg.evaluate(() => { player.position.set(0, getTerrainHeight(0, 2) + player.height / 2, 2); });
  for (const doi of [['traveler_hydro', 'archer_test', 'polearm_test', 'anemo_sword'], ['claymore_counter', 'catalyst_electro']]) {
    await pg.evaluate(ids => Party.commit(ids), doi);
    for (let i = 0; i < doi.length; i++) {
      const ten = await pg.evaluate(async ([i, id]) => {
        const d = () => new Promise(o => requestAnimationFrame(o));
        for (let k = 0; k < 90 && Party.getActiveMember().id !== id; k++) { switchToCharacter(i); await d(); }
        for (let k = 0; k < 8; k++) await d();
        player.energy = player.maxEnergy; for (let k = 0; k < 60 && player.energy >= player.maxEnergy; k++) { handleBurstKeyDown(); await d(); }
        for (let k = 0; k < 5; k++) await d(); return getActiveCharacterData().name;
      }, [i, doi[i]]); await chup(pg, 'Burst: ' + ten); await khung(pg, 25);
    }
  }
  await pg.evaluate(() => document.getElementById('paimon-star-btn').click()); await pg.waitForTimeout(900); await chup(pg, 'Paimon Menu');
  for (const t of ['party', 'quests', 'character']) { await pg.evaluate(t => openMenuSubSection(t), t); await pg.waitForTimeout(500); await chup(pg, 'Menu: ' + t); }
  await pg.context().close(); return ra;
}
/** Ghép ảnh thành một tấm. bo: mảng các danh sách ảnh đặt cạnh nhau (trước, sau). */
export async function ghep(tb, bo, nhan, out) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const ten = [...new Set(bo.flatMap(b => b.map(x => x.ten)))], o = (b, t) => { const x = b.find(y => y.ten === t); return x ? `<img src="data:image/jpeg;base64,${x.anh.toString('base64')}">` : '<i>không có</i>'; };
  const pg = await tb.newPage({ viewport: { width: 1500, height: 900 } });
  await pg.setContent(`<meta charset="utf-8"><style>body{margin:0;padding:14px;background:#111a24;color:#eee;font:14px sans-serif;display:flex;flex-wrap:wrap;gap:14px}figure{margin:0}figure div{display:flex;gap:4px}img{height:${bo.length > 1 ? 330 : 220}px;display:block}figcaption{padding:4px 0}</style>` + ten.map(t => `<figure><figcaption>${t}${nhan.length > 1 ? ' (' + nhan.join(' | ') + ')' : ''}</figcaption><div>${bo.map(b => o(b, t)).join('')}</div></figure>`).join(''));
  await pg.screenshot({ path: out, fullPage: true }); await pg.close();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tb = await moTrinhDuyet(), out = path.join(GOC, 'bao-cao/moi-canh.png');
  await ghep(tb, [await chupGame(tb, process.argv[2] ? path.resolve(process.argv[2]) : GOC)], [''], out); await tb.close(); console.log('Đã lưu', out); process.exit(0);
}

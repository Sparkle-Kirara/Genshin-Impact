// Chạy: npm test
//       CHI="Combo|Save" npm test            chỉ chạy các mục có tên chứa chữ này
//       GAME=/duong/dan/ban-khac npm test    kiểm tra một bản game ở thư mục khác
// Thoát mã 0 khi mọi mục đạt, mã 1 khi có mục hỏng. Kết quả ghi vào bao-cao/ket-qua.md
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { GOC, KHOA_LUU, moTrinhDuyet, moGame, choVaoGame, daGapLoiCu, DIEN_THOAI, DIEN_THOAI_NHO, MAY_TINH } from './chung.mjs';

const GAME = path.resolve(process.env.GAME || GOC), CHI = process.env.CHI || '';
const NGUONG = JSON.parse(fs.readFileSync(new URL('./nguong.json', import.meta.url)));
const kq = [];
const can = (dk, msg) => { if (!dk) throw new Error(msg); };
const sach = pg => can(!pg.loi.length, 'Lỗi JavaScript: ' + pg.loi[0]);
let tb = await moTrinhDuyet();
const mo = tc => moGame(tb, { goc: GAME, ...tc });

async function muc(ten, fn) {
  if (CHI && !CHI.split('|').some(x => ten.includes(x))) return;
  const t = Date.now(), s = () => ((Date.now() - t) / 1000).toFixed(1);
  for (let lan = 1; ; lan++) try {
    if (!tb.isConnected()) tb = await moTrinhDuyet();
    const ghi = await fn(); kq.push({ ten, dat: true, ghi: ghi || '' }); console.log(`  ĐẠT   ${ten}${ghi ? ' · ' + ghi : ''} (${s()}s)`); break;
  } catch (e) {
    // Trình duyệt sập (máy thiếu bộ nhớ) không phải lỗi của game: mở lại, thử thêm một lần.
    if (lan === 1 && (!tb.isConnected() || /has been closed|Target crashed/.test(e.message))) { await tb.close().catch(() => {}); tb = await moTrinhDuyet(); continue; }
    kq.push({ ten, dat: false, ghi: e.message.split('\n')[0] }); console.log(`  HỎNG  ${ten}\n        ${e.message.split('\n').slice(0, 3).join('\n        ')}`); break;
  }
  for (const c of tb.contexts()) await c.close().catch(() => {});
}
// Chờ theo thời gian GAME (dt bị kẹp 0,1 s) bằng số khung, không theo đồng hồ: máy không GPU chỉ được vài khung/giây.
const khung = async (pg, n) => { const a = await pg.evaluate(() => __khung); await pg.waitForFunction(b => __khung >= b, a + n, { timeout: 60000 }); };
/** Đứng yên ở bãi trống xa quái, máu luôn đầy, để kết quả không phụ thuộc quái lang thang. */
const choTrong = pg => pg.evaluate(() => {
  player.position.set(0, getTerrainHeight(0, 2) + player.height / 2, 2); player.velocity.set(0, 0, 0);
  // Slime ở gần sẽ chạy tới và làm game tự ngắm sang nó -> giữ mọi Slime ở góc xa.
  const f = () => { player.stats.hp = player.stats.maxHp; for (const e of enemies) if (e.isSlime) e.position.set(44, e.position.y, 44); requestAnimationFrame(f); }; f();
});
const DU_6 = [['traveler_hydro', 'archer_test', 'polearm_test', 'anemo_sword'], ['claymore_counter', 'catalyst_electro']];

console.log('Kiểm tra', GAME);

await muc('File: cú pháp, mã hoá, đường dẫn trong index.html', async () => {
  const js = []; (function di(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? di(path.join(d, f.name)) : f.name.endsWith('.js') && js.push(path.join(d, f.name)); })(path.join(GAME, 'scripts'));
  for (const f of [...js, path.join(GAME, 'index.html'), path.join(GAME, 'style/style.css')]) {
    const b = fs.readFileSync(f), ten = path.relative(GAME, f);
    can(!b.includes(0), `${ten} có byte rỗng (file hỏng khi lưu trên điện thoại?)`);
    try { new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { throw new Error(`${ten} có ký tự UTF-8 bị cắt cụt`); }
    if (f.endsWith('.js')) { const r = spawnSync(process.execPath, ['--check', f]); can(r.status === 0, `${ten} sai cú pháp: ${String(r.stderr).split('\n').slice(0, 5).join(' ')}`); }
  }
  const html = fs.readFileSync(path.join(GAME, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const nap = [...html.matchAll(/(?:<script src|<link [^>]*href)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^https?:/.test(u));
  for (const u of nap) can(fs.existsSync(path.join(GAME, u)), `index.html trỏ tới file không có: ${u}`);
  const daNap = new Set(nap), sot = js.map(f => path.relative(GAME, f)).filter(f => !daNap.has(f));
  can(!sot.length, `File không được index.html nạp: ${sot.join(', ')}`);
  return `${js.length} file JS`;
});

await muc('Người chơi mới: tiêu đề, nhập tên, Start, vào game', async () => {
  const pg = await mo({ luu: {}, vaoGame: false });
  await pg.waitForSelector('#popup-character-name.show', { timeout: 60000 });
  await pg.fill('#input-char-name', 'Hưởng'); await pg.tap('#btn-confirm-name');
  await pg.waitForSelector('#start-overlay.show', { timeout: 20000 }); await pg.waitForTimeout(400);
  await pg.tap('#btn-start-game');
  // Cảnh cửa chờ người chơi chạm: chạm đều tay cho tới khi cửa mở.
  for (let i = 0; i < 40 && !await pg.evaluate(() => document.getElementById('stage-loading-scene').classList.contains('active')); i++) { await pg.touchscreen.tap(422, 150); await pg.waitForTimeout(1500); }
  await choVaoGame(pg, 120000);
  can(await pg.evaluate(() => player.playerName) === 'Hưởng', 'Tên người chơi không được giữ'); sach(pg);
});

await muc('Chạm: joystick đi được, đổi nhân vật khi tay kia giữ joystick', async () => {
  const pg = await mo(); await choTrong(pg);
  const cdp = await pg.context().newCDPSession(pg), cham = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const j = await pg.locator('#joystick-container').boundingBox(), x = j.x + j.width / 2, y = j.y + j.height / 2;
  const p0 = await pg.evaluate(() => [player.position.x, player.position.z]);
  const ngon = { x, y: y - 45, id: 1 };
  await cham('touchStart', [{ x, y, id: 1 }]); await cham('touchMove', [ngon]); await khung(pg, 12);
  const p1 = await pg.evaluate(() => [player.position.x, player.position.z]), d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  can(d > 1, `Kéo joystick mà chỉ đi được ${d.toFixed(2)} m`);
  const o = await pg.evaluate(() => { const c = [...document.querySelectorAll('body *')].filter(e => e.children.length < 6 && e.textContent.trim() === 'Archer Test' && e.offsetWidth).map(e => e.getBoundingClientRect()).find(r => r.left < 100 && r.width); return c && { x: c.x + c.width / 2, y: c.y + c.height / 2 }; });
  can(o, 'Không thấy ô đổi nhân vật thứ 2');
  await cham('touchStart', [ngon, { ...o, id: 2 }]); await cham('touchEnd', [ngon]); await khung(pg, 2); await cham('touchEnd', []);
  can(await pg.evaluate(() => Party.getActiveIndex()) === 1, 'Chạm ô nhân vật 2 mà không đổi'); sach(pg);
  return `đi ${d.toFixed(1)} m`;
});

await muc('Combo: 6 nhân vật đánh 1, 2, 3… không lặp đòn 1', async () => {
  const pg = await mo(); await choTrong(pg); const ra = [];
  for (const doi of DU_6) {
    const r0 = await pg.evaluate(ids => Party.commit(ids), doi); can(r0.ok, `Không xếp được đội ${doi}: ${r0.reason}`);
    for (let i = 0; i < doi.length; i++) {
      const r = await pg.evaluate(async ([i, id]) => {
        const doi = () => new Promise(ok => requestAnimationFrame(ok));
        for (let k = 0; k < 60 && Party.getActiveMember().id !== id; k++) { switchToCharacter(i); await doi(); }
        for (let k = 0; k < 60 && (player.attackState !== 'idle' || player.comboIndex !== 0); k++) await doi();
        const n = getActiveCharacterData().visualConfig.animation.attack.length, day = []; let cu = player.attackState, so = 0;
        // Chạm một lần mỗi khi vào Combo Window, giống người bấm đúng nhịp.
        for (let k = 0; k < 400 && day.length <= n; k++) {
          const s = player.attackState;
          if (s === 'windup' && (cu !== 'windup' || player.comboIndex !== so)) { day.push(player.comboIndex); so = player.comboIndex; }
          cu = s; if (s === 'idle' || s === 'recovery' || s === 'comboGrace') { handleAttackDown(); handleAttackUp(); if (player.attackState === 'windup') { day.push(player.comboIndex); so = player.comboIndex; cu = 'windup'; } }
          await doi();
        }
        return { n, day, dung: Party.getActiveMember().id };
      }, [i, doi[i]]);
      can(r.dung === doi[i], `Không đổi sang được ${doi[i]}`);
      const muon = [...Array(r.n).keys()].map(k => k + 1).concat(1);
      can(r.n > 1 && r.day.join() === muon.join(), `${doi[i]}: thứ tự đòn ${r.day.join(',')}, đúng phải là ${muon.join(',')}`); ra.push(r.n);
    }
  }
  sach(pg); return `số đòn ${ra.join('/')}`;
});

await muc('Chiến đấu: đòn thường, Skill, Burst của 6 nhân vật đều gây sát thương', async () => {
  const pg = await mo(); await choTrong(pg);
  for (const doi of DU_6) {
    await pg.evaluate(ids => Party.commit(ids), doi);
    for (let i = 0; i < doi.length; i++) {
      const r = await pg.evaluate(async ([i, id]) => {
        const doi = () => new Promise(ok => requestAnimationFrame(ok)), cho = async (n, dk) => { for (let k = 0; k < n; k++) { if (dk()) return true; await doi(); } return dk(); };
        await cho(80, () => { if (Party.getActiveMember().id === id) return true; switchToCharacter(i); return false; });
        let st = 0; const kq = {};
        const q = EnemyFramework.spawnFieldEnemy('alpha_crusher', player.position.x, player.position.z + 2);
        q.hp = q.maxHp = 1e7;   // không chết giữa chừng
        let stPhu = 0; const goc = q.takeDamage; q.takeDamage = function (a, b, c, impact) { st += a; if (impact && impact.source && impact.source.canTriggerReactiveEffects === false) stPhu += a; return goc.apply(this, arguments); };
        // Đứng cố định 2 m trước mặt theo hướng camera (hướng game dùng để tự ngắm) để đòn nào cũng có cơ hội trúng.
        // Decoy của Archer nổ quanh chính nó (sau 12 giây game), nên khi có Decoy thì quái đứng cạnh Decoy.
        let giu = true; (function f() { if (!giu) return; const d = window.activeDecoys && activeDecoys[0]; if (d && d.position) { q.position.x = d.position.x + 1; q.position.z = d.position.z; } else { const h = new THREE.Vector3(); camera.getWorldDirection(h); h.y = 0; h.normalize(); q.position.x = player.position.x + h.x * 2; q.position.z = player.position.z + h.z * 2; } requestAnimationFrame(f); })();
        await cho(15, () => false);
        const ranh = async () => { await cho(150, () => player.attackState === 'idle' && canSwitchCharacter().ok); await cho(12, () => false); };
        await cho(80, () => { if (st > 0) return true; if (player.attackState === 'idle') { handleAttackDown(); handleAttackUp(); } return false; }); kq.thuong = st;
        await ranh(); st = 0;
        const m = () => Party.getActiveMember();
        await cho(60, () => { if (m().skillCooldownTimer > 0) return true; handleSkillKeyDown(); return false; }) ;
        if (!(m().skillCooldownTimer > 0)) { await cho(6, () => false); handleSkillKeyUp(); await cho(20, () => m().skillCooldownTimer > 0); }
        kq.hoi = m().skillCooldownTimer; // Skill của Polearm chỉ gây sát thương ké khi có đòn khác trúng: vẫn đánh thường, nhưng chỉ tính phần ké.
        if (window.activeElectroEffects && activeElectroEffects.length) { await cho(160, () => { if (stPhu > 0) return true; if (player.attackState === 'idle') { handleAttackDown(); handleAttackUp(); } return false; }); kq.skill = stPhu; }
        else { await cho(160, () => st > 0); kq.skill = st; }
        await ranh(); st = 0; player.energy = player.maxEnergy;
        await cho(60, () => { if (player.energy < player.maxEnergy) return true; handleBurstKeyDown(); return false; });
        kq.nl = player.energy < player.maxEnergy; await cho(110, () => st > 0); kq.burst = st;
        await ranh(); giu = false; q.takeDamage = goc; q.takeDamage(1e9, new THREE.Vector3(0, 0, 1), false, null); await cho(10, () => false);
        return kq;
      }, [i, doi[i]]);
      can(r.thuong > 0, `${doi[i]}: đòn thường không gây sát thương`);
      can(r.hoi > 0, `${doi[i]}: Skill không vào hồi chiêu`); can(r.skill > 0, `${doi[i]}: Skill không gây sát thương`);
      can(r.nl, `${doi[i]}: Burst không tốn năng lượng`); can(r.burst > 0, `${doi[i]}: Burst không gây sát thương`);
      if (process.env.CHI_TIET) console.log('       ', doi[i], JSON.stringify(r));
    }
  }
  sach(pg); return '6 nhân vật';
});

await muc('Nhiệm vụ chính: nhận, 4 bước, thưởng đúng một lần', async () => {
  const pg = await mo(); await choTrong(pg);
  const r = await pg.evaluate(async () => {
    const doi = () => new Promise(ok => requestAnimationFrame(ok)), cho = async (n, dk) => { for (let k = 0; k < n; k++) { if (dk()) return true; await doi(); } return dk(); };
    const Q = 'alpha_watchtower', R = ALPHA_REGION, buoc = () => (StoryQuest.currentObjective(Q) || {}).id;
    const toi = (x, z) => { player.position.set(x, getTerrainHeight(x, z) + player.height / 2 + .1, z); player.velocity.set(0, 0, 0); };
    if (!StoryQuest.accept(Q).ok) return 'không nhận được nhiệm vụ';
    toi(R.stele.x, R.stele.z + 1.5); if (!await cho(60, () => buoc() === 'read_stele')) return 'tới tháp mà không qua bước 1 (' + buoc() + ')';
    if (!await cho(60, () => { interactWithNearbyObject(); return window.isDialogueOpen; })) return 'không mở được bia đá';
    WorldPoi.stele.onDialogueAction('stele_done'); if (!await cho(20, () => buoc() === 'clear_trial')) return 'đọc bia mà không qua bước 2 (' + buoc() + ')';
    toi(-6, -6); await cho(5, () => false); EncounterSystem.start('alpha_trial');
    await cho(250, () => { EnemyFramework.liveEnemies.forEach(e => { if (e.isDead !== true) e.takeDamage(1e6, new THREE.Vector3(0, 0, 1), false, null); }); return buoc() === 'report'; });
    if (buoc() !== 'report') return 'hạ hết quái mà không qua bước 3 (' + buoc() + ', trận: ' + EncounterSystem.getState('alpha_trial') + ')';
    await cho(40, () => false);
    StoryQuest.handleNpcAction(R.scout.id, 'quest_report', WorldPoi.scout); if (StoryQuest.getState(Q).status !== 'completed') return 'báo cáo mà chưa hoàn thành';
    const a = player.primogem; StoryQuest.handleNpcAction(R.scout.id, 'quest_claim', WorldPoi.scout); const b = player.primogem; StoryQuest.handleNpcAction(R.scout.id, 'quest_claim', WorldPoi.scout);
    if (b - a !== STORY_QUEST_DEFINITIONS[Q].rewards.find(x => x.type === 'primogem').amount) return `thưởng ${b - a} nguyên thạch`;
    return player.primogem === b ? '' : 'nhận thưởng được hai lần';
  });
  can(!r, r); sach(pg);
});

await muc('Save: tải lại trang còn đủ tên, cấp, vị trí, đội, nguyên thạch', async () => {
  const pg = await mo(); await choTrong(pg);
  const lay = () => pg.evaluate(() => JSON.stringify({ ten: player.playerName, cap: player.level, exp: player.exp, ng: player.primogem, doi: Party.getIds(), x: Math.round(player.position.x), z: Math.round(player.position.z) }));
  await pg.evaluate(() => { Party.commit(['catalyst_electro', 'traveler_hydro', 'claymore_counter', 'archer_test']); player.level = 7; player.exp = 33; player.primogem = 123; player.position.x = 5; player.position.z = 6; });
  await khung(pg, 5); await pg.evaluate(() => { saveGameNow(); const s = JSON.parse(localStorage.getItem('genshinFanGame_saveData_v1')); s.settings.skipOpening = true; window.skipOpeningEnabled = true; });
  await khung(pg, 2); await pg.evaluate(() => saveGameNow()); const truoc = await lay();
  await pg.reload(); await choVaoGame(pg); const sau = await lay();
  can(truoc === sau, `Trước ${truoc} · Sau ${sau}`); sach(pg);
});

await muc('Save hỏng và save của bản mới hơn: không sập, không bị ghi đè', async () => {
  const hong = '{"version":2,"player":{"posi', pg = await mo({ luu: { [KHOA_LUU]: hong }, vaoGame: false });
  await pg.waitForSelector('#popup-character-name.show, #start-overlay.show', { timeout: 60000 }); sach(pg);
  const giu = await pg.evaluate(h => Object.keys(localStorage).some(k => localStorage.getItem(k).includes(h)), hong); can(giu, 'Save hỏng bị mất, không có bản sao lưu');
  const moi = JSON.stringify({ version: 99, player: { characterName: 'TuongLai' }, settings: { skipOpening: true } }), p2 = await mo({ luu: { [KHOA_LUU]: moi }, vaoGame: false });
  await p2.waitForTimeout(6000); await p2.evaluate(() => { if (window.saveGameNow) saveGameNow(); });
  can(await p2.evaluate(k => localStorage.getItem(k), KHOA_LUU) === moi, 'Save của bản mới hơn bị ghi đè'); sach(p2);
});

for (const [ten, may] of [['844×390', DIEN_THOAI], ['640×360', DIEN_THOAI_NHO]])
  await muc(`HUD điện thoại ${ten}: nút đủ to, không chồng, không ra ngoài`, async () => {
    const pg = await mo({ may }); await khung(pg, 5);
    const r = await pg.evaluate(() => {
      const nut = ['mobile-attack-btn', 'mobile-burst-btn', 'mobile-skill-btn', 'mobile-dash-btn', 'mobile-jump-btn', 'paimon-star-btn', 'joystick-container'].map(id => { const e = document.getElementById(id), b = e && e.getBoundingClientRect(); return b && b.width ? { id, x: b.x, y: b.y, r: b.right, b: b.bottom } : { id, thieu: true }; });
      const loi = nut.filter(n => n.thieu).map(n => n.id + ' không hiện'), co = nut.filter(n => !n.thieu);
      for (const n of co) {
        if (n.x < -1 || n.y < -1 || n.r > innerWidth + 1 || n.b > innerHeight + 1) loi.push(n.id + ' ra ngoài màn hình');
        if (Math.min(n.r - n.x, n.b - n.y) < 44) loi.push(n.id + ' nhỏ hơn 44 px');
        const e = document.elementFromPoint((n.x + n.r) / 2, (n.y + n.b) / 2); if (!e || !e.closest('#' + n.id)) loi.push(`${n.id} bị ${e ? e.id || e.tagName : 'gì đó'} che`);
      }
      // Nút tròn: chỉ tính chồng khi hai hình tròn cắt nhau thật.
      for (let i = 0; i < co.length; i++) for (let j = i + 1; j < co.length; j++) { const a = co[i], b = co[j], d = Math.hypot((a.x + a.r - b.x - b.r) / 2, (a.y + a.b - b.y - b.b) / 2); if (d < (a.r - a.x + b.r - b.x) / 2 - 1) loi.push(`${a.id} chồng ${b.id}`); }
      if (document.documentElement.scrollHeight > innerHeight + 1) loi.push('trang cuộn được');
      return loi;
    });
    can(!r.length, r.join('; ')); sach(pg);
  });

await muc('Paimon Menu: mở đủ các trang, đóng lại chơi tiếp được', async () => {
  const pg = await mo({ may: MAY_TINH }); await pg.click('#paimon-star-btn'); await pg.waitForTimeout(600);
  const trang = ['party', 'quests', 'inventory', 'character', 'skills-overview', 'comic', 'info', 'settings'];
  for (const t of trang) { const h = await pg.evaluate(t => { openMenuSubSection(t); const e = document.getElementById('menu-content-' + t); return e ? e.offsetHeight : -1; }, t); can(h > 20, `Trang ${t} không hiện (${h})`); sach(pg); }
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(500);
  for (let i = 0; i < 4 && await pg.evaluate(() => isGamePaused); i++) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(500); }
  can(!await pg.evaluate(() => isGamePaused), 'Đóng menu mà game vẫn dừng'); sach(pg); return `${trang.length} trang`;
});

await muc('Độ nặng khi vẽ: không vượt ngưỡng', async () => {
  const pg = await mo({ truyVan: '?perf=1' }); await khung(pg, 25);
  const s = await pg.evaluate(() => perfHud.snapshot()), v = Math.round(s.drawCalls.main + s.drawCalls.shadow), t = Math.round(s.triangles);
  can(v <= NGUONG.lenhVe, `${v} lệnh vẽ mỗi khung, ngưỡng ${NGUONG.lenhVe}`); can(t <= NGUONG.tamGiac, `${t} tam giác, ngưỡng ${NGUONG.tamGiac}`);
  sach(pg); return `${v} lệnh vẽ, ${(t / 1000).toFixed(0)}k tam giác, ${s.geometries} hình`;
});

await tb.close();
const dat = kq.filter(k => k.dat).length;
fs.mkdirSync(path.join(GOC, 'bao-cao'), { recursive: true });
fs.writeFileSync(path.join(GOC, 'bao-cao/ket-qua.md'), `# Kết quả: ${dat}/${kq.length} đạt\n\n` + kq.map(k => `- ${k.dat ? 'ĐẠT' : '**HỎNG**'} · ${k.ten}${k.ghi ? ' · ' + k.ghi : ''}`).join('\n') + '\n');
for (const l of daGapLoiCu) console.log('  LỖI ĐÃ BIẾT  ' + l);
console.log(`\n${dat}/${kq.length} đạt`); process.exit(kq.length && dat === kq.length ? 0 : 1);

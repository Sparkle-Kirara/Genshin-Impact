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
  await pg.waitForSelector('#start-overlay.show', { timeout: 20000 });
  await pg.tap('#btn-start-game');       // một lần chạm là đủ, không phải chạm thêm ở đâu nữa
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
  const o = await pg.evaluate(() => { const e = document.querySelector('#party-switch-temp [data-party-slot="1"]'), r = e && e.getBoundingClientRect(); return r && r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; });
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
        let stPhu = 0, nt = []; const goc = q.takeDamage; q.takeDamage = function (a, b, c, impact) { st += a; if (!(impact && impact.source && impact.source.sourceCharacterId !== id)) nt.push(impact && impact.element ? impact.element.id : '-');   // vùng gió của người trước còn quét thì không tính
          if (impact && impact.source && impact.source.canTriggerReactiveEffects === false) stPhu += a; return goc.apply(this, arguments); };
        // Đứng cố định 2 m trước mặt theo hướng camera (hướng game dùng để tự ngắm) để đòn nào cũng có cơ hội trúng.
        // Decoy của Archer nổ quanh chính nó (sau 12 giây game), nên khi có Decoy thì quái đứng cạnh Decoy.
        let giu = true; (function f() { if (!giu) return; const d = window.activeDecoys && activeDecoys[0]; if (d && d.position) { q.position.x = d.position.x + 1; q.position.z = d.position.z; } else { const h = new THREE.Vector3(); camera.getWorldDirection(h); h.y = 0; h.normalize(); q.position.x = player.position.x + h.x * 2; q.position.z = player.position.z + h.z * 2; } requestAnimationFrame(f); })();
        await cho(15, () => false);
        const ranh = async () => { await cho(150, () => player.attackState === 'idle' && canSwitchCharacter().ok); await cho(12, () => false); };
        await cho(80, () => { if (st > 0) return true; if (player.attackState === 'idle') { handleAttackDown(); handleAttackUp(); } return false; }); kq.thuong = st; kq.ntThuong = nt.slice();
        await ranh(); st = 0; nt = [];
        const m = () => Party.getActiveMember();
        // Kỹ năng ngắm theo máy quay (tia nước của Traveler) có lúc sượt qua quái ở lần đầu: trượt thì hồi chiêu và bắn lại đúng một lần.
        for (let lan = 0; lan < 2 && !(kq.skill > 0); lan++) {
        if (lan) { await ranh(); m().skillCooldownTimer = 0; st = 0; nt = []; }
        await cho(60, () => { if (m().skillCooldownTimer > 0) return true; handleSkillKeyDown(); return false; }) ;
        if (!(m().skillCooldownTimer > 0)) { await cho(6, () => false); handleSkillKeyUp(); await cho(20, () => m().skillCooldownTimer > 0); }
        kq.hoi = m().skillCooldownTimer; // Skill của Polearm chỉ gây sát thương ké khi có đòn khác trúng: vẫn đánh thường, nhưng chỉ tính phần ké.
        if (window.activeElectroEffects && activeElectroEffects.length) { await cho(160, () => { if (stPhu > 0) return true; if (player.attackState === 'idle') { handleAttackDown(); handleAttackUp(); } return false; }); kq.skill = stPhu; }
        else { await cho(160, () => st > 0); kq.skill = st; }
        }
        kq.ntSkill = nt.slice(); await ranh(); st = 0; nt = []; player.energy = player.maxEnergy;
        await cho(60, () => { if (player.energy < player.maxEnergy) return true; handleBurstKeyDown(); return false; });
        kq.nl = player.energy < player.maxEnergy; await cho(110, () => st > 0); kq.burst = st; kq.ntBurst = nt.slice(); const R = Object.values(CHARACTER_ROSTER).find(r => r.id === id); kq.he = ELEMENTS[R.element] ? R.element : null; kq.phep = (R.weapon || {}).type === 'catalyst';
        await ranh(); giu = false; q.takeDamage = goc; q.takeDamage(1e9, new THREE.Vector3(0, 0, 1), false, null); await cho(10, () => false);
        return kq;
      }, [i, doi[i]]);
      can(r.thuong > 0, `${doi[i]}: đòn thường không gây sát thương`);
      can(r.hoi > 0, `${doi[i]}: Skill không vào hồi chiêu`); can(r.skill > 0, `${doi[i]}: Skill không gây sát thương`);
      can(r.nl, `${doi[i]}: Burst không tốn năng lượng`); can(r.burst > 0, `${doi[i]}: Burst không gây sát thương`);
      // Đòn nào mang nguyên tố: kỹ năng và Nộ có, chém / bắn thường không (trừ pháp khí), nhân vật vật lý không bao giờ.
      const la = [...r.ntThuong, ...r.ntSkill, ...r.ntBurst].filter(x => x !== '-' && x !== r.he); can(!la.length, `${doi[i]}: đòn mang nhầm nguyên tố ${la[0]}`);
      can(r.ntThuong.includes(r.he) === !!(r.he && r.phep), `${doi[i]}: đòn thường ${r.phep ? 'không mang' : 'lại mang'} nguyên tố`);
      if (r.he) { can(r.ntSkill.includes(r.he), `${doi[i]}: Skill không mang ${r.he}`); can(r.ntBurst.includes(r.he), `${doi[i]}: Burst không mang ${r.he}`); }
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

// ---------- Vọng Phong (vòng 1). Người máy chơi bằng đúng phím bấm: W để đi/lượn, Space để nhảy và mở cánh, F để tương tác.
const nguoiMay = pg => pg.evaluate(() => {
  const doi = () => new Promise(ok => requestAnimationFrame(ok)), phim = (type, key, code) => window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true }));
  const cho = async (n, dk) => { for (let k = 0; k < n; k++) { if (dk()) return true; await doi(); } return !!dk(); };
  const nhin = (x, z) => { cameraState.targetTheta = cameraState.currentTheta = Math.atan2(player.position.x - x, player.position.z - z); cameraState.currentFocus.copy(player.position); };
  const nhay = async () => { phim('keydown', ' ', 'Space'); await doi(); phim('keyup', ' ', 'Space'); await doi(); };
  const dat = (x, z, y) => { player.position.set(x, (y === undefined ? getInitialGroundY(x, z, .4, .4) : y) + player.height / 2 + .05, z); player.velocity.set(0, 0, 0); player.inputVelocity.set(0, 0, 0); player.fallStartY = player.position.y; if (player.isGliding) deactivateGlider(); };
  const dao = id => SKY_ISLES_CONFIG.isles.find(i => i.id === id), tren = id => player.isGrounded && Math.hypot(player.position.x - dao(id).x, player.position.z - dao(id).z) < dao(id).r + .7 && Math.abs(player.position.y - player.height / 2 - dao(id).top) < .5;
  // Đứng vào cột gió, nhảy, mở cánh, bay lên tới đỉnh rồi lượn thẳng tới đích. Trả về '' nếu đáp được.
  const bay = async (cot, toi) => {
    const o = SkyIsles.winds.find(w => w.def.id === cot); dat(o.def.x, o.def.z); player.stamina = player.maxStamina; let k = 0; await cho(20, () => player.isGrounded && ++k > 3);
    for (let n = 0; n < 6 && !player.isGliding; n++) await nhay(); if (!player.isGliding) return 'không mở được cánh lượn trong ' + cot;
    if (!await cho(140, () => player.position.y > o.top - 1.5)) return `${cot} chỉ nâng tới ${player.position.y.toFixed(1)}/${o.top.toFixed(1)}`;
    const d = toi === 'dat_lien' ? { x: 16, z: -43 } : dao(toi), xong = () => toi === 'dat_lien' ? player.isGrounded && player.position.z > -50 : tren(toi);
    phim('keydown', 'w', 'KeyW');
    // Tới trên đảo thì thả W, để cánh lượn hạ dần như người chơi; trôi ra mép thì bay lại vào giữa.
    let giu = true;
    await cho(420, () => { const xa = Math.hypot(player.position.x - d.x, player.position.z - d.z), can = xa > (d.r || 2) * .45; nhin(d.x, d.z); if (can !== giu) { phim(can ? 'keydown' : 'keyup', 'w', 'KeyW'); giu = can; } return player.isGrounded; }); await cho(10, xong);
    phim('keyup', 'w', 'KeyW'); return xong() ? '' : `từ ${cot} không đáp được xuống ${toi} (x ${player.position.x.toFixed(1)}, y ${player.position.y.toFixed(1)}, z ${player.position.z.toFixed(1)})`;
  };
  const sang = async id => { await cho(90, () => { if (Party.getActiveMember().id === id) return true; switchToCharacter(Party.getIds().indexOf(id)); return false; }); return Party.getActiveMember().id === id; };
  const danh = async (t, n, cach) => { const k = cach || 1.6; dat(t.fixed.x, t.fixed.z + k, t.fixed.y - t.height / 2); await cho(n, () => { nhin(t.fixed.x, t.fixed.z); if (t.lit) return true; if (player.attackState === 'idle') { player.mesh.rotation.y = Math.PI; handleAttackDown(); handleAttackUp(); } return false; }); return t.lit; };
  const den = id => SkyIsles.totems.filter(t => t.puzzle.id === id);
  const bam = async () => { phim('keydown', 'f', 'KeyF'); await doi(); phim('keyup', 'f', 'KeyF'); await doi(); };
  window.__may = { doi, cho, nhin, nhay, dat, dao, tren, bay, sang, danh, den, bam, phim };
});

await muc('Vọng Phong: bay được tới đủ 5 đảo và quay về', async () => {
  const pg = await mo({ may: MAY_TINH }); await choTrong(pg); await nguoiMay(pg);
  const r = await pg.evaluate(async () => {
    const M = __may;
    for (const [a, b] of [['cong_gio', 'ben_dieu'], ['gio_lon', 'mach_nuoc'], ['gio_lon', 'lo_gom'], ['gio_lon', 'cot_set'], ['gio_mach_nuoc', 'ben_dieu'], ['gio_lon', 'dat_lien']]) { const l = await M.bay(a, b); if (l) return l; }
    if (!await M.bay('gio_lon', 'dai_vong_phong')) return 'chưa thắp đèn mà đã lên được Đài Vọng Phong';
    M.dat(6, -64); SkyIsles.lampIds().forEach(id => WorldState.activate(id)); SkyIsles.syncFromState(); await M.cho(60, () => SkyIsles.winds.find(w => w.def.id === 'gio_lon').top > 48.5);
    const l = await M.bay('gio_lon', 'dai_vong_phong'); if (l) return l;
    const thieu = ['cong_gio', ...SKY_ISLES_CONFIG.isles.map(i => i.id)].filter(id => !WorldState.isDiscovered(id)); return thieu.length ? 'chưa ghi khám phá: ' + thieu : '';
  });
  can(!r, r); sach(pg);
});

await muc('Vọng Phong: trên điện thoại chạm Nhảy hai lần là bay lên', async () => {
  const pg = await mo(); await choTrong(pg); await pg.evaluate(() => { player.position.set(6, getTerrainHeight(6, -44) + player.height / 2, -44); player.velocity.set(0, 0, 0); });
  // Gửi sự kiện chạm ngay trong trang: chạm qua trình điều khiển trễ cả giây trên máy không GPU, lâu hơn cả cú nhảy.
  await khung(pg, 5);
  await pg.evaluate(async () => {
    const e = document.getElementById('mobile-jump-btn'), b = e.getBoundingClientRect(), doi = () => new Promise(ok => requestAnimationFrame(ok));
    const t = new Touch({ identifier: 7, target: e, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 });
    const cham = () => { e.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t], targetTouches: [t], changedTouches: [t] })); e.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [t] })); };
    // Chạm lần hai khi đã thật sự rời đất, không đếm cứng số khung: máy chậm thì mỗi khung tiến một quãng khác nhau.
    const cao = () => player.position.y - player.height / 2 - getGroundYForPosition(player.position);
    cham(); for (let i = 0; i < 40 && (player.isGrounded || cao() < 0.6); i++) await doi(); cham(); await doi(); await doi();
  });
  can(await pg.evaluate(() => player.isGliding), 'Chạm Nhảy hai lần trong cột gió mà cánh lượn không mở');
  // Chờ tới độ cao cần đạt thay vì đếm cứng số khung. Cột gió hỏng thì không bao giờ tới, vẫn bị bắt.
  await pg.waitForFunction(() => player.position.y > 18, null, { timeout: 45000 }).catch(() => {}); const y = await pg.evaluate(() => player.position.y); can(y > 18, `Cột gió chỉ nâng tới ${y.toFixed(1)} m`); sach(pg); return `lên ${y.toFixed(0)} m`;
});

await muc('Vọng Phong: rơi thì được đưa về, đi bộ không ra khỏi mép đất', async () => {
  const pg = await mo({ may: MAY_TINH }); await choTrong(pg); await nguoiMay(pg);
  const r = await pg.evaluate(async () => {
    const M = __may; M.dat(-15, -45); M.phim('keydown', 'w', 'KeyW'); await M.cho(40, () => { M.nhin(-15, -90); return player.position.z < -47.6; }); M.phim('keyup', 'w', 'KeyW');
    if (player.position.z < -47.1) return 'đi bộ ra khỏi mép đất được (z ' + player.position.z.toFixed(1) + ')';
    for (const id of ['mach_nuoc', 'dai_vong_phong']) {
      const d = M.dao(id); M.dat(d.safe[0], d.safe[1]); await M.cho(6, () => false); const hp = player.stats.hp; M.dat(-40, -110, d.top);
      await M.cho(60, () => player.position.y < 0); if (!await M.cho(120, () => player.isGrounded && player.position.y > 5)) return 'rơi khỏi ' + id + ' mà không được đưa về (y ' + player.position.y.toFixed(0) + ')';
      await M.cho(4, () => false); if (!M.tren(id)) return 'rơi khỏi ' + id + ' nhưng bị đưa tới chỗ khác'; if (player.stats.hp < hp) return 'rơi khỏi đảo bị mất máu';
    }
    // Bấm Đánh giữa lúc lượn ngoài đảo = đâm xuống khoảng không; được đưa về rồi vẫn phải đánh tiếp được.
    const d = M.dao('ben_dieu'); M.dat(d.safe[0], d.safe[1]); await M.cho(6, () => false); M.dat(-20, -60, 20); await M.cho(20, () => !player.isGrounded); activateGlider(); await M.cho(20, () => player.isGliding && !player.isGrounded); handleAttackDown(); handleAttackUp();
    if (!await M.cho(20, () => player.isPlunging)) return 'bấm Đánh khi lượn mà không đâm xuống';
    await M.cho(60, () => player.position.y < 0); if (!await M.cho(120, () => player.isGrounded && player.position.y > 5)) return 'đâm xuống ngoài đảo mà không được đưa về';
    await M.cho(4, () => false); handleAttackDown(); handleAttackUp(); if (!await M.cho(10, () => player.attackState === 'windup' || player.attackState === 'active')) return 'đâm xuống ngoài đảo rồi kẹt, không đánh được nữa (' + player.attackState + ')';
    return '';
  });
  can(!r, r); sach(pg);
});

await muc('Vọng Phong: đèn gió chỉ cháy bằng đúng nguyên tố, ba lò phải cùng cháy', async () => {
  const pg = await mo({ may: MAY_TINH }); await choTrong(pg); await nguoiMay(pg);
  const r = await pg.evaluate(async () => {
    const M = __may, WS = WorldState, [thuy] = M.den('lamp_hydro'), lo = M.den('lamp_pyro'), [loi] = M.den('lamp_electro');
    Party.commit(['traveler_hydro', 'archer_test', 'polearm_test', 'claymore_counter']); await M.cho(5, () => false);
    await M.sang('claymore_counter'); if (await M.danh(thuy, 45)) return 'đòn không nguyên tố vẫn thắp được đèn Thủy';
    await M.sang('archer_test'); if (await M.danh(thuy, 45)) return 'đòn Hỏa thắp được đèn Thủy';
    await M.sang('traveler_hydro'); if (!await M.danh(thuy, 60) || !WS.isActivated('lamp_hydro')) return 'đòn Thủy không thắp được đèn Thủy';
    await M.sang('archer_test'); if (!await M.danh(lo[0], 70, 3)) return 'tên Hỏa không thắp được lò';
    if (WS.isActivated('lamp_pyro')) return 'mới cháy một lò đã tính xong';
    if (!await M.cho(190, () => !lo[0].lit)) return 'lò không tắt sau khi hết giờ';
    for (const t of lo) if (!await M.danh(t, 70, 3)) return 'không thắp được lò thứ ' + (lo.indexOf(t) + 1);
    if (!WS.isActivated('lamp_pyro')) return 'ba lò cùng cháy mà đèn Hỏa chưa xong';
    await M.sang('polearm_test'); M.dat(loi.fixed.x, loi.fixed.z + 2.6, M.dao('cot_set').top); await M.cho(40, () => { M.nhin(loi.fixed.x, loi.fixed.z); if (player.attackState === 'idle') { handleAttackDown(); handleAttackUp(); } return loi.lit; });
    loi.takeDamage(1, new THREE.Vector3(0, 0, 1), false, withDamageSource(null, getActiveCharacterData()));   // đòn vùng / tầm xa từ dưới lên
    if (loi.lit) return 'đứng dưới chân cột vẫn thắp được đèn Lôi';
    // Leo lên đỉnh cột bằng phím W rồi mới đánh.
    // Máy không GPU chạy rất ít khung/giây nên đôi khi hụt tay ở mép trên: cho thử lại như người chơi.
    const dinh = M.dao('cot_set').top + 6; let len = false;
    for (let n = 0; n < 3 && !len; n++) {
      M.dat(loi.fixed.x - 1.1, loi.fixed.z + 2.5); player.stamina = player.maxStamina; M.phim('keydown', 'w', 'KeyW');
      len = await M.cho(45, () => { M.nhin(player.position.x, loi.fixed.z - 5); return player.isGrounded && player.position.y > dinh; }); M.phim('keyup', 'w', 'KeyW');
    }
    if (!len) return 'không leo được lên đỉnh cột sét (y ' + player.position.y.toFixed(1) + ')';
    if (!await M.danh(loi, 60, 1.2) || !WS.isActivated('lamp_electro')) return 'đòn Lôi không thắp được đèn Lôi';
    // Rương mở đúng một lần
    const c = SKY_ISLES_CONFIG.chests[0], ch = SkyIsles.chests[c.id]; M.dat(ch.position.x, ch.position.z + 1.3); if (!await M.cho(60, () => ch.state === 'unlocked')) return 'đèn đã cháy mà rương chưa mở khoá';
    const a = player.primogem; await M.cho(10, () => { M.bam(); return ch.isOpened; }); await M.cho(4, () => false); const b = player.primogem; ch.onInteract(); return b - a === c.rewards[0].amount && player.primogem === b ? '' : `rương cho ${b - a} nguyên thạch`;
  });
  can(!r, r); sach(pg);
});

await muc('Vọng Phong: nhiệm vụ Gió Gọi Cánh Diều từ đầu tới cuối, tải lại còn nguyên', async () => {
  const pg = await mo({ may: MAY_TINH }); await choTrong(pg); await nguoiMay(pg);
  const r = await pg.evaluate(async () => {
    const M = __may, Q = 'vong_phong_kites', buoc = () => (StoryQuest.currentObjective(Q) || {}).id, npc = SkyIsles.npc, chon = a => npc.onDialogueAction(a);
    if (StoryQuest.getTrackerEntries().some(e => e.id === Q)) return 'nhiệm vụ 2 hiện ra khi chưa xong nhiệm vụ 1';
    M.dat(npc.position.x + 1.2, npc.position.z + 1.2); if (!await M.cho(20, () => { M.bam(); return window.isDialogueOpen; })) return 'không nói chuyện được với Mộc Diên';
    if (npc.getDialogueState() !== 'offer') return 'Mộc Diên không đưa nhiệm vụ'; chon('quest_accept'); if (buoc() !== 'light_lamps') return 'nhận nhiệm vụ nhưng bước đầu sai: ' + buoc();
    const ids = SkyIsles.lampIds(), thap = id => M.den(id).forEach(t => t.takeDamage(1, new THREE.Vector3(0, 0, 1), false, withDamageSource(null, Object.values(CHARACTER_ROSTER).find(c => c.element === t.puzzle.element))));
    const cot = M.dao('cot_set'); M.dat(M.den('lamp_electro')[0].fixed.x, M.den('lamp_electro')[0].fixed.z + 1.3);
    thap(ids[0]); thap(ids[1]); if (buoc() !== 'light_lamps') return 'mới 2 đèn đã qua bước'; if (!/2\/3/.test(StoryQuest.getTrackerEntries().find(e => e.id === Q).line)) return 'tracker không đếm 2/3';
    thap(ids[2]); if (buoc() !== 'reach_terrace') return 'đủ 3 đèn mà không qua bước 1';
    M.dat(6, -117); if (!await M.cho(40, () => buoc() === 'clear_terrace')) return 'lên đài mà không qua bước 2';
    if (!await M.cho(40, () => { M.bam(); return EncounterSystem.getState('vong_phong_trial') !== 'inactive'; })) return 'không kích hoạt được trận trên đài';
    await M.cho(80, () => EncounterSystem.getState('vong_phong_trial') === 'active'); const song = EnemyFramework.liveEnemies.filter(e => e.alive); if (song.length !== 4) return 'trận có ' + song.length + ' quái, đúng phải là 4';
    if (song.some(e => Math.abs(e.position.y - M.dao('dai_vong_phong').top) > 4)) return 'quái không đứng trên mặt đài';
    const vang = song[0]; vang.position.set(6, 32, -141); const so = window.spawnDamageNumber; let to = 0; window.spawnDamageNumber = function (p, n) { to = Math.max(to, n); return so.apply(this, arguments); };
    if (!await M.cho(60, () => !vang.alive)) return 'quái văng khỏi đảo mà không bị hạ'; window.spawnDamageNumber = so; if (to > 1e5) return 'quái văng khỏi đảo làm hiện số sát thương ' + to;
    await M.cho(200, () => { EnemyFramework.liveEnemies.forEach(e => { if (e.alive) e.takeDamage(1e6, new THREE.Vector3(0, 0, 1), false, null); }); return buoc() === 'report_kites'; }); if (buoc() !== 'report_kites') return 'thắng trận mà không qua bước 3';
    chon('quest_report'); if (StoryQuest.getState(Q).status !== 'completed') return 'báo tin mà chưa hoàn thành'; const a = player.primogem; chon('quest_claim'); const b = player.primogem; chon('quest_claim');
    if (b - a !== 100 || player.primogem !== b) return `thưởng sai: ${b - a}, lần hai ${player.primogem - b}`;
    const v = SkyIsles.shards[0]; M.dat(v.group.position.x, v.group.position.z, v.group.position.y - 1); await M.cho(10, () => v.taken); if (!v.taken) return 'chạm Vụn Gió mà không nhặt được';
    M.dat(6, -117); window.skipOpeningEnabled = true; await M.cho(5, () => false); saveGameNow(); return '';
  });
  can(!r, r); sach(pg);
  await pg.evaluate(() => { const k = 'genshinFanGame_saveData_v1', s = JSON.parse(localStorage.getItem(k)); s.settings.skipOpening = true; window.skipOpeningEnabled = true; });
  await khung(pg, 2); await pg.evaluate(() => saveGameNow()); await pg.reload(); await choVaoGame(pg); await khung(pg, 8);
  const s = await pg.evaluate(() => ({ z: Math.round(player.position.z), y: Math.round(player.position.y), den: SkyIsles.lampIds().every(id => WorldState.isActivated(id)), q: StoryQuest.getState('vong_phong_kites').status, vun: SkyIsles.shards[0].taken, tot: enemies.filter(e => e.isElementTotem).length, gio: Math.round(SkyIsles.winds.find(w => w.def.id === 'gio_lon').top) }));
  can(s.z === -117 && s.y === 35, `Tải lại sai chỗ đứng: y ${s.y}, z ${s.z}`); can(s.den && s.q === 'rewarded' && s.vun && s.tot === 0 && s.gio > 31, 'Tải lại mất tiến trình: ' + JSON.stringify(s)); sach(pg);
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
  const trang = ['party', 'quests', 'inventory', 'character', 'comic', 'info', 'settings'];
  for (const t of trang) { const h = await pg.evaluate(t => { openMenuSubSection(t); const e = document.getElementById('menu-content-' + t); return e ? e.offsetHeight : -1; }, t); can(h > 20, `Trang ${t} không hiện (${h})`); sach(pg); }
  can(await pg.evaluate(() => { openMenuSubSection('skills-overview'); return document.querySelector('#gd-the .chon').textContent; }) === 'Kỹ năng', 'Mục Kỹ năng không mở thẻ Kỹ năng của trang Nhân vật');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(500);
  for (let i = 0; i < 4 && await pg.evaluate(() => isGamePaused); i++) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(500); }
  can(!await pg.evaluate(() => isGamePaused), 'Đóng menu mà game vẫn dừng'); sach(pg); return `${trang.length} trang`;
});

// ---- Vòng 2: giao diện gọn
const hinh = (pg, bo) => pg.evaluate(bo => bo.map(q => [...document.querySelectorAll(q)].filter(e => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return { q, x: r.left, y: r.top, r: r.right, b: r.bottom }; })).flat(), bo);
const chong = (a, b) => a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;
for (const [ten, may] of [['điện thoại', DIEN_THOAI], ['điện thoại nhỏ', DIEN_THOAI_NHO]])
  await muc(`Bố cục (${ten}): giữa màn hình trống, chữ và nút không đè nhau`, async () => {
    const pg = await mo({ may }); await pg.evaluate(() => { const s = ALPHA_REGION.scout; player.position.set(s.x + .6, 1, s.z + 2); for (let i = 0; i < 7; i++) showRewardPopup('fa-solid fa-gem', 'Nhặt được vật phẩm số ' + i); });
    await pg.waitForFunction(() => !document.getElementById('interact-prompt').classList.contains('hidden'), null, { timeout: 30000 }); await khung(pg, 4);
    const o = await hinh(pg, ['#quest-tracker', '#reward-popup-container', '#party-switch-temp [data-party-slot]', '#player-hp-bar', '#interact-prompt-btn', '#paimon-star-btn', '#hud-top-right button', '#joystick-container', '#cum-nut button', '#mobile-walk-toggle']);
    const w = may.viewport.width, h = may.viewport.height, loi = [], giua = { q: 'vùng giữa', x: w * .42, y: h * .18, r: w * .52, b: h * .86 };
    for (const e of o) { if (e.x < 0 || e.y < 0 || e.r > w + 1 || e.b > h + 1) loi.push(e.q + ' tràn màn hình'); if (chong(e, giua)) loi.push(e.q + ' lấn vùng giữa'); }
    for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) { const a = o[i], b = o[j]; if (a.q === b.q && a.q === '#cum-nut button') continue; if (chong(a, b)) loi.push(`${a.q} đè ${b.q}`); }
    can(o.filter(e => e.q.includes('party')).length === 4, 'Không đủ 4 ô đội hình'); can(!loi.length, [...new Set(loi)].join('; '));
    can(await pg.evaluate(() => document.getElementById('reward-popup-container').children.length) <= 4, 'Thông báo nhặt đồ chồng quá 4 dòng'); sach(pg);
  });

await muc('Hội thoại trên điện thoại: ẩn HUD, chạm được lựa chọn', async () => {
  const pg = await mo({ may: DIEN_THOAI_NHO }); await pg.evaluate(() => { openDialogue(WorldPoi.scout); for (let i = 0; i < 12 && !document.querySelector('.dialogue-choice-btn'); i++) advanceDialogue(); }); await pg.waitForFunction(() => ['mobile-controls', 'quest-tracker', 'hud-top-right', 'player-hp-bar'].every(i => +getComputedStyle(document.getElementById(i)).opacity <= .05), null, { timeout: 10000 }).catch(() => null); await pg.waitForTimeout(600);
  const r = await pg.evaluate(() => { const c = [...document.querySelectorAll('.dialogue-choice-btn')].map(e => e.getBoundingClientRect()), t = document.getElementById('dialogue-speaker').getBoundingClientRect(); return { mo: ['mobile-controls', 'quest-tracker', 'hud-top-right', 'player-hp-bar'].filter(i => +getComputedStyle(document.getElementById(i)).opacity > .05), c: c.map(e => [e.left, e.top, e.right, e.bottom, e.height]), ten: t.top }; });
  can(!r.mo.length, 'HUD còn hiện khi hội thoại: ' + r.mo); can(r.c.length >= 2, 'Không có lựa chọn'); for (const c of r.c) can(c[0] > 200 && c[2] <= 641 && c[1] >= 0 && c[3] <= r.ten + 1 && c[4] >= 40, 'Lựa chọn sai chỗ hoặc quá nhỏ: ' + c.map(Math.round));
  const k = r.c[r.c.length - 1]; await pg.touchscreen.tap((k[0] + k[2]) / 2, (k[1] + k[3]) / 2); await pg.waitForFunction(() => !document.querySelector('.dialogue-choice-btn') || !isDialogueOpen, null, { timeout: 15000 });
  await pg.evaluate(() => { if (isDialogueOpen) closeDialogue(); }); can(await pg.waitForFunction(() => +getComputedStyle(document.getElementById('mobile-controls')).opacity > .9, null, { timeout: 8000 }).catch(() => null), 'Hết hội thoại mà nút không hiện lại'); sach(pg);
});

await muc('Các trang vừa màn điện thoại nhỏ, không cắt chữ', async () => {
  const pg = await mo({ may: DIEN_THOAI_NHO }); await pg.evaluate(() => togglePauseMenu(true)); const loi = [];
  // Máy chậm thì bảng trượt ra lâu hơn: đợi nó đứng yên rồi mới đo. Không bao giờ đứng yên thì phép đo bên dưới vẫn báo hỏng.
  const yen = ten => pg.evaluate(async id => { const e = document.getElementById(id), d = () => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round).join(); }; let cu = '', k = 0; for (let i = 0; i < 100 && k < 5; i++) { await new Promise(ok => setTimeout(ok, 60)); const m = d(); k = m === cu && !m.startsWith('-') ? k + 1 : 0; cu = m; } }, ten); await yen('menu-left-panel');
  const soat = ten => pg.evaluate(ten => { const g = document.getElementById(ten === 'menu' ? 'menu-left-panel' : 'rpg-sub-window-panel'), l = []; const than = document.getElementById('sub-window-body');
    for (const e of g.querySelectorAll('*')) { if (!e.offsetWidth || getComputedStyle(e).pointerEvents === 'none' && e.tagName === 'I') continue; const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1) l.push((e.id || e.className || e.tagName) + ' tràn ngang'); }
    if (ten !== 'menu') { if (than.scrollWidth > than.clientWidth + 1) l.push('trang cuộn ngang'); const b = document.getElementById('sub-window-back-btn').getBoundingClientRect(); if (b.width < 40 || b.top < 0 || b.right > innerWidth) l.push('nút đóng nhỏ hoặc lệch'); const x = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (!x || !x.closest('#sub-window-back-btn')) l.push('nút đóng bị che'); }
    return l.slice(0, 3).map(t => ten + ': ' + t); }, ten);
  loi.push(...await soat('menu')); for (const t of ['party', 'quests', 'inventory', 'character', 'comic', 'info', 'settings']) { await pg.evaluate(t => { openMenuSubSection(t); }, t); await yen('rpg-sub-window-panel'); loi.push(...await soat(t)); }
  await pg.evaluate(() => { openMenuSubSection('party'); }); await pg.waitForTimeout(250); const d = await pg.evaluate(() => { const c = document.querySelector('#menu-content-party .ps-roster .ps-card').getBoundingClientRect(), f = document.querySelector('#menu-content-party .ps-footer').getBoundingClientRect(); return { b: c.bottom, f: f.top, fb: f.bottom }; });
  if (d.b > d.f + 1) loi.push('Đội hình: phải cuộn mới thấy hàng nhân vật đầu'); if (d.fb > 361) loi.push('Đội hình: hàng nút Áp dụng ra ngoài màn');
  can(!loi.length, loi.join('; ')); sach(pg);
});

await muc('Trang Nhân vật: xem đủ 6 người, đóng lại trả đúng cảnh game', async () => {
  const pg = await mo({ may: DIEN_THOAI }); await pg.evaluate(() => togglePauseMenu(true)); await pg.waitForTimeout(700);
  const mau = async clip => { const b = (await pg.screenshot({ clip, type: 'png' })).toString('base64'); return pg.evaluate(async b => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = 12; c.height = 12; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 12, 12); return [...x.getImageData(0, 0, 12, 12).data]; }, b); };
  const lech = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length, nen = { x: 600, y: 60, width: 240, height: 280 }, giua = { x: 340, y: 110, width: 90, height: 130 };
  const truoc = await mau(nen); await pg.evaluate(() => { openMenuSubSection('character'); }); await pg.waitForTimeout(1200);
  const ds = await pg.evaluate(() => Object.keys(CHARACTER_ROSTER)), thay = []; can(ds.length === 6, 'Danh sách nhân vật đổi: ' + ds.length);
  for (const id of ds) { const t = await pg.evaluate(id => { document.querySelector(`[data-nv="${id}"]`).click(); return [document.getElementById('character-name').textContent, CHARACTER_ROSTER[id].name, document.querySelector(`[data-nv="${id}"]`).style.backgroundImage.length]; }, id); can(t[0] === t[1], `Chọn ${t[1]} nhưng hiện ${t[0]}`); can(t[2] > 800, t[1] + ' không có chân dung'); await pg.waitForTimeout(700); thay.push(await mau(giua)); }
  for (let i = 1; i < thay.length; i++) can(lech(thay[i], thay[i - 1]) > 4, `Mô hình ${ds[i]} không hiện (giống ${ds[i - 1]})`);
  const kn = await pg.evaluate(ds => { const l = []; document.querySelector('[data-the="ky_nang"]').click(); for (const id of ds) { document.querySelector(`[data-nv="${id}"]`).click(); for (const k of [CHARACTER_ROSTER[id].skillId, CHARACTER_ROSTER[id].burstId]) if (document.getElementById('gd-tt-nv').textContent.includes(k)) l.push(k); } return l; }, ds); can(!kn.length, 'Kỹ năng chưa có tên: ' + kn);
  can(await pg.evaluate(() => Party.getActiveMember().id) === ds[0], 'Xem trang mà lại đổi nhân vật đang dùng');
  await pg.evaluate(() => closeSubWindow()); let l = 99; for (let i = 0; i < 12 && l >= 6; i++) { await pg.waitForTimeout(500); l = lech(truoc, await mau(nen)); } can(l < 6, 'Đóng trang nhân vật mà cảnh phía sau không trở lại: lệch ' + l.toFixed(1));
  await pg.evaluate(() => togglePauseMenu(false)); const a = await pg.evaluate(() => __khung); await pg.waitForFunction(a => __khung > a + 5, a, { timeout: 30000 }); sach(pg);
});

await muc('Nút nhanh trên HUD mở đúng trang, mở đóng menu dồn dập không kẹt', async () => {
  const pg = await mo({ may: DIEN_THOAI }), cham = async id => {
    // Nút còn đang trượt vào thì người chơi cũng chưa bấm trúng: đợi nó đứng yên và không bị che (tối đa 10 s, quá thì cứ chạm để bài báo hỏng).
    const r = await pg.evaluate(async id => { const e = document.getElementById(id); let cu = '', k = 0, r; for (let i = 0; i < 160 && k < 4; i++) { r = e.getBoundingClientRect(); const m = [r.x, r.y, r.width].map(Math.round).join(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); k = m === cu && r.width && t && e.contains(t) ? k + 1 : 0; cu = m; await new Promise(ok => setTimeout(ok, 60)); } return [r.x + r.width / 2, r.y + r.height / 2]; }, id); await pg.touchscreen.tap(...r); };
  const tt = () => pg.evaluate(() => ({ dung: isGamePaused, trang: activeWindow, bang: document.getElementById('menu-left-panel').getBoundingClientRect().right > 5, menu: +getComputedStyle(document.getElementById('game-menu')).opacity }));
  // Kẹt thật thì đứng yên mãi ở trạng thái sai; chỉ chậm vẽ thì tự tới nơi -> chờ tối đa 5 s.
  const toi = async (dk, loi) => { for (let i = 0; ; i++) { const s = await tt(); if (dk(s)) return; if (i > 20) can(false, loi + ' ' + JSON.stringify(s)); await pg.waitForTimeout(250); } };
  for (const [nut, trang] of [['character-btn', 'character'], ['backpack-btn', 'inventory'], ['quests-btn', 'quests']]) {
    // Máy quá chậm kéo cú chạm dài thành nhấn giữ, trình duyệt không sinh ra click: chạm lại như người thật, tối đa ba lần.
    for (let lan = 1; ; lan++) { await cham(nut); if (await pg.waitForFunction(t => activeWindow === t, trang, { timeout: 6000 }).catch(() => null)) break; can(lan < 3, `Bấm ${nut} ba lần mà không mở trang ${trang}`); } await pg.waitForTimeout(900); const s = await tt(); can(!s.bang, `Bấm ${nut}: bảng menu đè lên trang`); can(s.dung, `Bấm ${nut}: game không dừng`);
    await cham('sub-window-back-btn'); if (!await pg.waitForFunction(() => document.getElementById('menu-left-panel').getBoundingClientRect().right > 5, null, { timeout: 4000 }).catch(() => null)) await cham('sub-window-back-btn'); await toi(s => s.bang, `Đóng trang ${trang} mà không về menu`); await pg.evaluate(() => togglePauseMenu(false)); await pg.waitForTimeout(600);
  }
  for (const ms of [60, 120, 180]) {
    await pg.evaluate(() => togglePauseMenu(true)); await pg.waitForTimeout(500);
    await pg.evaluate(ms => { togglePauseMenu(false); setTimeout(() => togglePauseMenu(true), ms); }, ms); await pg.waitForTimeout(1000); await toi(s => s.dung && s.bang && s.menu > .9, `Đóng rồi mở lại sau ${ms} ms: game dừng mà menu không hiện`);
    await pg.evaluate(() => { togglePauseMenu(false); setTimeout(() => togglePauseMenu(true), 400); setTimeout(() => togglePauseMenu(false), 420); }); await pg.waitForTimeout(1100); await toi(s => !s.dung && !s.bang && s.menu < .1, 'Mở rồi đóng ngay mà menu còn trên màn hình');
  }
  await pg.evaluate(() => togglePauseMenu(true)); await pg.waitForTimeout(600);
  // Hai lần chạm cách đúng 240 ms, phát ngay trong trang: gửi qua trình điều khiển thì trên máy chậm khoảng cách bị giãn ra, không còn là chạm đúp.
  await pg.evaluate(() => { document.querySelector('#menu-utility-strip button').click(); const t = performance.now(); while (performance.now() - t < 240); document.getElementById('paimon-star-btn').dispatchEvent(new Event('touchstart', { bubbles: true, cancelable: true })); });
  await pg.waitForTimeout(900); can(!(await tt()).dung, 'Chạm đúp "Quay lại game" thì menu mở lại');
  await pg.waitForTimeout(400); await cham('paimon-star-btn'); await toi(s => s.dung, 'Nút Paimon không mở được menu nữa'); sach(pg);
});

// ---- Vòng 3: màn mở đầu
const choMan = (pg, m) => pg.waitForFunction(m => document.getElementById('opening-root').dataset.man === m, m, { timeout: 90000 });
const anHan = pg => pg.waitForFunction(() => getComputedStyle(document.getElementById('opening-root')).display === 'none', null, { timeout: 15000 });
const voiGio = async (pg, gio) => pg.addInitScript(g => { Date.prototype.getHours = () => g; }, gio);
// Save của người đang chơi dở: cấp 7, đứng ở chỗ riêng. Không bật "Bỏ qua mở đầu".
const LUU_DO = { [KHOA_LUU]: JSON.stringify({ version: 2, savedAt: 1, player: { characterName: 'Hưởng', level: 7, exp: 12 }, settings: { skipOpening: false, fullscreen: false } }) };

await muc('Mở đầu: bốn buổi trong ngày, chữ và nút không đè nhau, xoay màn được', async () => {
  const kq = []; let truoc = null;
  for (const [gio, buoi, may] of [[6, 'dawn', DIEN_THOAI], [11, 'day', DIEN_THOAI_NHO], [17, 'dusk', { ...DIEN_THOAI, viewport: { width: 390, height: 844 } }], [22, 'night', DIEN_THOAI]]) {
    const pg = await mo({ may, luu: LUU_DO, vaoGame: false }); await voiGio(pg, gio); await pg.reload();
    await pg.waitForSelector('#start-overlay.show', { timeout: 90000 }); await pg.waitForTimeout(1500);
    can(await pg.evaluate(() => OpeningScene.time) === buoi, `${gio} giờ mà không ra buổi ${buoi}`);
    const w = may.viewport.width, h = may.viewport.height, o = await hinh(pg, ['#btn-start-game b', '.opening-tools button', '#opening-footer']), loi = [];
    for (const e of o) if (e.x < 0 || e.y < 0 || e.r > w || e.b > h) loi.push(e.q + ' tràn màn hình'); for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) if (chong(o[i], o[j])) loi.push(`${o[i].q} đè ${o[j].q}`);
    for (const e of o.filter(e => e.q.includes('tools'))) if (e.r - e.x < 44) loi.push('nút nhỏ hơn 44px'); can(!loi.length, `${buoi}: ${loi.join('; ')}`);
    // Cảnh phải thật sự được vẽ: nhiều màu, và mỗi buổi một sắc trời khác.
    const b = (await pg.screenshot({ type: 'png', clip: { x: 0, y: 0, width: w, height: Math.round(h * .8) } })).toString('base64');
    const m = await pg.evaluate(async b => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = 32; c.height = 20; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 32, 20); const d = x.getImageData(0, 0, 32, 20).data, s = new Set(), tb = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { s.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); for (let k = 0; k < 3; k++) tb[k] += d[i + k] / 640; } return { so: s.size, tb }; }, b);
    can(m.so > 60, `${buoi}: cảnh gần như trống (${m.so} màu)`); if (truoc) can(Math.hypot(...m.tb.map((v, i) => v - truoc[i])) > 15, `${buoi}: trời giống hệt buổi trước`); truoc = m.tb; kq.push(m.so);
    await pg.setViewportSize({ width: h, height: w }); await pg.waitForTimeout(700); can(await pg.evaluate(() => { const c = document.getElementById('canvas-opening'); return Math.abs(c.width / c.height - innerWidth / innerHeight) < .02; }), `${buoi}: xoay màn mà cảnh méo`); sach(pg); await pg.context().close();
  }
  return `số màu ${kq.join('/')}`;
});

await muc('Mở đầu: người có save không mất tiến trình, chạm một lần là vào, trả lại WebGL', async () => {
  const pg = await mo({ luu: LUU_DO, vaoGame: false }); await pg.waitForSelector('#start-overlay.show', { timeout: 90000 });
  can(!await pg.evaluate(() => document.getElementById('popup-character-name').classList.contains('show')), 'Đã có save mà vẫn hỏi tên'); can((await pg.textContent('#opening-player')).includes('Hưởng'), 'Không hiện tên người chơi');
  await pg.tap('#btn-news'); await pg.waitForSelector('#news-modal.show'); await pg.waitForTimeout(500); can(await pg.evaluate(() => document.getElementById('opening-root').dataset.man) === 'title', 'Bấm nút phụ mà game bắt đầu'); await pg.tap('.opening-close'); await pg.waitForTimeout(500); await pg.tap('#audio-toggle-btn');
  await pg.waitForTimeout(1200); can(await pg.evaluate(([k, v]) => localStorage.getItem(k) === v, [KHOA_LUU, LUU_DO[KHOA_LUU]]), 'Màn tiêu đề ghi đè save của người chơi');
  await pg.evaluate(() => { window.__dung = 0; const f = startGameplay; window.startGameplay = () => { __dung++; window.__canh = !!document.getElementById('canvas-opening'); f(); }; });
  await pg.tap('#btn-start-game'); await pg.waitForFunction(() => OpeningScene.openness > .3 || !OpeningScene.isOpen, null, { timeout: 60000 }); await choVaoGame(pg, 120000); await choMan(pg, 'off'); await anHan(pg);
  const r = await pg.evaluate(() => ({ dung: __dung, canh: __canh, cap: player.level, an: getComputedStyle(document.getElementById('opening-root')).display, mo: OpeningScene.isOpen }));
  can(r.dung === 1, `startGameplay chạy ${r.dung} lần`); can(!r.canh && !r.mo, 'Vào game mà cảnh mở đầu còn giữ WebGL'); can(r.cap === 7, `Mất cấp: còn cấp ${r.cap}`); can(r.an === 'none', 'Màn mở đầu còn che game'); sach(pg);
});

await muc('Mở đầu: thoát về tiêu đề rồi chơi tiếp, không dựng lại game', async () => {
  const pg = await mo(); await pg.evaluate(() => { window.__lan = 0; window.startGameplay = () => { __lan++; }; window.__canhGame = scene; });
  for (let i = 0; i < 2; i++) {
    const x = 3 + i; await pg.evaluate(x => { player.position.set(x, 1, 6); togglePauseMenu(true); }, x); await pg.waitForTimeout(500); await pg.evaluate(() => confirmQuitToTitle());
    await pg.waitForSelector('#start-overlay.show', { timeout: 60000 }); can(await pg.evaluate(() => isOpeningActive && isGamePaused && document.getElementById('canvas-container').classList.contains('hidden')), 'Về tiêu đề mà game còn chạy');
    // Chạm thật vào giữa màn hình, đúng như người chơi: có gì che phía trên là kẹt ngay.
    await pg.waitForTimeout(700); await pg.touchscreen.tap(420, 200); await choMan(pg, 'flying'); await pg.touchscreen.tap(300, 120); await choMan(pg, 'off'); await anHan(pg);
    const r = await pg.evaluate(() => ({ lan: __lan, cung: scene === __canhGame, x: player.position.x, dung: isGamePaused, hud: !document.getElementById('mobile-controls').classList.contains('hidden'), mo: OpeningScene.isOpen }));
    can(!r.lan && r.cung, 'Chơi tiếp mà game bị dựng lại'); can(Math.abs(r.x - x) < 1.5, `Nhân vật nhảy chỗ: x ${r.x.toFixed(1)}`); can(!r.dung && r.hud && !r.mo, 'Chơi tiếp mà game còn dừng hoặc mất nút');
  }
  const a = await pg.evaluate(() => __khung); await pg.waitForFunction(a => __khung > a + 4, a, { timeout: 30000 }); sach(pg);
});

await muc('Mở đầu trên máy tính: Enter ở ô tên, chuột không kẹt khi thoát về tiêu đề, không đi mù sau màn nạp', async () => {
  const pg = await mo({ may: MAY_TINH, luu: {}, vaoGame: false }); await pg.waitForSelector('#popup-character-name.show', { timeout: 60000 }); await pg.waitForTimeout(500);
  await pg.keyboard.type('Lan'); await pg.keyboard.press('Enter'); await pg.waitForSelector('#start-overlay.show', { timeout: 8000 }).catch(() => can(false, 'Gõ tên rồi Enter mà không qua')); await pg.waitForTimeout(700);
  await pg.keyboard.press('Enter'); await choMan(pg, 'loading'); await pg.waitForFunction(() => window.player && player.mesh && window.partyState && partyState.some(Boolean), null, { timeout: 90000 });
  await pg.evaluate(() => { window.__x0 = [player.position.x, player.position.z]; document.getElementById('opening-root').__theo = setInterval(() => { if (document.getElementById('opening-root').dataset.man === 'loading') window.__x1 = [player.position.x, player.position.z]; }, 20); });
  await pg.keyboard.down('w'); await choMan(pg, 'off'); await pg.keyboard.up('w'); const d = await pg.evaluate(() => window.__x1 ? Math.hypot(__x1[0] - __x0[0], __x1[1] - __x0[1]) : 0); can(d < .3, `Màn nạp còn che mà nhân vật đã đi ${d.toFixed(1)} m`);
  await choVaoGame(pg, 60000); can(await pg.evaluate(() => player.playerName) === 'Lan', 'Tên không được giữ'); await anHan(pg);
  await pg.mouse.click(640, 300); await pg.waitForTimeout(400); await pg.evaluate(() => togglePauseMenu(true)); await pg.waitForTimeout(600); await pg.click('#close-menu-btn'); await pg.click('#quit-confirm-confirm-btn');
  await pg.waitForSelector('#start-overlay.show', { timeout: 60000 }); await pg.waitForTimeout(700); can(!await pg.evaluate(() => document.pointerLockElement), 'Về tiêu đề mà chuột còn bị khóa');
  await pg.mouse.click(640, 300); await choMan(pg, 'flying'); await pg.mouse.click(640, 300); await choMan(pg, 'off'); sach(pg);
});

await muc('Mở đầu: máy không dựng được cảnh 3D thì vẫn vào được game', async () => {
  const pg = await mo({ luu: LUU_DO, vaoGame: false }); await pg.addInitScript(() => { let v; Object.defineProperty(window, 'OpeningScene', { get: () => v, set: o => { v = o; o.open = () => false; } }); }); await pg.reload();
  await pg.waitForSelector('#start-overlay.show', { timeout: 60000 }); await pg.tap('#btn-start-game'); await choVaoGame(pg, 120000); sach(pg);
});

// ---- Vòng 6: nguyên tố và phản ứng
const SAN_NT = () => { window.requestAnimationFrame = () => 0; const z = new THREE.Vector3(0, 0, 1), R = Object.values(CHARACTER_ROSTER), N = el => R.find(r => r.element === el);
  window.__den = enemies.find(e => e.isElementTotem && e.puzzle.element === 'Pyro' && !e.lit);
  window.__nt = { N, buoc(s) { for (let i = 0; i < Math.round(s * 60); i++) Elements.update(1 / 60); },
    ra(ds, hp = 1e5) { enemies.slice().forEach(e => { if (!e.isElementTotem && e.dispose) e.dispose(); }); enemies.length = 0; return ds.map(([x, zz, loai]) => { const q = loai === 'slime' ? new Slime(x, zz, false) : loai === 'hinh_nom' ? new Enemy(x, zz) : EnemyFramework.spawnFieldEnemy('alpha_brawler', x, zz); if (!enemies.includes(q)) enemies.push(q); q.hp = q.maxHp = hp; return q; }); },
    danh(q, el, kind = 'skill', a = 100, loai = 'light') { const h = q.hp; q.takeDamage(a, z, false, withDamageSource({ type: loai }, N(el), kind)); return h - q.hp; } }; };

await muc('Nguyên tố: bốn phản ứng đúng luật (hệ số, tiêu hao, lan, thời gian tan, nhịp bám)', async () => {
  const pg = await mo(); await pg.evaluate(SAN_NT); const loi = await pg.evaluate(() => {
    const L = [], T = __nt, gan = (a, b, s, ten) => { if (Math.abs(a - b) > s) L.push(`${ten}: ${typeof a === 'number' ? Math.round(a * 1000) / 1000 : a} thay vì ${b}`); }, A = q => Elements.getAuras(q), het = (q, ten) => { if (Object.keys(A(q)).length) L.push(ten + ': còn ' + JSON.stringify(A(q))); };
    for (const loai of ['quái', 'slime']) { let q, r, h; const ra = ds => T.ra(ds.map(d => [...d, loai]));
      [q] = ra([[0, 6]]); gan(T.danh(q, 'Hydro'), 100, 0, loai + ' Thủy đầu tiên'); gan(A(q).Hydro, .8, 1e-6, 'Thủy bám'); gan(T.danh(q, 'Pyro'), 150, 0, loai + ' Hỏa vào Thủy'); gan(A(q).Hydro, .3, 1e-6, 'Hỏa ăn Thủy'); if (A(q).Pyro) L.push('Bốc Hơi để lại Hỏa');
      [q] = ra([[0, 6]]); T.danh(q, 'Pyro'); gan(T.danh(q, 'Hydro'), 200, 0, loai + ' Thủy vào Hỏa'); het(q, 'Thủy vào Hỏa');
      const qt = Elements.reactionDamage('overloaded', 'x'), dc = Elements.reactionDamage('electroCharged', 'x'), kt = Elements.reactionDamage('swirl', 'x'); gan(qt, Math.round(17.17 * 2.75 * ELEMENT_CONFIG.reactionScale), 0, 'Quá Tải cấp 1');
      [q, r] = ra([[0, 6], [2, 6]]); const xa = T.ra.length && new Enemy(0, 20); enemies.push(xa); T.danh(q, 'Pyro'); h = r.hp; const sq = q.damageEventSeq; gan(T.danh(q, 'Electro'), 100 + qt, 0, loai + ' Quá Tải con chính'); gan(h - r.hp, qt, 0, loai + ' Quá Tải con bên cạnh'); het(q, 'Quá Tải'); if (xa.lastDamageAmount) L.push('Quá Tải trúng con cách 14 m');
      if (r.damageEventSeq) L.push('sát thương phản ứng bị tính là damage event'); if (q.damageEventSeq !== sq + 1 || q.lastDamageSource.sourceType !== 'character') L.push('phản ứng ghi đè nguồn đòn đánh');
      [q, r] = ra([[0, 6], [2, 6]]); T.danh(q, 'Hydro'); T.danh(r, 'Hydro'); T.danh(q, 'Electro'); if (!A(q).Hydro || !A(q).Electro) L.push('Điện Cảm không để hai nguyên tố cùng bám'); h = [q.hp, r.hp]; T.buoc(.1); gan(h[0] - q.hp, dc, 0, loai + ' Điện Cảm nhịp đầu'); gan(h[1] - r.hp, dc, 0, loai + ' Điện Cảm lan sang quái ướt'); T.buoc(.2); gan(h[0] - q.hp, dc, 0, 'Điện Cảm giật dồn hơn 0,4 giây');
      // Giật liên tục: đủ nhịp, không có khoảng lặng dài, tổng vẫn cỡ hai nhịp hệ số 2 của Genshin.
      let nhip = 1, lang = .3, dai = 0, truoc = q.hp; for (let i = 0; i < 300; i++) { T.buoc(1 / 60); lang += 1 / 60; if (q.hp !== truoc) { dai = Math.max(dai, lang); lang = 0; nhip++; truoc = q.hp; } } if (nhip < 5 || nhip > 7 || dai > .45) L.push(`Điện Cảm ${nhip} nhịp, lặng dài nhất ${dai.toFixed(2)} giây`); const tong = h[0] - q.hp, gs = 17.17 * 4 * ELEMENT_CONFIG.reactionScale; if (Math.abs(tong - gs) > gs * .25) L.push(`Điện Cảm tổng ${tong} lệch xa ${gs.toFixed(0)}`); het(q, 'Điện Cảm');
      [q, r] = ra([[0, 6], [2, 6]]); T.danh(q, 'Hydro'); T.danh(q, 'Electro'); h = r.hp; T.buoc(3); if (r.hp !== h) L.push('Điện Cảm lan sang quái khô');
      for (const el of ['Hydro', 'Pyro', 'Electro']) { [q, r] = ra([[0, 6], [3, 6]]); T.danh(q, el); h = r.hp; gan(T.danh(q, 'Anemo'), 100 + kt, 0, 'Khuếch Tán ' + el); gan(h - r.hp, el === 'Hydro' ? 0 : kt, 0, 'Khuếch Tán lan ' + el); gan(A(r)[el] || 0, .8, 1e-6, el + ' lan sang'); gan(A(q)[el] || 0, .3, 1e-6, 'Phong ăn ' + el); if (A(q).Anemo || A(r).Anemo) L.push('Phong bám lên quái'); }
      [q, r] = ra([[0, 6], [3, 6]]); T.danh(q, 'Pyro'); T.danh(r, 'Hydro'); h = r.hp; T.danh(q, 'Anemo'); gan(h - r.hp, Math.round(kt * 1.5), 0, 'Hỏa lan vào quái ướt phải Bốc Hơi');
      // Cả bầy cùng ướt rồi cùng dính Lôi: mỗi con vẫn chịu như khi đứng một mình, không nhân theo số quái.
      const bay = ra([[0, 6], [1.5, 6], [0, 7.5], [1.5, 7.5], [3, 6], [3, 7.5]]); bay.forEach(e => T.danh(e, 'Hydro')); bay.forEach(e => T.danh(e, 'Electro')); const m0 = bay.map(e => e.hp); T.buoc(5); bay.forEach((e, i) => { if (Math.abs(m0[i] - e.hp - tong) > dc * 2) L.push(`${loai} Điện Cảm cả bầy, con ${i + 1}: ${m0[i] - e.hp}, đứng một mình chỉ ${tong}`); });
      // Cả bầy cùng cháy rồi cùng dính Lôi: sáu vụ nổ chồng nhau, mỗi con chỉ ăn sát thương một lần.
      const no = ra([[0, 6], [1.5, 6], [0, 7.5], [1.5, 7.5], [3, 6], [3, 7.5]]); no.forEach(e => T.danh(e, 'Pyro')); const m1 = no.map(e => e.hp); no.forEach(e => T.danh(e, 'Electro')); no.forEach((e, i) => gan(m1[i] - e.hp, 100 + qt, 0, `${loai} Quá Tải cả bầy, con ${i + 1}`));
      // Lan ba nguyên tố trong cùng một nhịp: giới hạn tính riêng từng loại. Thủy lan vào quái dính Lôi thì ra Điện Cảm.
      [q, r] = ra([[0, 6], [3, 6]]); T.danh(q, 'Hydro'); T.danh(r, 'Electro'); h = r.hp; T.danh(q, 'Anemo'); gan(h - r.hp, 0, 0, 'Thủy lan không gây sát thương'); T.buoc(.1); gan(h - r.hp, dc, 0, 'Thủy lan vào quái dính Lôi');
      [q] = ra([[0, 6]]); T.danh(q, 'Hydro'); T.buoc(9.3); if (!A(q).Hydro) L.push('Thủy tan trước 9,5 giây'); T.buoc(.4); het(q, 'Quá 9,5 giây');
      [q] = ra([[0, 6]]); const n = []; for (let i = 0; i < 7; i++) { q.elementState && (q.elementState.auras = {}); T.danh(q, 'Hydro'); n.push(A(q).Hydro ? 1 : 0); } if (n.join('') !== '1001001') L.push('nhịp bám ' + n.join('')); q.elementState.auras = {}; T.buoc(2.6); T.danh(q, 'Hydro'); if (!A(q).Hydro) L.push('sau 2,5 giây không bám lại'); }
    let [q] = T.ra([[0, 6]]); ['Hydro', 'Pyro', 'Electro', 'Anemo', 'Physical'].forEach(el => { T.danh(q, el, 'normal'); if (el !== 'Electro') T.danh(q, el, 'plunge'); }); het(q, 'đòn thường'); T.danh(q, 'Physical', 'skill'); T.danh(q, 'Physical', 'burst'); het(q, 'nhân vật vật lý');
    // Một đòn vùng trúng cả bầy: tên phản ứng chỉ hiện một lần, và nằm dưới hàng HUD trên cùng.
    const chu = [], g = window.spawnDamageNumber; window.spawnDamageNumber = function (p, a, s) { if (s === 're_vaporize') chu.push(p.clone().project(camera)); return g.apply(this, arguments); };
    const b2 = T.ra([[0, 6], [1, 6], [2, 6]]); b2.forEach(e => T.danh(e, 'Hydro')); b2.forEach(e => T.danh(e, 'Pyro')); window.spawnDamageNumber = g; if (chu.length !== 1) L.push('tên phản ứng hiện ' + chu.length + ' lần cho một đòn'); if (chu.some(s => s.z < 1 && s.y > .36)) L.push('chữ phản ứng chui vào HUD');
    return [...new Set(L)].slice(0, 6); });
  can(!loi.length, loi.join('; ')); sach(pg);
});

await muc('Nguyên tố: hạ gục bằng phản ứng, hình nộm, đèn gió, và thêm nguyên tố mới chỉ bằng dữ liệu', async () => {
  const pg = await mo(); await pg.evaluate(SAN_NT); const loi = await pg.evaluate(() => {
    const L = [], T = __nt, A = q => Elements.getAuras(q); let chet = 0; const goc = window.onEnemyKilled; window.onEnemyKilled = function () { chet++; return goc && goc.apply(this, arguments); };
    // Một nổ hạ hai con: mỗi con chỉ tính chết một lần, và phản ứng trên con đã chết không báo lỗi.
    let [q, r] = T.ra([[0, 6, 'slime'], [1.5, 6, 'slime']], 20); T.danh(q, 'Pyro', 'skill', 1); T.danh(q, 'Electro', 'skill', 1); if (q.alive || r.alive || chet !== 2) L.push(`nổ hạ hai slime mà tính ${chet} con`);
    chet = 0;[q, r] = T.ra([[0, 6], [1.5, 6]], 30); T.danh(q, 'Hydro', 'skill', 1); T.danh(r, 'Hydro', 'skill', 1); T.danh(q, 'Electro', 'skill', 1); T.buoc(3); if (q.alive || r.alive || chet !== 2) L.push(`Điện Cảm hạ hai quái mà tính ${chet} con`); T.danh(q, 'Pyro'); if (Object.keys(A(q)).length) L.push('quái đã chết vẫn bám nguyên tố');
    chet = 0;[q, r] = T.ra([[0, 6], [1.5, 6]], 50); T.danh(q, 'Pyro', 'skill', 1); T.danh(q, 'Electro', 'skill', 999); if (chet !== 1 || r.hp === 50) L.push('đòn kết liễu không nổ sang con bên cạnh'); window.onEnemyKilled = goc;
    [q] = T.ra([[0, 6, 'hinh_nom']]); T.danh(q, 'Hydro'); if (!A(q).Hydro) L.push('hình nộm không bám nguyên tố');
    // Nổ Quá Tải cạnh lò Hỏa: lò không dính nguyên tố, không bị thắp bởi sát thương phản ứng.
    const F = __den.fixed;[q] = T.ra([[F.x + 1.5, F.z]]); q.position.set(F.x + 1.5, F.y, F.z); enemies.push(__den); T.danh(q, 'Electro'); T.danh(q, 'Pyro'); if (q.hp > 1e5 - 210) L.push('chưa nổ được cạnh lò'); if (__den.lit || Object.keys(A(__den)).length) L.push('nổ Quá Tải thắp luôn đèn gió bên cạnh');
    // Thêm một nguyên tố và một phản ứng chưa từng có: không sửa dòng code nào.
    ELEMENTS.Thu = { name: 'Thử', vfx: 'pyro', sticks: true, fill: '#fff', stroke: '#000', glow: '#fff', icon: 'drop' };
    REACTIONS.thu = { name: 'Thử Nghiệm', kind: 'blast', fill: '#fff', stroke: '#000', mult: 1, damageAs: 'Thu', radius: 3, impact: 'light', pairs: [{ trigger: 'Thu', aura: 'Hydro', consume: 1 }] };
    const me = { id: 'nv_thu', element: 'Thu', weapon: { type: 'sword' } }; [q, r] = T.ra([[0, 6], [2, 6]]); T.danh(q, 'Hydro'); const h = [q.hp, r.hp]; q.takeDamage(10, new THREE.Vector3(0, 0, 1), false, withDamageSource(null, me, 'skill')); const d = Elements.reactionDamage('thu', 'x'); if (h[0] - q.hp !== 10 + d || h[1] - r.hp !== d || Object.keys(A(q)).length) L.push('nguyên tố mới thêm bằng dữ liệu không chạy');
    q.takeDamage(10, new THREE.Vector3(0, 0, 1), false, withDamageSource(null, me, 'burst')); if (!A(q).Thu) L.push('nguyên tố mới không bám'); T.buoc(.1); delete ELEMENTS.Thu; delete REACTIONS.thu;
    return L; });
  can(!loi.length, loi.join('; ')); sach(pg);
});

await muc('Nguyên tố: trên điện thoại, kỹ năng Thủy rồi đổi người bắn Hỏa thì ra Bốc Hơi, có biểu tượng và chữ', async () => {
  const pg = await mo(); await choTrong(pg); await pg.evaluate(() => { Party.commit(['traveler_hydro', 'archer_test', 'polearm_test', 'anemo_sword']); window.__chu = []; const g = window.spawnDamageNumber; window.spawnDamageNumber = function (p, a, s) { __chu.push([String(a), s]); return g.apply(this, arguments); };
    const q = window.__q = EnemyFramework.spawnFieldEnemy('alpha_crusher', player.position.x, player.position.z + 3); q.hp = q.maxHp = 1e7; q.stats.atk = 0; const h = new THREE.Vector3(); (function f() { camera.getWorldDirection(h); h.y = 0; h.normalize(); q.position.x = player.position.x + h.x * 2.6; q.position.z = player.position.z + h.z * 2.6; requestAnimationFrame(f); })(); });
  await khung(pg, 12); const nut = async id => { const r = await pg.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id); await pg.touchscreen.tap(...r); };
  const doi = async (dk, loi, ms = 30000) => { for (const het = Date.now() + ms; ;) { const r = await dk(); if (r) return r; can(Date.now() < het, loi); await pg.waitForTimeout(300); } };
  await doi(async () => { await nut('mobile-skill-btn'); await pg.waitForTimeout(500); return pg.evaluate(() => !!Elements.getAuras(__q).Hydro); }, 'Bấm kỹ năng Thủy mà quái không dính Thủy');
  await khung(pg, 2); const icon = await pg.evaluate(() => { const s = scene.children.filter(o => o.name === 'element_icon' && o.userData.on); return s.map(o => [o.userData.element, Math.round((o.position.y - __q.position.y) * 10) / 10, Math.hypot(o.position.x - __q.position.x, o.position.z - __q.position.z) < .6]); });
  can(icon.length === 1 && icon[0][0] === 'Hydro' && icon[0][1] > .8 && icon[0][2], 'Biểu tượng trên đầu quái sai: ' + JSON.stringify(icon));
  // Đổi sang Archer bằng nút, rồi Nộ (quạt lửa).
  const o = await pg.evaluate(() => { const r = document.querySelector('#party-switch-temp [data-party-slot="1"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await doi(async () => { if (await pg.evaluate(() => Party.getActiveIndex()) === 1) return true; await pg.touchscreen.tap(...o); await pg.waitForTimeout(500); return false; }, 'Không đổi được nhân vật');
  await doi(async () => { await pg.evaluate(() => { player.energy = player.maxEnergy; if (!Elements.getAuras(__q).Hydro) Elements.applyAura(__q, 'Hydro', 1); }); await nut('mobile-burst-btn'); await pg.waitForTimeout(600); return pg.evaluate(() => __chu.some(c => c[1] === 're_vaporize')); }, 'Nộ Hỏa vào quái dính Thủy mà không Bốc Hơi');
  const c = await pg.evaluate(() => __chu); can(c.some(x => x[0] === 'Bốc Hơi') && c.some(x => x[1] === 'el_Pyro_amp') && c.some(x => x[1].startsWith('el_Hydro')), 'Thiếu chữ hoặc số có màu: ' + JSON.stringify(c.slice(-6)));
  await pg.evaluate(() => { __q.hp = 1; __q.takeDamage(99, new THREE.Vector3(0, 0, 1), false, null); }); await khung(pg, 3); can(await pg.evaluate(() => !scene.children.some(o => o.name === 'element_icon' && o.userData.on)), 'Quái chết mà biểu tượng còn treo'); sach(pg);
});

await muc('Hiệu ứng nguyên tố: Quá Tải hất văng mạnh hơn mọi đòn trọng kiếm, kể cả quái nặng và quái đang ra đòn', async () => {
  const pg = await mo(); await pg.evaluate(SAN_NT); const r = await pg.evaluate(() => {
    const L = [], so = [], T = __nt, clay = Object.values(CHARACTER_ROSTER).find(r => (r.weapon || {}).type === 'claymore'); player.position.set(0, .9, -44); player.invulnTimer = 1e9;      // đứng xa để quái không tự chạy lại
    const do1 = (tao, don, truoc) => { T.ra([]); const q = tao(); if (!enemies.includes(q)) enemies.push(q); q.hp = q.maxHp = 1e6; for (let i = 0; i < 60; i++) q.update(1 / 60); if (truoc) truoc(q); const a = q.position.clone(); don(q); let xa = 0, cao = 0; for (let i = 0; i < 60; i++) { q.update(1 / 60); xa = Math.max(xa, q.position.z - a.z); cao = Math.max(cao, q.position.y - a.y); } return [xa, cao]; };
    const qt = q => { T.danh(q, 'Pyro', 'skill', 1); T.danh(q, 'Electro', 'skill', 1); };
    for (const [ten, tao] of [['slime nhỏ', () => new Slime(0, 6, false)], ['slime lớn', () => new Slime(0, 6, true)], ['đấu sĩ', () => EnemyFramework.spawnFieldEnemy('alpha_brawler', 0, 6)], ['cự thạch', () => EnemyFramework.spawnFieldEnemy('alpha_crusher', 0, 6)]]) {
      const k = ['medium', 'heavy', 'launch'].map(l => do1(tao, q => q.takeDamage(5, new THREE.Vector3(0, 0, 1), false, withDamageSource({ type: l }, clay, 'skill')))), max = Math.max(...k.map(x => x[0])), cao = Math.max(...k.map(x => x[1])), [x, y] = do1(tao, qt);
      so.push(`${ten} ${x.toFixed(1)} m (trọng kiếm ${max.toFixed(1)})`); if (x < 3 || x < max * 1.2) L.push(`${ten}: Quá Tải chỉ đẩy ${x.toFixed(1)} m, trọng kiếm ${max.toFixed(1)} m`); if (y < .6 || y < cao - .05) L.push(`${ten}: Quá Tải chỉ hất cao ${y.toFixed(1)} m`); }
    let tt = ''; const [x] = do1(() => EnemyFramework.spawnFieldEnemy('alpha_crusher', 0, 6), q => { qt(q); tt = q.combatState; }, q => { q.combatState = 'attack'; }); if (tt !== 'stagger') L.push('Quá Tải không ngắt được đòn đang đánh: ' + tt); if (x < 3) L.push('quái đang ra đòn thì Quá Tải không hất được: ' + x.toFixed(1));
    // Một đòn vùng trúng cả bầy đang cháy: con nào cũng phải văng, không chỉ con đầu. Rồi trúng thêm đòn nhẹ và Điện Cảm khi đang bay thì vẫn bay tiếp.
    const cho = [[0, 6], [2, 6], [-2, 6], [1, 8], [-1, 8]]; for (const [ten, tao] of [['slime nhỏ', (x, z) => new Slime(x, z, false)], ['cự thạch', (x, z) => EnemyFramework.spawnFieldEnemy('alpha_crusher', x, z)]]) {
      T.ra([]); const bay = cho.map(([x, z]) => { const q = tao(x, z); if (!enemies.includes(q)) enemies.push(q); q.hp = q.maxHp = 1e6; return q; }); for (let i = 0; i < 60; i++) bay.forEach(q => q.update(1 / 60)); bay.forEach(q => T.danh(q, 'Pyro', 'skill', 1)); for (let i = 0; i < 60; i++) { bay.forEach(q => q.update(1 / 60)); Elements.update(1 / 60); }
      const a = bay.map(q => q.position.clone()), xa = bay.map(() => 0), dien = Object.values(CHARACTER_ROSTER).find(r => r.element === 'Electro'); bay.forEach(q => q.takeDamage(5, new THREE.Vector3(0, 0, 1), false, withDamageSource({ type: 'medium' }, dien, 'burst')));
      for (let i = 0; i < 60; i++) { if (i === 6) bay.forEach(q => q.takeDamage(5, new THREE.Vector3(0, 0, 1), false, withDamageSource({ type: 'light' }, clay, 'normal'))); bay.forEach((q, k) => { q.update(1 / 60); xa[k] = Math.max(xa[k], Math.hypot(q.position.x - a[k].x, q.position.z - a[k].z)); }); Elements.update(1 / 60); }
      so.push(`cả bầy ${ten} ${Math.min(...xa).toFixed(1)}–${Math.max(...xa).toFixed(1)} m`); if (Math.min(...xa) < 2.5) L.push(`một đòn trúng cả bầy ${ten}: có con chỉ văng ${Math.min(...xa).toFixed(1)} m`); }
    return { L, so }; });
  can(!r.L.length, r.L.join('; ')); sach(pg); return r.so.join(', ');
});

await muc('Hiệu ứng nguyên tố: mỗi phản ứng vẽ hình riêng, Điện Cảm có tia liên tục, xong thì dọn sạch, không thêm nhiều lệnh vẽ', async () => {
  const pg = await mo(); await pg.evaluate(SAN_NT); const loi = await pg.evaluate(() => {
    const L = [], T = __nt, S = () => ElementFx.stats(), buoc = s => { for (let i = 0; i < Math.round(s * 60); i++) { Elements.update(1 / 60); ElementFx.update(1 / 60); } }, goi = []; ElementFx.update(1 / 60); camera.position.set(0, 4, -2); camera.lookAt(0, 1, 6); camera.updateMatrixWorld(true);
    Object.keys(ElementFx.PRESETS).forEach(k => { const g = ElementFx.PRESETS[k]; ElementFx.PRESETS[k] = o => { goi.push(k); g(o); }; }); const co = k => { const r = goi.includes(k); goi.length = 0; return r; };
    const ve = () => { const g = renderer.getContext(); renderer.render(scene, camera); return renderer.info.render.calls; }; const r0 = ve();
    // Quái đang dính nguyên tố phải thấy được khi chưa có phản ứng nào.
    for (const el of ['Hydro', 'Pyro', 'Electro']) { const [q] = T.ra([[0, 6]]); buoc(2); T.danh(q, el); buoc(.8); let tb = 0; for (let i = 0; i < 300; i++) { buoc(1 / 60); const s = S(); tb += (s.particles + s.bolts * 3) / 300; } if (tb < 5) L.push(`${el} bám mà gần như không có hình (trung bình ${tb.toFixed(1)})`); }
    let q, r;[q] = T.ra([[0, 6]]); buoc(3); T.danh(q, 'Pyro'); T.danh(q, 'Hydro'); buoc(.1); if (!co('steam') || S().particles < 15) L.push('Bốc Hơi thiếu hơi nước');
    [q] = T.ra([[0, 6]]); buoc(3); T.danh(q, 'Pyro'); T.danh(q, 'Electro'); buoc(.1); let s = S(); if (!co('plasma') || s.particles < 30 || s.bolts < 6 || !s.rings) L.push('Quá Tải thiếu lửa hoặc sét: ' + JSON.stringify(s));
    [q, r] = T.ra([[0, 6], [3, 6]]); buoc(3); T.danh(q, 'Electro'); T.danh(q, 'Anemo'); buoc(.4); s = S(); if (!co('vortex') || !s.funnels || s.particles < 30) L.push('Khuếch Tán thiếu lốc: ' + JSON.stringify(s));
    [q, r] = T.ra([[0, 6], [2.5, 6]]); buoc(3); T.danh(q, 'Hydro'); T.danh(r, 'Hydro'); T.danh(q, 'Electro'); buoc(.1); let dut = 0, n = 0; while (q.elementState && Object.keys(q.elementState.shock).length && n++ < 400) { buoc(1 / 60); if (!S().bolts) dut++; } if (!co('pulse') || n < 100) L.push(`Điện Cảm chỉ kéo dài ${(n / 60).toFixed(1)} giây`); if (dut > 2) L.push(`Điện Cảm đứt tia ${dut} khung`);
    const r1 = ve(); if (r1 - r0 > 60) L.push(`hiệu ứng thêm ${r1 - r0} lệnh vẽ`);
    // Cả bầy cùng nổ: không vượt số tia và vòng đã cấp.
    const bay = T.ra([[0, 5], [1.5, 5], [0, 6.5], [1.5, 6.5], [3, 5], [3, 6.5]]); bay.forEach(e => { T.danh(e, 'Hydro'); T.danh(e, 'Electro'); }); buoc(.5); bay.forEach(e => { T.danh(e, 'Pyro'); T.danh(e, 'Anemo'); }); buoc(.1); s = S(); if (s.bolts > ELEMENT_FX_CONFIG.bolts || s.rings > ELEMENT_FX_CONFIG.rings) L.push('vượt số hiệu ứng đã cấp: ' + JSON.stringify(s));
    // Hạt phải lên được màn hình thật, kể cả khi khung ngay sau phản ứng là khung dừng hình (vẽ mà không gọi update).
    const khoi = scene.children.find(c => c.isPoints && c.name === 'element_fx'), gl = renderer.getContext(), anh = () => { renderer.render(scene, camera); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
    for (const [ten, x, y] of [['Bốc Hơi', 'Pyro', 'Hydro'], ['Quá Tải', 'Pyro', 'Electro'], ['Khuếch Tán', 'Pyro', 'Anemo']]) {
      [q] = T.ra([[0, 6]]); buoc(4); T.danh(q, x); buoc(.5); ve(); T.danh(q, y); ve(); delete q.elementState; buoc(.2); khoi.visible = true; const a = anh(); khoi.visible = false; const b = anh(); khoi.visible = true; let k = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) k++;
      const pt = k / (a.length / 4) * 100; if (pt < .3) L.push(`${ten}: hạt chỉ phủ ${pt.toFixed(2)}% màn hình khi có dừng hình`); }
    T.ra([]); buoc(4); s = S(); if (s.particles || s.bolts || s.rings || s.funnels) L.push('hết phản ứng mà còn sót hình: ' + JSON.stringify(s)); return L; });
  can(!loi.length, loi.join('; ')); await pg.waitForTimeout(300); sach(pg);
});

// ---- Vòng 5: leo vách
await muc('Leo vách: mặt nào cũng trèo lên được đỉnh, ở mọi tốc độ khung hình', async () => {
  const pg = await mo(); const r = await pg.evaluate(() => {
    // Dừng vòng lặp của game rồi tự bước vật lý, để thử đúng nhịp của máy nhanh mà máy kiểm tra không chạy nổi.
    window.requestAnimationFrame = () => 0; enemies.length = 0; const P = player, hw = P.width / 2, hd = P.depth / 2, hh = P.height / 2, mat = [];
    const vuong = (x, y, z, tru) => obstacles.some(o => o !== tru && x + hw > o.aabb.minX && x - hw < o.aabb.maxX && z + hd > o.aabb.minZ && z - hd < o.aabb.maxZ && y + hh > o.aabb.minY && y - hh < o.aabb.maxY);
    obstacles.forEach((o, i) => { const a = o.aabb; if (a.maxY - a.minY < 1.2) return; for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const f of [.3, .7]) {
      const x = nx ? (nx > 0 ? a.maxX + hw + .01 : a.minX - hw - .01) : a.minX + (a.maxX - a.minX) * f, z = nz ? (nz > 0 ? a.maxZ + hd + .01 : a.minZ - hd - .01) : a.minZ + (a.maxZ - a.minZ) * f, y = a.maxY - 1.2 + hh;
      if (getTerrainHeight(x, z) > a.maxY - .9 || vuong(x, y, z, o) || clampPlayerToPlayArea({ position: new THREE.Vector3(x, y, z), velocity: new THREE.Vector3() })) continue; mat.push({ i, a, nx, nz, x, y, z }); } });
    let c = 0; const thu = (m, hz, kieu, lech) => { Object.assign(P, { isDead: false, isDrowning: false, isSwimming: false, isGrounded: false, isGliding: false, isPlunging: false, isDashing: false, coyoteTimer: 0, wasGrounded: false, jumpRequested: false, stamina: 100, hp: P.maxHp, fallStartY: -1e3 });
      P.position.set(m.x, m.y - lech, m.z); P.mesh.position.copy(P.position); startClimbing(new THREE.Vector3(m.nx, 0, m.nz)); joystickActive = true; joystickDelta.x = 0; joystickDelta.y = -1; let nhay = 0;
      for (let t = 0, d; t < 1.6; t += d) { d = 1 / hz * (.85 + ((++c * 104729) % 100) / 100 * .3); const b = P.position.y - hh;
        if (kieu === 'nhảy' && !nhay && b > m.a.maxY - .9) { P.jumpRequested = true; nhay = 1; }
        if (kieu === 'bấm dồn' && !P.isClimbing) { P.jumpRequested = true; activateGlider(); }
        if (kieu === 'bấm Đánh' && P.ledge) handleAttackInput();
        updatePhysics(d); if (!P.isClimbing && t > .1) { joystickActive = false; joystickDelta.y = 0; } if (P.isGrounded && !P.isClimbing) break; }
      joystickActive = false; joystickDelta.y = 0; if (P.isGliding) deactivateGlider(); 
      for (let i = 0; i < 18; i++) updatePhysics(1 / 60);      // buông tay 0,3 giây: phải đứng yên được
      // Đứng trên đỉnh, và tâm người đã vào trong mép chứ không chênh vênh ở rìa (trừ khi bậc trên đã chặn ngay sau mép, hoặc đã lên luôn bậc trên).
      const vao = m.nx ? (m.nx > 0 ? m.a.maxX - P.position.x : P.position.x - m.a.minX) : (m.nz > 0 ? m.a.maxZ - P.position.z : P.position.z - m.a.minZ), chan = vuong(P.position.x - m.nx * .3, P.position.y + .4, P.position.z - m.nz * .3, null); return P.position.y - hh > m.a.maxY - .1 && (vao > .05 || chan || P.position.y - hh > m.a.maxY + .3); };
    const hong = {}; let n = 0; for (const hz of [60, 45, 30, 12]) for (const kieu of ['leo', 'nhảy', 'bấm dồn', 'bấm Đánh']) mat.forEach((m, k) => { n++; if (!thu(m, hz, kieu, (k % 3) * .11)) { const q = `${kieu} ${hz} fps`; hong[q] = (hong[q] || 0) + 1; } });
    return { n, mat: mat.length, vat: new Set(mat.map(m => m.i)).size, hong }; });
  can(r.vat >= 30, 'Quá ít vách để thử: ' + r.vat); can(!Object.keys(r.hong).length, `Rớt ${Object.entries(r.hong).map(([k, v]) => `${k}: ${v}/${r.mat}`).join(', ')}`); sach(pg); return `${r.vat} vật, ${r.n} lần leo`;
});

await muc('Leo vách: trên điện thoại kéo joystick từ chân vách lên tới đỉnh, buông tay vẫn đứng yên', async () => {
  const pg = await mo(); await choTrong(pg); const cdp = await pg.context().newCDPSession(pg), cham = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  // Vách thấp ở Camp A, tiến vào từ phía Đông (máy quay nhìn thẳng vào vách).
  const a = await pg.evaluate(() => { enemies.length = 0; const a = obstacles.find(o => Math.abs(o.aabb.minX - 29.7) < .1 && Math.abs(o.aabb.maxX - 33.3) < .1).aabb, x = a.maxX + 1.4, z = -15.4; player.position.set(x, getInitialGroundY(x, z, .4, .4) + player.height / 2 + .05, z); player.velocity.set(0, 0, 0); Object.assign(cameraState, { targetTheta: Math.PI / 2, currentTheta: Math.PI / 2, targetPhi: .3, currentPhi: .3 }); return { top: a.maxY, minX: a.minX, maxX: a.maxX }; }); await khung(pg, 6);
  const j = await pg.locator('#joystick-container').boundingBox(), x = j.x + j.width / 2, y = j.y + j.height / 2; await cham('touchStart', [{ x, y, id: 1 }]); await cham('touchMove', [{ x, y: y - 45, id: 1 }]);
  can(await pg.waitForFunction(() => player.isClimbing, null, { timeout: 40000 }).catch(() => null), 'Kéo joystick vào vách mà không bám');
  const len = await pg.waitForFunction(() => !player.isClimbing, null, { timeout: 60000 }).catch(() => null); await cham('touchEnd', []); can(len, 'Leo mãi không hết vách');
  await khung(pg, 14); const r = await pg.evaluate(() => ({ b: player.position.y - player.height / 2, x: player.position.x, dat: player.isGrounded, hp: player.hp === player.maxHp })); can(r.b > a.top - .1 && r.dat && r.x < a.maxX && r.hp, `Lên tới mép rồi vẫn rớt: chân ${r.b.toFixed(2)} m, mép ${a.top.toFixed(2)} m`); sach(pg);
});

// ---- Vòng 4: đồ họa thế giới. Hình đổi, luật chơi và chỗ chạm được thì không.
await muc('Thế giới: vẽ nhẹ ở mọi khu, bóng nắng đi theo người chơi', async () => {
  const pg = await mo({ truyVan: '?perf=1' }), nang = [], loi = [];
  for (const [ten, x, z, th] of [['trại', 0, 3, .6], ['phía Đông', 14, 10, .9], ['Hồ Gương', -24, 30, -.9], ['Rừng Tây', -20, -22, 2.2], ['Cổng Gió', 5, -22, .15], ['Bến Diều', 9, -62.5, .5], ['Đài Vọng Phong', 6, -116, .1]]) {
    await pg.evaluate(([x, z, th]) => { player.position.set(x, getInitialGroundY(x, z, .4, .4) + player.height / 2 + .05, z); player.velocity.set(0, 0, 0); Object.assign(cameraState, { targetTheta: th, currentTheta: th, targetPhi: .33, currentPhi: .33, targetDistance: 10.5, currentDistance: 10.5 }); perfHud.reset && perfHud.reset(); }, [x, z, th]);
    await khung(pg, 14); await pg.waitForTimeout(1100); await khung(pg, 2);
    const r = await pg.evaluate(() => { const s = perfHud.snapshot(), n = WorldLook.sun; return { v: Math.round(s.drawCalls.main + s.drawCalls.shadow), t: Math.round(s.triangles), d: n.target.position.distanceTo(player.position), co: scene.children.filter(o => o.name === 'look_grass' && o.visible).length }; });
    nang.push(`${ten} ${r.v}/${Math.round(r.t / 1000)}k`);
    if (r.v > NGUONG.lenhVe) loi.push(`${ten}: ${r.v} lệnh vẽ`); if (r.t > NGUONG.tamGiac) loi.push(`${ten}: ${r.t} tam giác`); if (r.d > 1.5) loi.push(`${ten}: bóng nắng không đi theo (${r.d.toFixed(1)} m)`); if (!r.co) loi.push(`${ten}: không có cỏ quanh người`); if (r.co > 45) loi.push(`${ten}: cỏ xa vẫn vẽ (${r.co} mảng)`);
  }
  can(!loi.length, loi.join('; ')); sach(pg); return nang.join(', ');
});

await muc('Thế giới: hình nhìn thấy khớp với chỗ chạm được', async () => {
  const pg = await mo(); const r = await pg.evaluate(() => {
    const l = [], rc = new THREE.Raycaster(), D = new THREE.Vector3(0, -1, 0), b = new THREE.Box3(), dat = []; scene.updateMatrixWorld(true); scene.traverse(o => { if (o.name === 'look_ground') dat.push(o); });
    // Cả lưới dày (ô đang đứng) lẫn lưới thưa (ô ở xa) đều phải kín và bám địa hình.
    dat.forEach(o => { o.__r = [o.geometry.drawRange.start, o.geometry.drawRange.count]; });
    for (const thua of [false, true]) { const sai = thua ? .6 : .22; dat.forEach(o => { const t = WorldLook.tileRange(o); o.geometry.setDrawRange(...(thua ? [t.full, t.thin] : [0, t.full])); });
      for (let i = 0; i < 240; i++) { const x = ((i * 37.13) % 99) - 49.5, z = ((i * 53.71) % 99) - 49.5; rc.set(new THREE.Vector3(x, 30, z), D); const h = rc.intersectObjects(dat)[0], k = thua ? 'lưới thưa: ' : ''; if (!h) l.push(`${k}không có đất ở ${x.toFixed(0)},${z.toFixed(0)}`); else if (Math.abs(h.point.y - getTerrainHeight(x, z)) > sai) l.push(`${k}đất lệch ${(h.point.y - getTerrainHeight(x, z)).toFixed(2)} m ở ${x.toFixed(0)},${z.toFixed(0)}`); } }
    dat.forEach(o => { o.geometry.setDrawRange(...o.__r); });
    // Vách leo: bề mặt chỉ được lõm vào trong hộp va chạm, và không lõm quá sâu.
    let vach = 0; obstacles.forEach(o => { if (!o.mesh || o.mesh.position.z < -45 || !obstacleMeshes.includes(o.mesh) || o.mesh.material !== WorldLook.look({ vc: true, brush: .42 })) return; vach++; b.setFromObject(o.mesh); const a = o.aabb; for (const k of ['X', 'Y', 'Z']) { const q = k.toLowerCase(), lo = b.min[q] - a['min' + k], hi = a['max' + k] - b.max[q]; if (lo < -.02 || hi < -.02) l.push('vách lồi ra ngoài hộp va chạm'); if (k !== 'Y' && Math.max(lo, hi) > .7) l.push('vách lõm quá sâu'); } });
    const w = waterAreas[0], m = scene.children.filter(o => o.name === 'look_water').sort((a, b) => a.position.distanceTo(player.position) - b.position.distanceTo(player.position))[0]; if (!m || Math.abs(m.position.y - w.aabb.maxY) > .15) l.push('mặt nước lệch với vùng bơi');
    return { l: [...new Set(l)].slice(0, 4), vach }; });
  can(r.vach >= 17, 'Thiếu vách đá: ' + r.vach); can(!r.l.length, r.l.join('; ')); sach(pg); return r.vach + ' vách';
});

await muc('Thế giới: vật nhặt và chướng ngại đúng chỗ cũ, nhặt một món không hỏng món khác', async () => {
  const pg = await mo(); const r = await pg.evaluate(() => {
    const I = interactables.filter(i => i instanceof WorldItem && !i.isLootDrop), dem = {}; let tong = 0, hop = 0; I.forEach(i => { dem[i.itemId] = (dem[i.itemId] || 0) + 1; tong += i.position.x * 3 + i.position.z * 7; }); obstacles.forEach(o => { const a = o.aabb; hop += a.minX * 2 + a.minY * 3 + a.minZ * 4 + a.maxX * 5 + a.maxY * 6 + a.maxZ * 7; });
    window.__nam = I.filter(i => i.itemId === 'mushroom'); return { dem, tong: Math.round(tong), so: obstacles.length, hop: Math.round(hop) }; });
  can(JSON.stringify(r.dem) === '{"mushroom":10,"berry":10,"apple":14,"sweet_flower":14}' && Math.abs(r.tong + 7436) <= 2, 'Vật nhặt được đổi chỗ hoặc đổi số: ' + JSON.stringify(r)); can(r.so === 65 && Math.abs(r.hop + 34766) <= 2, 'Chướng ngại đổi chỗ: ' + JSON.stringify(r));
  await pg.evaluate(() => { const n = __nam[0]; player.position.set(n.position.x + .6, getInitialGroundY(n.position.x + .6, n.position.z, .4, .4) + player.height / 2, n.position.z); }); await khung(pg, 4);
  const s = await pg.evaluate(() => { let huy = 0; const con = __nam.slice(1).map(i => i.mesh), g = new Set(); con.forEach(m => m.traverse(o => { if (o.geometry) { g.add(o.geometry); } })); g.forEach(x => x.addEventListener('dispose', () => huy++)); __nam[0].onInteract(); const mat = !__nam[0].mesh || !__nam[0].mesh.visible; __nam[0].respawnTimer = .01; return { huy, mat, con: con.every(m => m && m.parent) }; });
  can(s.mat, 'Nhặt nấm xong hình vẫn còn'); can(s.con && !s.huy, 'Nhặt một cây nấm làm hỏng hình của các cây khác'); await pg.waitForFunction(() => __nam[0].mesh && __nam[0].mesh.visible && __nam[0].mesh.parent, null, { timeout: 30000 }); sach(pg);
});

await muc('Thế giới: cỏ không mọc trên đường, tán cây không che nhân vật', async () => {
  const pg = await mo(); const r = await pg.evaluate(() => {
    const m = new THREE.Matrix4(), v = new THREE.Vector3(); let co = 0, duong = 0; scene.children.filter(o => o.name === 'look_grass').forEach(o => { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); co++; if (Math.hypot(v.x, v.z) < 2.6) duong++; } });
    return { co, duong }; });
  can(r.co > 5000, 'Quá ít cỏ: ' + r.co); can(!r.duong, r.duong + ' cụm cỏ mọc giữa sân trại');
  // Với từng cây: nhân vật đứng sau thân cây 3 m nhìn từ máy quay. Tô nhân vật một màu riêng rồi đếm điểm ảnh còn thấy khi có cây, so với khi ẩn hết cây.
  const CAY = /^look_(tree|forestTree|appleTree|bush)$/;
  const cay = await pg.evaluate(() => WorldLook.aimTargets.filter(o => /tree$/i.test(o.name) && Math.abs(o.matrixWorld.elements[12]) < 40 && o.matrixWorld.elements[14] > -45 && o.matrixWorld.elements[13] < 4).filter((o, i) => i % 9 === 0).slice(0, 6).map(o => [o.matrixWorld.elements[12], o.matrixWorld.elements[14]])), che = [];
  for (const [x, z] of cay) {
    await pg.evaluate(([x, z]) => { player.position.set(x, getInitialGroundY(x, z - 3, .4, .4) + player.height / 2, z - 3); player.velocity.set(0, 0, 0); Object.assign(cameraState, { targetTheta: 0, currentTheta: 0, targetPhi: .25, currentPhi: .25, targetDistance: 9, currentDistance: 9 }); }, [x, z]); await khung(pg, 10);
    che.push(await pg.evaluate(src => { const re = new RegExp(src), gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, v = player.mesh.position.clone().project(camera), n = 60, X = Math.round((v.x + 1) * W / 2 - n / 2), Y = Math.round((v.y + 1) * H / 2 - n / 2), L = scene.children.filter(o => re.test(o.name)), khac = scene.children.filter(o => o.visible && o !== player.mesh && !o.isLight && !re.test(o.name)), cu = L.map(o => o.visible), chup = () => { const b = new Uint8Array(n * n * 4); renderer.shadowMap.autoUpdate = false; renderer.render(scene, camera); gl.readPixels(X, Y, n, n, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      khac.forEach(o => o.visible = false);      // quái, địa hình đứng chắn không phải chuyện của bài này
      const tim = new THREE.MeshBasicMaterial({ color: 0xff00ff, fog: false }), mat = []; player.mesh.traverse(o => { if (o.isMesh) { mat.push([o, o.material]); o.material = tim; } }); const dem = b => { let k = 0; for (let i = 0; i < b.length; i += 4) if (b[i] > 240 && b[i + 1] < 20 && b[i + 2] > 240) k++; return k; };
      const a = dem(chup()); L.forEach(o => o.visible = false); const b = dem(chup()); L.forEach((o, i) => o.visible = cu[i]); mat.forEach(([o, m]) => o.material = m); khac.forEach(o => o.visible = true); renderer.shadowMap.autoUpdate = true; return b < 60 ? -1 : Math.round((1 - a / b) * 100); }, CAY.source));
  }
  can(che.length === 6, 'Thiếu cây để thử: ' + che.length); can(che.filter(k => k >= 0).length >= 4, 'Không đo được nhân vật: ' + che); can(Math.max(...che) < 50 && che.reduce((a, b) => a + Math.max(0, b), 0) / che.length < 15, 'Cây che nhân vật: ' + che.join('%, ') + '%'); sach(pg); return `${r.co} cụm cỏ, cây che ${che.join('%, ')}%`;
});

await muc('Thế giới: cây và đá vẫn chắn tia ngắm, Cổng Gió đủ vòng đá, đỉnh cột đứng được', async () => {
  const pg = await mo(); const r = await pg.evaluate(() => {
    const l = [], v = new THREE.Vector3(), D = new THREE.Vector3(), cu = { p: camera.position.clone(), q: camera.quaternion.clone() }; scene.updateMatrixWorld(true); let cay = 0, da = 0;
    const A = WorldLook.aimTargets, nham = (o, y, xa) => { let tot = 1e9; for (let k = 0; k < 8; k++) { v.setFromMatrixPosition(o.matrixWorld); v.y += y; const a = k * .785; camera.position.set(v.x + Math.cos(a) * xa, v.y + .2, v.z + Math.sin(a) * xa); camera.lookAt(v); camera.updateMatrixWorld(true); tot = Math.min(tot, Math.abs(raycastFromCrosshair().distance - xa)); } return tot; };
    A.filter(o => /tree/i.test(o.name)).slice(0, 12).forEach(o => { cay++; if (nham(o, 1.3, 5) > .9) l.push('tia ngắm xuyên thân cây'); }); A.filter(o => /rock/.test(o.name)).slice(0, 12).forEach(o => { da++; if (nham(o, .2, 5) > 2.2) l.push('tia ngắm xuyên tảng đá'); });
    camera.position.copy(cu.p); camera.quaternion.copy(cu.q); camera.updateMatrixWorld(true);
    // Vòng đá của cổng: quét các điểm nằm giữa bề dày vòng, chỗ nào cũng phải chạm đá.
    const g = SKY_ISLES_CONFIG.gate, y = getTerrainHeight(g.x, g.z) + 3, rc = new THREE.Raycaster(); rc.camera = camera; let thung = 0; for (let k = 0; k < 24; k++) { const a = .1 + k * Math.PI / 12; if (Math.sin(a) < -.75) continue; rc.set(v.set(g.x + Math.cos(a) * 3.85, y + Math.sin(a) * 3.85, g.z + 3), D.set(0, 0, -1)); rc.far = 6; if (!rc.intersectObjects(scene.children.filter(o => !o.isInstancedMesh && !o.isSprite), true).some(h => !h.object.isSprite)) thung++; } if (thung) l.push('Cổng Gió thủng ' + thung + ' chỗ');
    const P = SKY_ISLES_CONFIG.posts, i = SKY_ISLES_CONFIG.isles.find(q => q.id === P.isle); P.list.forEach(([deg, h]) => { const a = deg * Math.PI / 180; rc.far = 40; rc.set(v.set(i.x + Math.cos(a) * P.ring, i.top + h + 20, i.z + Math.sin(a) * P.ring), D.set(0, -1, 0)); const k = rc.intersectObjects(scene.children.filter(o => !o.isInstancedMesh && !o.isSprite && o !== player.mesh), true)[0]; if (!k || Math.abs(k.point.y - i.top - h) > .15) l.push(`đỉnh cột lệch ${k ? (k.point.y - i.top - h).toFixed(2) : '?'} m`); });
    return { l: [...new Set(l)], cay, da }; });
  can(r.cay === 12 && r.da === 12, 'Thiếu cây hoặc đá để thử: ' + r.cay + '/' + r.da); can(!r.l.length, r.l.join('; ')); sach(pg);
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

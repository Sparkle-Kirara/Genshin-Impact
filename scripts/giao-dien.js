// ============================================================
// VÒNG 2 — GIAO DIỆN GỌN (đi kèm style/giao-dien.css; nạp sau ui.js)
// ============================================================
// Chỉ ĐỌC trạng thái game và vẽ. Không có luật chơi nào ở đây.
//   1. Lớp ngữ cảnh trên <body>: gd-thoai (đang hội thoại), gd-menu (menu mở), gd-nhan-vat, gd-nghi (không chạm gì vài giây).
//   2. Chân dung: chụp đúng mô hình trong game của từng nhân vật 1 lần (renderer chính + render target) -> ảnh dùng khắp nơi.
//   3. Trang Nhân vật: game đang dừng nên canvas chính rảnh -> vẽ cảnh xem trước thẳng lên đó, không mở thêm ngữ cảnh WebGL.
//   4. Tên vùng khám phá, hồ sơ trong Paimon Menu, nút toàn màn hình.
(function () {
    'use strict';
    const CAU_HINH = {
        nghiSau: 5,                // s không chạm -> điều khiển mờ đi
        nhipCapNhat: 250,          // ms
        tenVungHien: 2600,         // ms
        anhCo: 128,                // px chân dung
        xemTruoc: { fov: 30, xa: 4.9, banKinh: 1.45, leTrai: 150, cao: 1.02, nhin: 0.82, xoay: 0.35 }
    };
    const NGUYEN_TO = {
        Hydro: { ten: 'Thủy', mau: '#3ba3ff', sang: '#9ad6ff', icon: 'fa-droplet', nen: ['#123a63', '#3f9ccf'] },
        Pyro: { ten: 'Hỏa', mau: '#f0703a', sang: '#ffc09a', icon: 'fa-fire', nen: ['#4a1f24', '#d9773f'] },
        Electro: { ten: 'Lôi', mau: '#a76bf0', sang: '#dcc2ff', icon: 'fa-bolt', nen: ['#2b1d55', '#8a62cf'] },
        Anemo: { ten: 'Phong', mau: '#35c9ac', sang: '#a8f5e2', icon: 'fa-wind', nen: ['#113f45', '#4fbfa6'] },
        Physical: { ten: 'Vật lý', mau: '#b9b1a4', sang: '#efe8da', icon: 'fa-hand-fist', nen: ['#2b303c', '#948d82'] }
    };
    const VU_KHI = { sword: 'Kiếm đơn', bow: 'Cung', polearm: 'Vũ khí cán dài', claymore: 'Trọng kiếm', catalyst: 'Pháp khí' };
    // Lời mô tả theo id kỹ năng trong SKILL_LIBRARY (11). Nhân vật mới: thêm 1 dòng cho mỗi id.
    const KY_NANG = {
        hydro_pressure_shot: ['Tia Áp Lực', 'Chạm: bắn liền các viên nước nhỏ. Giữ: ngắm rồi bắn tia nước xuyên thẳng, người bắn bị giật lùi nhẹ.'],
        hydro_water_bubble: ['Bong Bóng Nước', 'Thả quả cầu nước lớn hút quái vào trong và gây sát thương liên tục.'],
        archer_decoy_bomb: ['Mồi Nhử Nổ', 'Ngắm rồi đặt mồi nhử kéo quái tới. Mồi nổ khi bị phá hoặc sau 12 giây.'],
        archer_pyro_burst: ['Mưa Lửa', 'Thiêu đốt một vùng rộng phía trước.'],
        polearm_electro_reactive: ['Lôi Ấn', 'Trong thời gian hiệu lực, mỗi khi đòn đánh trúng, sét đánh thêm vào mục tiêu.'],
        polearm_thunder_burst: ['Trạng Thái Sấm', 'Chém mạnh rồi vào trạng thái Sấm: đòn thường và trọng kích đổi sang dạng mạnh hơn.'],
        anemo_vortex_pull: ['Xoáy Hút', 'Tạo luồng xoáy gom quái lại một chỗ. Quái nặng bị kéo ít hơn.'],
        anemo_eye_of_tempest: ['Mắt Bão', 'Đặt một vùng bão đứng yên, liên tục gây sát thương quanh tâm.'],
        claymore_counter_stance: ['Thế Phản Đòn', 'Giữ để thủ thế. Đỡ trúng đòn của quái thì phản lại một cú chém nặng.'],
        claymore_earthsplitter: ['Xẻ Đất', 'Nện trọng kiếm xuống, chấn động lan ra xung quanh.'],
        catalyst_violet_arc: ['Cung Tím', 'Chạm: phóng một tia sét vào quái ở xa. Giữ: dồn lực rồi giật sét mọi quái đứng gần.'],
        catalyst_lightning_rose: ['Hồng Sét', 'Dựng đóa hồng sét, đánh liên tục vào quái đứng gần.']
    };
    const $ = id => document.getElementById(id);
    const chu = (el, t) => { if (el && el.textContent !== String(t)) el.textContent = t; };
    const thoat = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const nt = el => NGUYEN_TO[el] || NGUYEN_TO.Physical;
    window.GD_NGUYEN_TO = NGUYEN_TO;

    // ------------------------------------------------------------------ 2. chân dung
    const anh = {};
    function dungMauVat(id) {
        const r = window.CHARACTER_ROSTER[id], m = window.buildCharacterMesh(r.visualConfig, r.weaponType || (r.weapon && r.weapon.type));
        window.scene.remove(m.group); m.group.visible = true; if (m.slashWave) m.slashWave.visible = false; if (m.gliderGroup) m.gliderGroup.visible = false;
        m.group.traverse(o => { o.castShadow = o.receiveShadow = false; });
        return m;
    }
    function donMauVat(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(x => x.dispose()); }); }
    function denSang(sc) { sc.add(new THREE.AmbientLight(0xffffff, 0.72)); const d = new THREE.DirectionalLight(0xffffff, 0.75); d.position.set(2, 4, 4); sc.add(d); const r = new THREE.DirectionalLight(0xbfdcff, 0.45); r.position.set(-3, 2, -3); sc.add(r); }
    window.getCharacterPortrait = function (id) {
        if (anh[id] !== undefined) return anh[id];
        const r = window.CHARACTER_ROSTER && window.CHARACTER_ROSTER[id], rd = window.renderer;
        if (!r || !rd || !window.buildCharacterMesh) return '';
        try {
            const n = CAU_HINH.anhCo, sc = new THREE.Scene(), m = dungMauVat(id); denSang(sc); sc.add(m.group);
            const core = new THREE.Vector3(); m.group.updateMatrixWorld(true); m.core.getWorldPosition(core); m.group.rotation.y = -0.35;
            const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, core.y + 0.45, 3.1); cam.lookAt(0, core.y, 0);
            const c = nt(r.element), rt = new THREE.WebGLRenderTarget(n, n), cu = rd.getRenderTarget(), mau = new THREE.Color(), a = rd.getClearAlpha(); rd.getClearColor(mau);
            rd.setRenderTarget(rt); rd.setClearColor(new THREE.Color(c.nen[1]), 1); rd.clear(); rd.render(sc, cam);
            const px = new Uint8Array(n * n * 4); rd.readRenderTargetPixels(rt, 0, 0, n, n, px);
            rd.setRenderTarget(cu); rd.setClearColor(mau, a); rt.dispose(); donMauVat(m.group);
            const cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d'), im = x.createImageData(n, n);
            for (let y = 0; y < n; y++) im.data.set(px.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4);
            x.putImageData(im, 0, 0); anh[id] = cv.toDataURL('image/jpeg', 0.86);
        } catch (e) { console.warn('[GiaoDien] không chụp được chân dung', id, e); anh[id] = ''; }
        return anh[id];
    };
    function nenAnh(el, id) { const u = window.getCharacterPortrait(id); if (el && el.dataset.anh !== id) { el.dataset.anh = id; el.style.backgroundImage = u ? 'url(' + u + ')' : ''; } }

    // ------------------------------------------------------------------ 4a. tên vùng khám phá
    let vungT = null; const choVung = [];
    function hienVung() {
        if (vungT || !choVung.length) return;
        let el = $('gd-vung'); if (!el) { el = document.createElement('div'); el.id = 'gd-vung'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
        el.innerHTML = '<small>Đã khám phá</small><b>' + thoat(choVung.shift()) + '</b>'; el.classList.add('hien');
        vungT = setTimeout(() => { el.classList.remove('hien'); vungT = setTimeout(() => { vungT = null; hienVung(); }, 650); }, CAU_HINH.tenVungHien);
    }
    window.showRegionName = function (ten) { choVung.length = 0; choVung.push(ten); hienVung(); };      // chỉ giữ nơi mới nhất: không hiện trễ tên nơi đã rời đi

    // ------------------------------------------------------------------ 3. trang Nhân vật
    const nv = { id: null, the: 'chi_so', canh: null, cam: null, mau: null, raf: 0, mo: false, quay: 0, t: 0, cu: 0 };
    function thanhVien(id) { const P = window.Party, a = P.getActiveMember(); if (a && a.id === id) return a; return (window.partyState || []).find(m => m && m.id === id) || P.getBenchedMember(id) || null; }
    function chiSo(id) {
        const a = window.Party.getActiveMember(), r = window.CHARACTER_ROSTER[id], p = window.player;
        if (a && a.id === id) return { cap: p.level, exp: p.exp || 0, hp: Math.ceil(p.hp), maxHp: p.maxHp, atk: p.stats.atk, def: p.stats.def, nl: p.maxEnergy };
        const m = thanhVien(id), s = m ? m.stats : null;
        if (m) return { cap: m.level || 1, exp: m.exp || 0, hp: Math.ceil(s.hp), maxHp: s.maxHp, atk: s.atk, def: s.def, nl: m.maxEnergy };
        const b = r.baseStats; return { cap: 1, exp: 0, hp: b.maxHp, maxHp: b.maxHp, atk: b.atk, def: b.def, nl: b.maxEnergy || 50 };
    }
    function loaiVuKhi(r) { return (r.weapon && (r.weapon.type || r.weapon.weaponType)) || r.weaponType || 'sword'; }
    function noiDung(id) {
        const r = window.CHARACTER_ROSTER[id], e = nt(r.element), s = chiSo(id), L = window.SKILL_LIBRARY || {};
        const dau = '<h4 id="character-name">' + thoat(r.name) + '</h4><div class="gd-phu"><i class="fa-solid ' + e.icon + '"></i> ' + e.ten + '</div>';
        if (nv.the === 'ky_nang') {
            const o = (loai, kid) => { const k = KY_NANG[kid] || [kid, ''], cd = loai === 'Kỹ năng' ? ((L[kid] && L[kid].cooldown) || ((r.talents || {}).decoyConfig || {}).cooldown || ((r.talents || {}).reactiveConfig || {}).cooldown) : null; return '<div class="gd-muc-kn"><em>' + loai + (cd ? ', hồi ' + cd + ' giây' : loai === 'Nộ' ? ', cần ' + s.nl + ' năng lượng' : '') + '</em><b>' + thoat(k[0]) + '</b><p>' + thoat(k[1]) + '</p></div>'; };
            const n = (r.visualConfig.animation.attack || []).length;
            return dau + '<div class="gd-vach"></div><div class="gd-muc-kn"><em>Đòn thường</em><b>Chuỗi ' + n + ' đòn</b><p>Bấm Đánh đúng nhịp để nối chuỗi, giữ để ra trọng kích.</p></div>' + o('Kỹ năng', r.skillId) + o('Nộ', r.burstId);
        }
        if (nv.the === 'vu_khi') return dau + '<div class="gd-vach"></div><dl><dt><i class="fa-solid fa-khanda"></i>Loại</dt><dd>' + (VU_KHI[loaiVuKhi(r)] || loaiVuKhi(r)) + '</dd><dt><i class="fa-solid fa-hand-fist"></i>Số đòn</dt><dd>' + (r.visualConfig.animation.attack || []).length + '</dd></dl><p style="margin-top:14px;font-size:14px;color:rgba(255,255,255,.7)">Chưa có hệ thống đổi vũ khí.</p>';
        const can = window.LEVEL_CONFIG ? window.LEVEL_CONFIG.expForLevel(s.cap) : 0, tl = can > 0 ? Math.min(1, s.exp / can) : 0;
        return dau + '<div class="gd-cap-nv"><span>Cấp <span id="character-level">' + s.cap + '</span></span><small id="character-exp-text">' + Math.floor(s.exp) + ' / ' + can + ' EXP</small></div><div class="gd-vach"><span id="character-exp-fill" style="width:' + (tl * 100).toFixed(1) + '%"></span></div>' +
            '<dl><dt><i class="fa-solid fa-heart"></i>HP</dt><dd id="character-hp-text">' + s.hp + ' / ' + s.maxHp + '</dd><dt><i class="fa-solid fa-khanda"></i>Tấn công</dt><dd id="character-atk-text">' + s.atk + '</dd><dt><i class="fa-solid fa-shield-halved"></i>Phòng thủ</dt><dd id="character-def-text">' + s.def + '</dd><dt><i class="fa-solid fa-bolt"></i>Năng lượng nộ</dt><dd>' + s.nl + '</dd></dl>';
    }
    let daVe = '';
    window.setCharacterTab = function (the) { nv.the = the; daVe = ''; };
    window.renderCharacterScreen = function () {
        const goc = $('menu-content-character'); if (!goc || !window.Party || !window.CHARACTER_ROSTER) return;
        const ds = Object.keys(window.CHARACTER_ROSTER); if (!nv.id || ds.indexOf(nv.id) === -1) nv.id = window.Party.getActiveMember().id;
        if (!$('gd-the')) {
            goc.innerHTML = '<div id="gd-hang-nv"></div><div id="gd-keo"></div><div id="gd-the"></div><div id="gd-mui"><button data-di="-1" aria-label="Nhân vật trước"><i class="fa-solid fa-chevron-left"></i></button><button data-di="1" aria-label="Nhân vật sau"><i class="fa-solid fa-chevron-right"></i></button></div><div id="gd-tt-nv"></div>';
            $('gd-the').innerHTML = [['chi_so', 'Thuộc tính'], ['ky_nang', 'Kỹ năng'], ['vu_khi', 'Vũ khí']].map(x => '<button data-the="' + x[0] + '">' + x[1] + '</button>').join('');
            $('gd-hang-nv').innerHTML = ds.map(id => '<button data-nv="' + id + '" aria-label="' + thoat(window.CHARACTER_ROSTER[id].name) + '" style="--mau:' + nt(window.CHARACTER_ROSTER[id].element).mau + '"></button>').join('');
            goc.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.dataset.the) nv.the = b.dataset.the; else if (b.dataset.nv) nv.id = b.dataset.nv; else if (b.dataset.di) nv.id = ds[(ds.indexOf(nv.id) + Number(b.dataset.di) + ds.length) % ds.length];
                daVe = ''; window.renderCharacterScreen();
            });
            const k = $('gd-keo'); let x0 = null; k.addEventListener('pointerdown', e => { x0 = e.clientX; k.setPointerCapture(e.pointerId); }); k.addEventListener('pointermove', e => { if (x0 !== null) { nv.quay += (e.clientX - x0) * 0.012; x0 = e.clientX; } }); ['pointerup', 'pointercancel'].forEach(t => k.addEventListener(t, () => { x0 = null; }));
        }
        const html = noiDung(nv.id), ky = nv.id + nv.the + html; if (ky === daVe) return; daVe = ky;
        const e = nt(window.CHARACTER_ROSTER[nv.id].element), tt = $('gd-tt-nv'); tt.innerHTML = html; tt.style.setProperty('--mau', e.mau); tt.style.setProperty('--mau-sang', e.sang);
        goc.querySelectorAll('[data-the]').forEach(b => b.classList.toggle('chon', b.dataset.the === nv.the));
        goc.querySelectorAll('[data-nv]').forEach(b => { b.classList.toggle('chon', b.dataset.nv === nv.id); nenAnh(b, b.dataset.nv); });
        if (nv.mo) datMauXemTruoc();
    };
    function nenSao(c) {
        const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512);
        g.addColorStop(0, c[0]); g.addColorStop(0.62, c[1]); g.addColorStop(0.74, c[0]); g.addColorStop(1, '#0c1220'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
        let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 150; i++) { x.globalAlpha = 0.15 + r() * 0.7; x.fillStyle = '#fff'; const k = r() < 0.08 ? 2.2 : 0.9; x.beginPath(); x.arc(r() * 1024, r() * 330, k, 0, 7); x.fill(); }
        return new THREE.CanvasTexture(cv);
    }
    function datMauXemTruoc() {
        if (nv.mauId === nv.id) return; nv.mauId = nv.id;
        if (nv.mau) { nv.canh.remove(nv.mau.group, nv.bong); donMauVat(nv.mau.group); donMauVat(nv.bong); }
        nv.mau = dungMauVat(nv.id); nv.canh.add(nv.mau.group);
        const giu = []; nv.mau.group.traverse(o => { giu.push([o, o.userData]); o.userData = {}; });   // clone() chép userData qua JSON: dữ liệu trỏ vòng sẽ làm hỏng
        nv.bong = nv.mau.group.clone(); giu.forEach(x => { x[0].userData = x[1]; }); nv.bong.traverse(o => { if (o.material) { o.geometry = o.geometry.clone(); o.material = o.material.clone(); o.material.transparent = true; o.material.opacity *= 0.16; o.material.side = THREE.BackSide; } }); nv.bong.scale.y = -1; nv.canh.add(nv.bong);
        if (nv.canh.background) nv.canh.background.dispose(); nv.canh.background = nenSao(nt(window.CHARACTER_ROSTER[nv.id].element).nen); nv.quay = 0;
    }
    function veXemTruoc(ms) {
        if (!nv.mo) return; nv.raf = requestAnimationFrame(veXemTruoc);
        const dt = Math.min(0.1, (ms - (nv.cu || ms)) / 1000), X = CAU_HINH.xemTruoc, rd = window.renderer; nv.cu = ms; nv.t += dt;
        // Khung chữ bên phải rộng hơn thẻ bên trái: đặt nhân vật giữa khoảng trống còn lại, lùi máy quay vừa đủ để vòng bay quanh không đè lên chữ.
        const k = rd.domElement, w = k.clientWidth, h = Math.max(1, k.clientHeight), ngang = w > h, tt = $('gd-tt-nv').getBoundingClientRect();
        const trai = ngang ? X.leTrai : 0, phai = ngang ? tt.left : w, nua = Math.max(60, (phai - trai) / 2), cao = X.banKinh * h / nua;      // cao: số mét theo chiều dọc màn hình
        nv.cam.position.z = Math.min(9, Math.max(X.xa, cao / (2 * Math.tan(X.fov * Math.PI / 360)))); nv.cam.aspect = w / h;
        nv.cam.setViewOffset(w, h, w / 2 - (trai + phai) / 2, ngang ? 0 : h * 0.12, w, h);
        [nv.mau.group, nv.bong].forEach((g, i) => { g.rotation.y = nv.quay + Math.sin(nv.t * X.xoay) * 0.3; const tr = g.children[0]; if (tr) tr.position.y = window.CHARACTER_ROSTER[nv.id].visualConfig.floatingHeight + Math.sin(nv.t * 1.7) * 0.03; });
        rd.render(nv.canh, nv.cam);
    }
    function moXemTruoc() {
        if (nv.mo || !window.renderer) return;
        if (!nv.canh) { nv.canh = new THREE.Scene(); denSang(nv.canh); nv.cam = new THREE.PerspectiveCamera(CAU_HINH.xemTruoc.fov, 1, 0.1, 60); const X = CAU_HINH.xemTruoc; nv.cam.position.set(0, X.cao, X.xa); nv.cam.lookAt(0, X.nhin, 0); }
        nv.mo = true; nv.mauId = null; nv.cu = 0; datMauXemTruoc(); nv.raf = requestAnimationFrame(veXemTruoc);
    }
    function dongXemTruoc() {
        if (!nv.mo) return; nv.mo = false; cancelAnimationFrame(nv.raf); nv.id = null; nv.the = 'chi_so'; daVe = '';
        if (window.renderer && window.scene && window.camera) window.renderer.render(window.scene, window.camera);     // trả lại cảnh game phía sau menu
    }

    // ------------------------------------------------------------------ 4b. hồ sơ trong Paimon Menu
    function capNhatHoSo() {
        const p = window.player; if (!p || !window.Party) return; const a = window.Party.getActiveMember(); if (!a) return;
        nenAnh($('gd-anh-hs'), a.id); const can = window.LEVEL_CONFIG ? window.LEVEL_CONFIG.expForLevel(p.level || 1) : 0;
        chu($('gd-cap'), 'Cấp ' + (p.level || 1)); chu($('gd-exp-chu'), Math.floor(p.exp || 0) + ' / ' + can + ' EXP'); chu($('gd-so-nt'), p.primogem || 0);
        const v = $('gd-exp-vach'); if (v) v.style.width = (can ? Math.min(100, 100 * (p.exp || 0) / can) : 0) + '%';
    }
    window.toggleFullscreenNow = function () {
        const d = document, el = d.documentElement;
        if (d.fullscreenElement) { d.exitFullscreen(); return; }
        const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : null;
        if (!p) { if (window.showRewardPopup) window.showRewardPopup('fa-solid fa-expand text-amber-300', 'Trình duyệt này không hỗ trợ toàn màn hình'); return; }
        p.then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => { if (window.showRewardPopup) window.showRewardPopup('fa-solid fa-expand text-amber-300', 'Trình duyệt không cho bật toàn màn hình'); });
    };
    window.openQuestsQuick = function () {
        if (window.isDialogueOpen) return; if (!window.isGamePaused) window.togglePauseMenu(true);
        requestAnimationFrame(() => window.openMenuSubSection('quests'));
    };

    // ------------------------------------------------------------------ 1. ngữ cảnh + nhịp cập nhật
    let chamCuoi = performance.now();
    ['pointerdown', 'pointermove', 'touchstart', 'touchmove', 'keydown'].forEach(t => window.addEventListener(t, () => { chamCuoi = performance.now(); document.body.classList.remove('gd-nghi'); }, { capture: true, passive: true }));
    let ntCu = '';
    function nhip() {
        const b = document.body.classList, p = window.player; if (!p || window.isOpeningActive) return;
        const menu = !!window.isGamePaused, trang = menu && window.activeWindow === 'character';
        b.toggle('gd-thoai', !!window.isDialogueOpen); b.toggle('gd-menu', menu); b.toggle('gd-nhan-vat', trang);
        if (trang) moXemTruoc(); else dongXemTruoc();
        if (menu) { capNhatHoSo(); return; }
        const ban = (window.enemies || []).some(e => e.alive && e.isEngagingPlayer);
        b.toggle('gd-nghi', !ban && !window.joystickActive && performance.now() - chamCuoi > CAU_HINH.nghiSau * 1000);
        chu($('hp-level'), 'Cấp ' + (p.level || 1));
        const a = window.Party && window.Party.getActiveMember(), e = a && window.CHARACTER_ROSTER[a.id] ? window.CHARACTER_ROSTER[a.id].element : '';
        if (e !== ntCu) { ntCu = e; const c = nt(e), s = document.documentElement.style; s.setProperty('--nt', c.mau); s.setProperty('--nt-sang', c.sang); ['mobile-burst-icon', 'desktop-burst-icon'].forEach(id => { const el = $(id); if (el) el.className = el.className.replace(/fa-(droplet|fire|bolt|wind|hand-fist)/, c.icon); }); }
    }
    window.updateInterfaceContext = nhip;      // gọi ngay khi mở / đóng menu, trang, hội thoại để không chờ nhịp
    setInterval(nhip, CAU_HINH.nhipCapNhat);
})();

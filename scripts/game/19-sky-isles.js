// ============================================================
// VÒNG 1 — VỌNG PHONG: CỤM ĐẢO BAY PHÍA SAU THÁP CANH CỔ
// ============================================================
// Vùng đất thứ hai của game, nằm ngoài mép Nam của mặt đất 100×100 (z < -50). Không đụng tới getTerrainHeight():
// dưới các đảo là Void, mỗi đảo là một mặt phẳng dựng từ vài AABB trong `obstacles` -> đứng, leo, quái và đạn đều dùng
// đúng đường va chạm sẵn có.
//
//   Cổng Gió        cột gió sau Tháp Canh — mở cánh lượn trong cột là được nâng lên (đường duy nhất sang đảo).
//   Bến Diều        đảo đón khách: thợ diều Mộc Diên (nhiệm vụ "Gió Gọi Cánh Diều"), cột gió lớn ở giữa.
//   Mạch Nước       đèn gió Thủy.   Lò Gốm: 3 lò phải CÙNG cháy.   Cột Sét: đèn gió Lôi trên đỉnh cột đá phải leo.
//   Đài Vọng Phong  cao nhất; chỉ tới được khi 3 đèn đã thắp (cột gió lớn cao thêm). Có trận đấu + rương.
//   Vụn Gió         8 mảnh lơ lửng, phần lớn phải lượn mới chạm tới.
//
// DỮ LIỆU ở SKY_ISLES_CONFIG, phần còn lại chỉ thực thi: thêm đảo / cột gió / câu đố / vụn gió = thêm 1 dòng dữ liệu.
// TIẾN TRÌNH nằm hết trong WorldState (16) qua id đã đăng ký -> KHÔNG đổi cấu trúc save.
// Rơi khỏi đảo: gió đưa về đảo vừa đứng, không mất máu.
(function () {
    'use strict';

    const SKY_ISLES_CONFIG = {
        bounds: { zMax: -50, zMin: -142 },          // m — vùng trời được phép bay ra (x vẫn theo PLAY_AREA_LIMIT)
        fallY: -12,                                 // m — rơi dưới mức này thì được đưa về
        gate: { x: 6, z: -44, safe: [6, -41.2] },
        isleThickness: 3.2,                         // m — bề dày phần va chạm (đủ để bám leo khi hụt chân)
        wind: { riseSpeed: 8.5, response: 3.2, topEase: 2.5, glideFall: -1.35 },   // m/s, 1/s, m, m/s
        shard: { pickRadius: 1.7, primogem: 5, exp: 10 },
        isles: [
            { id: 'ben_dieu', name: 'Bến Diều', x: 6, z: -70, r: 9.5, top: 12, safe: [6, -64], grass: 0x7fb069 },
            { id: 'mach_nuoc', name: 'Đảo Mạch Nước', x: -20, z: -84, r: 7.5, top: 15, safe: [-15.5, -81], grass: 0x6fb39a },
            { id: 'lo_gom', name: 'Đảo Lò Gốm', x: 33, z: -82, r: 7.5, top: 17, safe: [28, -79], grass: 0xc2a25c },
            { id: 'cot_set', name: 'Đảo Cột Sét', x: 6, z: -101, r: 7.5, top: 19, safe: [6, -96], grass: 0x8f8ab8 },
            { id: 'dai_vong_phong', name: 'Đài Vọng Phong', x: 6, z: -126, r: 12.5, top: 34, safe: [6, -117], grass: 0x8cc084 }
        ],
        // Khối đá leo được đặt trên đảo: [đảo, lệch x, lệch z, rộng, cao, sâu]
        pillars: [
            ['cot_set', 0, -2.2, 3.6, 6.2, 3.6], ['cot_set', 3.6, 1.6, 1.8, 2.6, 1.8], ['cot_set', -4, 0.8, 1.6, 3.6, 1.6]
        ],
        // requires: id 'activated' cần có thì cột mới đạt topOpen (chưa đủ thì chỉ cao tới top)
        winds: [
            { id: 'cong_gio', x: 6, z: -44, r: 2.6, bottom: -1, top: 24 },
            { id: 'gio_lon', x: 6, z: -74.5, r: 2.8, bottom: 11, top: 29, topOpen: 49, requires: ['lamp_hydro', 'lamp_pyro', 'lamp_electro'] },
            { id: 'gio_mach_nuoc', x: -24, z: -86, r: 1.9, bottom: 14, top: 27 },
            { id: 'gio_cot_set', x: 10.2, z: -103.6, r: 1.9, bottom: 18, top: 28 }
        ],
        // Câu đố: mọi totem của 1 câu đố phải cháy cùng lúc trong `hold` giây (0 = cháy mãi).
        puzzles: [
            { id: 'lamp_hydro', name: 'Đèn Gió Thủy', isle: 'mach_nuoc', element: 'Hydro', hold: 0, totems: [[0.5, -1.5, 0]] },
            { id: 'lamp_pyro', name: 'Đèn Gió Hỏa', isle: 'lo_gom', element: 'Pyro', hold: 15, totems: [[-3.6, 2.2, 0], [4.0, 1.4, 0], [0.4, -4.4, 0]] },
            { id: 'lamp_electro', name: 'Đèn Gió Lôi', isle: 'cot_set', element: 'Electro', hold: 0, totems: [[0, -2.2, 6.2]], mustClimb: true }
        ],
        chests: [
            { id: 'ruong_mach_nuoc', isle: 'mach_nuoc', dx: 3.6, dz: -3.6, yaw: 0.6, name: 'Rương Mạch Nước', chestType: 'exquisite', requires: 'lamp_hydro', rewards: [{ type: 'primogem', amount: 20 }, { type: 'exp', amount: 40 }] },
            { id: 'ruong_lo_gom', isle: 'lo_gom', dx: 0.2, dz: 3.8, yaw: 3.1, name: 'Rương Lò Gốm', chestType: 'exquisite', requires: 'lamp_pyro', rewards: [{ type: 'primogem', amount: 20 }, { type: 'exp', amount: 40 }] },
            { id: 'ruong_cot_set', isle: 'cot_set', dx: -2.6, dz: 4.0, yaw: 2.6, name: 'Rương Cột Sét', chestType: 'exquisite', requires: 'lamp_electro', rewards: [{ type: 'primogem', amount: 20 }, { type: 'exp', amount: 40 }] },
            { id: 'ruong_vong_phong', isle: 'dai_vong_phong', dx: 0, dz: -9.4, yaw: 0, name: 'Rương Vọng Phong', chestType: 'luxurious', requires: 'vong_phong_cleared', rewards: [{ type: 'primogem', amount: 60 }, { type: 'exp', amount: 120 }] }
        ],
        shards: [
            [6, 21, -52.5], [-4.5, 17.5, -77], [19.5, 20.5, -76.5], [-24, 25.5, -86],
            [39.2, 19.0, -84], [6, 26.9, -101], [10.2, 26.6, -103.6], [6, 43.5, -98]
        ],
        npc: { id: 'kite_maker', name: 'Thợ diều Mộc Diên', isle: 'ben_dieu', dx: -3.6, dz: 1.2 },
        encounter: 'vong_phong_trial', encounterIsle: 'dai_vong_phong',
        knockOffDepth: 5,                           // m — quái rơi thấp hơn mặt đài chừng này là bị hạ
        climbReach: 2.2,                            // m — đèn mustClimb: người chơi phải đứng cao tới mức này so với đèn
        popupCooldown: { wrongHit: 2.5, glideHint: 14 },   // s
        // Trụ đá quanh Đài Vọng Phong: [góc độ, cao] — có va chạm.
        posts: { isle: 'dai_vong_phong', ring: 9.9, size: 0.85, list: [[22, 4.3], [67, 2.3], [112, 4.3], [157, 4.3], [202, 2.3], [247, 4.3], [292, 4.3], [337, 2.3]] },
        clearedId: 'vong_phong_cleared'
    };
    const C = SKY_ISLES_CONFIG;
    window.SKY_ISLES_CONFIG = C;

    const ELEMENT = {
        Hydro: { label: 'Thủy', color: 0x38bdf8 }, Pyro: { label: 'Hỏa', color: 0xfb7138 }, Electro: { label: 'Lôi', color: 0xb277f5 }
    };
    const isleById = {}; C.isles.forEach(i => { isleById[i.id] = i; });

    const built = { ready: false, root: null, totems: [], winds: [], chests: {}, shards: [], kites: [], npc: null, rotor: null, falls: [], blob: null, t: 0 };
    let lastSafe = null, strip = { lastZ: 0 }, hintCd = 0, wrongCd = 0, inWind = null;

    function popup(icon, text) { if (window.showRewardPopup) window.showRewardPopup(icon, text); }
    function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
    function contains(x, z) { return z < C.bounds.zMax && z >= C.bounds.zMin && Math.abs(x) <= 48; }

    // ------------------------------------------------------------------ gộp hình: mỗi đảo + đồ trang trí = 1 mesh
    class Builder {
        constructor() { this.p = []; this.c = []; this.col = new THREE.Color(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); }
        tri(a, b, c, color, shade) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.col.setHex(color).multiplyScalar(shade || 1); for (let i = 0; i < 3; i++) this.c.push(this.col.r, this.col.g, this.col.b); }
        add(geo, color, x, y, z, o) {
            o = o || {};
            const g = geo.index ? geo.toNonIndexed() : geo;
            this.e.set(o.rx || 0, o.ry || 0, o.rz || 0); this.q.setFromEuler(this.e);
            const s = o.s || [1, 1, 1];
            this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(s[0], s[1], s[2]));
            const a = g.attributes.position.clone().applyMatrix4(this.m);
            this.col.setHex(color).multiplyScalar(o.shade || 1);
            for (let i = 0; i < a.count; i++) { this.p.push(a.getX(i), a.getY(i), a.getZ(i)); this.c.push(this.col.r, this.col.g, this.col.b); }
            if (g !== geo) g.dispose();
            geo.dispose();
        }
        mesh(mat) {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
            g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
            g.computeVertexNormals();
            const m = new THREE.Mesh(g, mat);
            m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true;
            return m;
        }
    }
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 7), cone = (r, h, n) => new THREE.ConeGeometry(r, h, n || 7);

    // ------------------------------------------------------------------ đảo
    function addObstacle(mesh, cx, cz, yTop, w, h, d) {
        obstacles.push({ mesh: mesh, aabb: new AABB(cx - w / 2, yTop - h, cz - d / 2, cx + w / 2, yTop, cz + d / 2) });
    }

    function isleRock(b, isle, rand) {
        const N = 30, rings = [[0, 0.97], [-0.55, 1.0], [-1.3, 0.955], [-2.4, 0.9], [-3.9, 0.84], [-5.8, 0.6], [-8.2, 0.34], [-11, 0.07]];
        const cols = [isle.grass, isle.grass, 0xa98258, 0x9d8a74, 0x98918c, 0x868189, 0x737080];
        const wob = []; for (let i = 0; i < N; i++) wob.push(1 + (rand() - 0.5) * 0.05);
        const depth = 0.75 + isle.r / 24;
        const ring = rings.map(([y, k], ri) => wob.map((w, i) => {
            const a = i / N * Math.PI * 2, j = ri > 2 ? 1 + (rand() - 0.5) * 0.3 : 1;
            return [isle.x + Math.cos(a) * isle.r * k * w * j, isle.top + (ri > 3 ? y * depth * (0.85 + rand() * 0.3) : y), isle.z + Math.sin(a) * isle.r * k * w * j];
        }));
        for (let i = 0; i < N; i++) {
            const n = (i + 1) % N;
            b.tri([isle.x, isle.top, isle.z], ring[0][n], ring[0][i], isle.grass, 0.96 + rand() * 0.1);
            for (let r = 0; r < ring.length - 1; r++) {
                const sh = 0.86 + rand() * 0.24;
                b.tri(ring[r][i], ring[r][n], ring[r + 1][i], cols[r], sh); b.tri(ring[r][n], ring[r + 1][n], ring[r + 1][i], cols[r], sh * 0.97);
            }
        }
        // Rễ / đá con treo bên dưới
        for (let i = 0; i < 5; i++) {
            const a = rand() * 6.28, d = isle.r * (0.3 + rand() * 0.7);
            b.add(new THREE.IcosahedronGeometry(0.4 + rand() * 0.7, 0), 0x7b7368, isle.x + Math.cos(a) * d, isle.top - 7 - rand() * 5, isle.z + Math.sin(a) * d, { ry: rand() * 3, s: [1, 1.5, 1] });
        }
    }
    // Vòng 4: cây, hoa, đá, cỏ trên đảo dùng chung bộ hình với khu trại (20-world-look.js).
    const hex = c => '#' + c.toString(16).padStart(6, '0');
    function tree(b, x, y, z, s, leaf, rand) { window.WorldLook.plant('tree', x, y, z, rand() * 6.28, s * 0.52, hex(leaf)); }
    function tufts(b, isle, n, colors, rand) { for (let i = 0; i < n; i++) { const a = rand() * 6.28, d = isle.r * (0.4 + rand() * 0.52); window.WorldLook.plant('flower', isle.x + Math.cos(a) * d, isle.top, isle.z + Math.sin(a) * d, i, 1 + rand() * 0.5, hex(colors[i % colors.length])); } }
    function rocks(b, isle, n, color, rand) { for (let i = 0; i < n; i++) { const a = rand() * 6.28, d = isle.r * (0.74 + rand() * 0.16); window.WorldLook.plant('rock' + i % 3, isle.x + Math.cos(a) * d, isle.top + 0.05, isle.z + Math.sin(a) * d, rand() * 6, 0.3 + rand() * 0.35); } }
    // Chỗ không mọc cỏ: sàn đá, ao, chân cột gió.
    const BARE = { ben_dieu: [[6, -74.5, 3.9], [-0.6 + 1.2, -71.7, 2.2]], mach_nuoc: [[-21.2, -81.4, 3.3], [-21.2, -78.3, 1.5], [-24, -86, 1.9]], lo_gom: [[36.6, -85.4, 2]], cot_set: [[6, -103.2, 2.7], [9.6, -99.4, 1.5], [2, -100.2, 1.3], [10.2, -103.6, 1.9]], dai_vong_phong: [[6, -126, 7.7]] };
    function isleGrass(isle, seed) {
        const WL = window.WorldLook, r = WL.seeded(seed), g = new THREE.Color(isle.grass), bare = BARE[isle.id] || [];
        WL.grassPatch(window.scene, Math.round(isle.r * isle.r * 5.2), q => { const a = q() * 6.2832, d = Math.sqrt(q()) * isle.r * 0.95, x = isle.x + Math.cos(a) * d, z = isle.z + Math.sin(a) * d; if (bare.some(k => Math.hypot(x - k[0], z - k[1]) < k[2])) return null; const c = g.clone().multiplyScalar(0.92 + q() * 0.18); return [x, isle.top - 0.02, z, c, 0.7 + q() * 0.5]; }, r, new THREE.Vector3(isle.x, isle.top, isle.z), isle.r + 1);
    }
    // Dây cờ giữa 2 điểm
    function bunting(b, A, B, n, colors) {
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n, sag = Math.sin(t * Math.PI) * 0.55;
            b.add(box(0.26, 0.34, 0.02), colors[i % colors.length], A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag - 0.16, A[2] + (B[2] - A[2]) * t, { ry: Math.atan2(B[0] - A[0], B[2] - A[2]) + Math.PI / 2, rz: Math.PI / 4 });
        }
    }

    const DECOR = {
        ben_dieu(b, i, rand) {
            const y = i.top, flags = [0xe5573f, 0xf2b53d, 0x3f9fb5, 0xf4ead2];
            // Lều của thợ diều + bàn + diều đang phơi
            b.add(cyl(0.09, 0.09, 2.7, 6), 0x6b4a2f, i.x - 6.6, y + 1.35, i.z - 0.6); b.add(cyl(0.09, 0.09, 2.7, 6), 0x6b4a2f, i.x - 4.2, y + 1.35, i.z - 0.6);
            b.add(cyl(0.08, 0.08, 2.0, 6), 0x6b4a2f, i.x - 6.6, y + 1.0, i.z - 2.6); b.add(cyl(0.08, 0.08, 2.0, 6), 0x6b4a2f, i.x - 4.2, y + 1.0, i.z - 2.6);
            b.add(box(3.1, 0.08, 2.5), 0xe5573f, i.x - 5.4, y + 2.42, i.z - 1.6, { rx: -0.33 }); b.add(box(0.5, 0.1, 2.52), 0xf4ead2, i.x - 5.4, y + 2.44, i.z - 1.6, { rx: -0.33 });
            b.add(box(1.9, 0.1, 0.8), 0x9a6b41, i.x - 5.4, y + 0.85, i.z - 1.9); b.add(box(0.1, 0.85, 0.7), 0x7a5332, i.x - 6.2, y + 0.42, i.z - 1.9); b.add(box(0.1, 0.85, 0.7), 0x7a5332, i.x - 4.6, y + 0.42, i.z - 1.9);
            [0, 1, 2].forEach(k => b.add(new THREE.OctahedronGeometry(0.42, 0), flags[k], i.x - 7.3 + k * 0.1, y + 1.5 + k * 0.05, i.z + 1.6 + k * 0.9, { s: [0.12, 1.25, 1] }));
            b.add(box(0.06, 0.06, 3), 0x6b4a2f, i.x - 7.3, y + 2.1, i.z + 2.5); b.add(cyl(0.05, 0.05, 2.1, 5), 0x6b4a2f, i.x - 7.3, y + 1.05, i.z + 1.0); b.add(cyl(0.05, 0.05, 2.1, 5), 0x6b4a2f, i.x - 7.3, y + 1.05, i.z + 4.0);
            // Cột cờ hai bên lối đáp
            const P = [[i.x - 3.6, i.z + 7.6], [i.x + 3.6, i.z + 7.6], [i.x + 7.8, i.z + 2.6]];
            P.forEach(p => b.add(cyl(0.07, 0.1, 3.2, 6), 0x7a5332, p[0], y + 1.6, p[1]));
            bunting(b, [P[0][0], y + 3.1, P[0][1]], [P[1][0], y + 3.1, P[1][1]], 11, flags); bunting(b, [P[1][0], y + 3.1, P[1][1]], [P[2][0], y + 3.1, P[2][1]], 9, flags);
            // Vòng đá quanh cột gió lớn
            for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; b.add(box(0.75, 0.3, 0.45), 0xa39a8a, 6 + Math.cos(a) * 3.2, y + 0.1, -74.5 + Math.sin(a) * 3.2, { ry: -a + Math.PI / 2, shade: 0.9 + rand() * 0.2 }); }
            tree(b, i.x + 6.6, y, i.z - 1.6, 1.25, 0x6fae5c, rand); tree(b, i.x + 7.6, y, i.z - 3.4, 0.9, 0x87bd63, rand); tree(b, i.x - 7.2, y, i.z - 4.2, 1.1, 0xd98c4a, rand);
            tufts(b, i, 46, [0xf7d86a, 0xf3f0e6, 0xe98fae], rand); rocks(b, i, 5, 0x9a9184, rand);
        },
        mach_nuoc(b, i, rand) {
            const y = i.top;
            b.add(new THREE.CylinderGeometry(3.0, 3.1, 0.16, 18), 0x8f9c94, i.x - 1.2, y + 0.04, i.z + 2.6); b.add(new THREE.CylinderGeometry(2.7, 2.7, 0.17, 18), 0x58b9c4, i.x - 1.2, y + 0.045, i.z + 2.6); window.WorldLook.water(window.scene, i.x - 1.2, y + 0.16, i.z + 2.6, 2.72);
            b.add(box(1.3, 0.14, 3.0), 0x4fb4d8, i.x - 1.2, y + 0.06, i.z + 5.7);
            for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 7), 0x6fbf73, i.x - 2.6 + k * 0.85, y + 0.18, i.z + 1.9 + (k % 2) * 1.5);
            tree(b, i.x - 5.2, y, i.z + 0.4, 1.3, 0x4f9d86, rand); tree(b, i.x + 4.8, y, i.z + 2.6, 1.0, 0x63b08f, rand);
            for (let k = 0; k < 6; k++) b.add(cyl(0.05, 0.06, 1.1 + rand() * 0.7, 5), 0x5f9e6a, i.x - 4.4 + rand() * 0.9, y + 0.6, i.z + 3.6 + rand() * 1.2, { rz: (rand() - 0.5) * 0.2 });
            tufts(b, i, 34, [0xbfe8f5, 0xf3f0e6], rand); rocks(b, i, 5, 0x8fa39c, rand);
        },
        lo_gom(b, i, rand) {
            const y = i.top;
            // Lò gốm lớn (phế tích) + chum vại
            b.add(new THREE.SphereGeometry(1.5, 10, 6, 0, 6.283, 0, 1.57), 0xa8623f, i.x + 3.6, y, i.z - 3.4, { s: [1, 1.15, 1] }); b.add(cyl(0.38, 0.5, 1.2, 8), 0x8a4f33, i.x + 3.6, y + 2.0, i.z - 3.4); b.add(box(0.8, 0.9, 0.3), 0x2b1a14, i.x + 2.5, y + 0.45, i.z - 2.5, { ry: -0.75 });
            [[-5.4, -1.2, 1], [-5.0, -2.2, 0.75], [-4.3, -1.7, 0.6], [5.6, 3.0, 0.9], [1.9, -5.9, 0.7]].forEach(([dx, dz, s], k) => { b.add(new THREE.SphereGeometry(0.42 * s, 8, 6), [0xc47a4e, 0x9c5636, 0xd6a06b][k % 3], i.x + dx, y + 0.42 * s, i.z + dz, { s: [1, 1.15, 1] }); b.add(cyl(0.24 * s, 0.2 * s, 0.25 * s, 8), 0x8a4f33, i.x + dx, y + 0.95 * s, i.z + dz); });
            tree(b, i.x - 5.6, y, i.z + 1.6, 1.05, 0xd9793f, rand); tree(b, i.x + 5.9, y, i.z - 0.4, 0.95, 0xe0a23f, rand);
            tufts(b, i, 30, [0xf2a65a, 0xf7d86a], rand); rocks(b, i, 6, 0xa08062, rand);
        },
        cot_set(b, i, rand) {
            const y = i.top;
            C.pillars.filter(p => p[0] === i.id).forEach(([, dx, dz, w, h, d], k) => {
                b.add(box(w, h, d), 0x69667e, i.x + dx, y + h / 2, i.z + dz, { shade: 0.95 + k * 0.08 });
                for (let s = 0; s < 3; s++) b.add(box(w + 0.1, 0.14, d + 0.1), 0x4f4c66, i.x + dx, y + h * (0.25 + s * 0.27), i.z + dz);
                b.add(box(w + 0.02, 0.1, d + 0.02), 0x9a95c9, i.x + dx, y + h - 0.045, i.z + dz);
            });
            for (let k = 0; k < 5; k++) { const a = 0.5 + k * 1.2; b.add(cone(0.22, 1.1 + rand() * 0.8, 5), 0xb9a2f2, i.x + Math.cos(a) * 5.7, y + 0.5, i.z + Math.sin(a) * 5.7, { rz: (rand() - 0.5) * 0.5, rx: (rand() - 0.5) * 0.5 }); }
            tufts(b, i, 26, [0xcbb6ff, 0xf3f0e6], rand); rocks(b, i, 6, 0x716d86, rand);
        },
        dai_vong_phong(b, i, rand) {
            const y = i.top;
            b.add(new THREE.CylinderGeometry(7.4, 7.6, 0.14, 36), 0xd6d2cd, i.x, y, i.z); b.add(new THREE.CylinderGeometry(6.6, 6.6, 0.15, 36), 0xd9ac58, i.x, y + 0.005, i.z); b.add(new THREE.CylinderGeometry(6.45, 6.45, 0.16, 36), 0xbdb8bb, i.x, y + 0.01, i.z); b.add(new THREE.CylinderGeometry(4.3, 4.3, 0.17, 36), 0xd9ac58, i.x, y + 0.012, i.z); b.add(new THREE.CylinderGeometry(4.15, 4.15, 0.18, 36), 0xe2dfda, i.x, y + 0.015, i.z);
            for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; b.add(box(2.1, 0.02, k % 2 ? 0.05 : 0.14), k % 2 ? 0x9a949c : 0xd9ac58, i.x + Math.cos(a) * 5.35, y + 0.1, i.z + Math.sin(a) * 5.35, { ry: -a }); }
            C.posts.list.forEach(([deg, h]) => {      // không xoay: hình khớp đúng hộp va chạm
                const r = deg * Math.PI / 180, w = C.posts.size, x = i.x + Math.cos(r) * C.posts.ring, z = i.z + Math.sin(r) * C.posts.ring;
                const k = 0.92 + rand() * 0.1; b.add(cyl(w * 0.5, w * 0.54, h, 10), 0xc9c5c6, x, y + h / 2, z, { shade: k }); b.add(box(1.15, 0.3, 1.15), 0x9a949c, x, y + 0.15, z); b.add(cyl(w * 0.56, w * 0.56, 0.1, 10), 0xd9ac58, x, y + 0.42, z); b.add(cyl(w * 0.53, w * 0.53, 0.08, 10), 0xd9ac58, x, y + h * 0.72, z);
                if (h > 4) { b.add(box(1.1, 0.28, 1.1), 0xdedad6, x, y + h + 0.1, z); b.add(cyl(w * 0.44, w * 0.48, 1.0, 10), 0xc9c5c6, x, y + h + 1.1, z, { rz: 0.06, shade: k }); b.add(new THREE.OctahedronGeometry(0.2, 0), 0xd9ac58, x, y + h + 2.05, z); }
            });
            // Khung diều khổng lồ sau đài
            b.add(box(0.22, 9, 0.22), 0x7a5332, i.x, y + 4.6, i.z - 11.2); b.add(box(7.2, 0.18, 0.18), 0x7a5332, i.x, y + 6.2, i.z - 11.2);
            [[-1, 1, 0xe5573f], [1, 1, 0xf2b53d], [-1, -1, 0xf4ead2], [1, -1, 0x3f9fb5]].forEach(([sx, sy, c]) => { const P = [i.x, y + 6.2, i.z - 11.1], Q = [i.x + sx * 3.5, y + 6.2, i.z - 11.1], R = [i.x, y + 6.2 + sy * (sy > 0 ? 2.8 : 4.6), i.z - 11.1]; if (sx * sy > 0) b.tri(P, Q, R, c); else b.tri(P, R, Q, c); });
            tree(b, i.x - 9.4, y, i.z + 4.8, 1.2, 0x79b56a, rand); tree(b, i.x + 9.2, y, i.z + 5.4, 1.0, 0x8fc275, rand);
            tufts(b, i, 50, [0xf7d86a, 0xe98fae, 0xf3f0e6], rand);
        }
    };

    function buildIsles() {
        const mat = window.WorldLook.look({ vc: true, double: true, brush: 0.36 });
        C.isles.forEach((isle, k) => {
            const rand = rng(77 + k * 131), b = new Builder();
            isleRock(b, isle, rand);
            if (DECOR[isle.id]) DECOR[isle.id](b, isle, rand);
            isleGrass(isle, 900 + k);
            const mesh = b.mesh(mat); mesh.name = 'isle_' + isle.id; built.root.add(mesh); isle.mesh = mesh;
            if (typeof obstacleMeshes !== 'undefined') obstacleMeshes.push(mesh);      // tia ngắm (Aim) dừng trên mặt đảo
            // Hình tròn = 7 hộp lồng nhau (cùng mặt trên), nới 2% để bậc thang giữa các hộp không hụt vào trong mép cỏ.
            [10, 22, 34, 45, 56, 68, 80].forEach(d => { const a = d * Math.PI / 180, D = isle.r * 1.02 * 2; addObstacle(mesh, isle.x, isle.z, isle.top, D * Math.cos(a), C.isleThickness, D * Math.sin(a)); });
        });
        C.pillars.forEach(([id, dx, dz, w, h, d]) => { const i = isleById[id]; addObstacle(i.mesh, i.x + dx, i.z + dz, i.top + h, w, h, d); });
        { const i = isleById[C.posts.isle]; C.posts.list.forEach(([deg, h]) => { const a = deg * Math.PI / 180; addObstacle(i.mesh, i.x + Math.cos(a) * C.posts.ring, i.z + Math.sin(a) * C.posts.ring, i.top + h, C.posts.size, h, C.posts.size); }); }
        // Cổng Gió trên mặt đất
        window.WorldLook.windGate(built.root, C.gate.x, getTerrainHeight(C.gate.x, C.gate.z), C.gate.z);
    }

    // ------------------------------------------------------------------ cột gió
    let streakTex = null;
    function streakTexture() {
        if (streakTex) return streakTex;
        const c = document.createElement('canvas'); c.width = 128; c.height = 256;
        const x = c.getContext('2d'), r = rng(5);
        for (let i = 0; i < 30; i++) { const px = r() * 128, h = 40 + r() * 110, y = r() * 256, g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,' + (0.35 + r() * 0.5) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px, y, 1.5 + r() * 3, h); x.fillRect(px, y - 256, 1.5 + r() * 3, h); }
        streakTex = new THREE.CanvasTexture(c); streakTex.wrapS = streakTex.wrapT = THREE.RepeatWrapping;
        return streakTex;
    }
    function buildWinds() {
        C.winds.forEach(w => {
            const tex = streakTexture().clone(); tex.needsUpdate = true; tex.repeat.set(2, 1);
            const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0x6fdccb, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
            const mesh = new THREE.Mesh(new THREE.CylinderGeometry(w.r, w.r * 0.82, 1, 20, 1, true), mat);
            mesh.raycast = function () {}; mesh.renderOrder = 5; built.root.add(mesh);
            const ring = new THREE.Mesh(new THREE.RingGeometry(w.r * 0.72, w.r * 0.86, 32), new THREE.MeshBasicMaterial({ color: 0xa7f3e3, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
            ring.rotation.x = -Math.PI / 2; ring.raycast = function () {}; built.root.add(ring);
            const o = { def: w, mesh: mesh, tex: tex, ring: ring, top: w.top, base: 0 };
            o.base = window.getInitialGroundY ? window.getInitialGroundY(w.x, w.z, 0.4, 0.4) : w.bottom;
            built.winds.push(o); layoutWind(o);
        });
    }
    function windTarget(o) { const w = o.def; return (w.topOpen && (w.requires || []).every(id => window.WorldState.isActivated(id))) ? w.topOpen : w.top; }
    function layoutWind(o) {
        const h = o.top - o.base; o.mesh.scale.y = h; o.mesh.position.set(o.def.x, o.base + h / 2, o.def.z); o.tex.repeat.y = h / 14; o.ring.position.set(o.def.x, o.base + 0.1, o.def.z);
    }
    function windAt(p) {
        for (let i = 0; i < built.winds.length; i++) {
            const o = built.winds[i], dx = p.x - o.def.x, dz = p.z - o.def.z;
            if (dx * dx + dz * dz <= o.def.r * o.def.r && p.y >= o.def.bottom && p.y <= o.top + 0.5) return o;
        }
        return null;
    }
    window.isInWindColumn = function () { return built.ready && !!windAt(player.position); };   // 07 + ui.js: nới điều kiện mở cánh
    // Gọi từ updatePhysics() (08) khi đang lượn: trả về vận tốc dọc mới.
    window.getGlideVerticalSpeed = function (p, dt) {
        const W = C.wind, o = built.ready ? windAt(p.position) : null;
        if (!o) { return p.velocity.y > W.glideFall ? Math.max(W.glideFall, p.velocity.y - 14 * dt) : W.glideFall; }
        const room = o.top - p.position.y, target = W.riseSpeed * Math.max(0, Math.min(1, room / W.topEase));
        return p.velocity.y + (target - p.velocity.y) * Math.min(1, W.response * dt);
    };

    // ------------------------------------------------------------------ đèn gió / lò (mục tiêu đánh được)
    function labelSprite(text, color) {
        const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
        x.fillStyle = 'rgba(18,16,30,.82)'; x.beginPath(); x.arc(32, 32, 30, 1.57, 4.71); x.arc(96, 32, 30, 4.71, 1.57); x.fill();
        x.fillStyle = '#' + color.toString(16).padStart(6, '0'); x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 34);
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); s.scale.set(1.3, 0.65, 1); s.raycast = function () {};
        return s;
    }
    function elementOf(impact) {
        const id = impact && impact.source && impact.source.sourceCharacterId, roster = window.CHARACTER_ROSTER || {};
        const ch = id ? (roster[id] || Object.values(roster).find(r => r && r.id === id)) : (window.getActiveCharacterData && window.getActiveCharacterData());
        return ch ? ch.element : null;
    }
    // Kế thừa Enemy (dummy bất tử) để MỌI loại đòn sẵn có — cận chiến, tên, tia, vùng — trúng được mà không sửa đòn nào.
    class ElementTotem extends window.Enemy {
        constructor(puzzle, x, z, y) {
            super(x, z);
            this.isElementTotem = true; this.puzzle = puzzle; this.fixed = new THREE.Vector3(x, y + this.height / 2, z); this.lit = false; this.timer = 0; this.glow = 0;
            while (this.mesh.children.length) { const c = this.mesh.children[0]; this.mesh.remove(c); if (c.geometry) c.geometry.dispose(); }
            const e = ELEMENT[puzzle.element], b = new Builder(), h = -this.height / 2;
            b.add(cyl(0.5, 0.62, 0.3, 8), 0x7d7568, 0, h + 0.15, 0); b.add(cyl(0.26, 0.36, 0.8, 8), 0x9a9184, 0, h + 0.7, 0); b.add(cyl(0.6, 0.34, 0.34, 8), 0x6f675b, 0, h + 1.25, 0);
            const stand = b.mesh(window.WorldLook.look({ vc: true, brush: 0.3 })); this.mesh.add(stand);
            this.coreMat = new THREE.MeshStandardMaterial({ color: e.color, emissive: e.color, emissiveIntensity: 0.12, roughness: 0.35 });
            this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), this.coreMat); this.core.position.y = h + 1.75; this.mesh.add(this.core);
            this.halo = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), new THREE.MeshBasicMaterial({ color: e.color, transparent: true, opacity: 0, depthWrite: false })); this.halo.position.y = h + 1.75; this.halo.raycast = function () {}; this.mesh.add(this.halo);
            this.label = labelSprite(e.label, e.color); this.label.position.y = h + 2.75; this.mesh.add(this.label);
            this.pin();
        }
        pin() { this.position.copy(this.fixed); this.velocity.set(0, 0, 0); this.knockback.set(0, 0, 0); this.mesh.position.copy(this.fixed); this.mesh.scale.set(1, 1, 1); this.aabb.updateFromObject(this.mesh, this.width, this.height, this.depth); }
        alignToGround() { if (this.fixed) this.pin(); }
        takeDamage(amount, direction, isHydro, impact) { hitTotem(this, elementOf(impact)); }
        update(dt) {
            this.pin();
            const on = this.lit ? 1 : 0; this.glow += (on - this.glow) * Math.min(1, dt * 6);
            this.coreMat.emissiveIntensity = 0.12 + this.glow * (1.3 + Math.sin(built.t * 7 + this.fixed.x) * 0.2);
            this.core.rotation.y += dt * (0.5 + this.glow * 2.5); this.core.position.y = -this.height / 2 + 1.75 + Math.sin(built.t * 2 + this.fixed.z) * 0.05;
            this.halo.material.opacity = this.glow * (0.24 + Math.sin(built.t * 5) * 0.05); this.halo.scale.setScalar(1 + this.glow * 0.25);
            this.label.visible = !this.lit;
        }
    }
    function puzzleTotems(pz) { return built.totems.filter(t => t.puzzle === pz); }
    function setLit(t, on) { t.lit = on; t.alive = !on; }          // đã cháy thì không còn là mục tiêu tự ngắm
    function hitTotem(t, element) {
        const pz = t.puzzle, e = ELEMENT[pz.element];
        if (t.lit || window.WorldState.isActivated(pz.id)) return;
        if (pz.mustClimb && window.player.position.y < t.fixed.y - C.climbReach) { if (wrongCd <= 0) { wrongCd = C.popupCooldown.wrongHit; popup('fa-solid fa-mountain text-violet-300', 'Đèn ở quá cao — hãy leo lên đỉnh cột'); } return; }
        if (element !== pz.element) { if (wrongCd <= 0) { wrongCd = C.popupCooldown.wrongHit; popup('fa-solid fa-wind text-stone-300', pz.name + ' chỉ cháy bằng nguyên tố ' + e.label); } return; }
        setLit(t, true); t.timer = pz.hold;
        if (window.spawnGroundRing) window.spawnGroundRing(new THREE.Vector3(t.fixed.x, t.fixed.y - t.height / 2 + 0.05, t.fixed.z), 2.2, e.color, { life: 0.5, thickness: 0.18 });
        const all = puzzleTotems(pz), lit = all.filter(x => x.lit).length;
        if (lit === all.length) solve(pz);
        else popup('fa-solid fa-fire text-orange-300', 'Lò cháy ' + lit + '/' + all.length + ' — thắp nốt trước khi tắt');
    }
    function solve(pz) {
        if (!window.WorldState.activate(pz.id)) return;
        popup('fa-solid fa-lightbulb text-amber-300', 'Đã thắp ' + pz.name);
        if (window.sfx && window.sfx.playBurst) window.sfx.playBurst();
        syncFromState();
        window.GameEvents.emit('world:activated', { id: pz.id });
        if (lampIds().every(id => window.WorldState.isActivated(id))) popup('fa-solid fa-wind text-teal-200', 'Cột gió ở Bến Diều mạnh hẳn lên!');
    }
    function lampIds() { return C.puzzles.map(p => p.id); }
    function buildTotems() {
        C.puzzles.forEach(pz => { const i = isleById[pz.isle]; pz.totems.forEach(([dx, dz, dy]) => { const t = new ElementTotem(pz, i.x + dx, i.z + dz, i.top + dy); built.totems.push(t); enemies.push(t); }); });
    }

    // ------------------------------------------------------------------ vụn gió, rương, NPC, diều
    function shardId(k) { return 'wind_shard_' + (k + 1); }
    function buildShards() {
        const geo = new THREE.OctahedronGeometry(0.3, 0), ring = new THREE.TorusGeometry(0.55, 0.035, 6, 24);
        const mat = new THREE.MeshStandardMaterial({ color: 0xa7f3e3, emissive: 0x2dd4bf, emissiveIntensity: 0.9, roughness: 0.3 }), rm = new THREE.MeshBasicMaterial({ color: 0xe6fffa, transparent: true, opacity: 0.75 });
        C.shards.forEach((s, k) => {
            const g = new THREE.Group(); g.position.set(s[0], s[1], s[2]);
            const a = new THREE.Mesh(geo, mat), r = new THREE.Mesh(ring, rm); a.scale.y = 1.6; g.add(a); g.add(r); a.raycast = r.raycast = function () {};
            built.root.add(g); built.shards.push({ id: shardId(k), group: g, ring: r, core: a, y: s[1], taken: false });
        });
    }
    function shardCount() { return built.shards.filter(s => window.WorldState.isActivated(s.id)).length; }
    function takeShard(s) {
        if (!window.WorldState.activate(s.id)) return;
        s.taken = true; s.group.visible = false;
        popup('fa-solid fa-feather text-teal-200', 'Vụn Gió ' + shardCount() + '/' + built.shards.length);
        window.REWARD_HANDLERS.primogem(C.shard.primogem); window.REWARD_HANDLERS.exp(C.shard.exp);
        window.GameEvents.emit('world:activated', { id: s.id });
    }
    function buildChests() {
        C.chests.forEach(c => {
            const i = isleById[c.isle], pos = new THREE.Vector3(i.x + c.dx, i.top, i.z + c.dz);
            const ch = new window.WorldChest(pos, c); ch.meshGroup.position.copy(pos); ch.meshGroup.rotation.y = c.yaw || 0;
            window.scene.add(ch.meshGroup); interactables.push(ch); built.chests[c.id] = ch;
        });
    }
    class KiteMaker extends window.NPC {
        constructor(pos) { super(pos, C.npc.id, 'Nhấn F để nói chuyện với ' + C.npc.name); }
        getDialogueState() { return (window.StoryQuest && window.StoryQuest.dialogueStateFor(this.npcId)) || 'idle'; }
        onDialogueAction(action) { return !!(window.StoryQuest && window.StoryQuest.handleNpcAction(this.npcId, action, this)); }
    }
    function buildNpc() {
        const n = C.npc, i = isleById[n.isle], pos = new THREE.Vector3(i.x + n.dx, i.top, i.z + n.dz), npc = new KiteMaker(pos), b = new Builder();
        b.add(cyl(0.3, 0.44, 1.1, 10), 0x3f7f8f, 0, 0.6, 0); b.add(new THREE.SphereGeometry(0.33, 10, 8), 0x3f7f8f, 0, 1.16, 0); b.add(box(0.5, 0.62, 0.1), 0xf4ead2, 0, 0.72, 0.36, { rx: -0.1 });
        b.add(new THREE.SphereGeometry(0.22, 12, 10), 0xf0cda4, 0, 1.5, 0); b.add(cone(0.52, 0.28, 12), 0xd9b56a, 0, 1.76, 0); b.add(box(0.1, 0.1, 0.04), 0xe5573f, 0.18, 1.08, 0.32);
        b.add(new THREE.OctahedronGeometry(0.42, 0), 0xe5573f, 0.55, 1.15, 0.1, { s: [0.9, 1.25, 0.1], rz: 0.2 });
        const m = b.mesh(window.WorldLook.look({ vc: true, brush: 0.25 })); m.matrixAutoUpdate = true; m.position.copy(pos); m.rotation.y = Math.atan2(6 - pos.x, -62 - pos.z); built.root.add(m);
        npc.mesh = m; interactables.push(npc); built.npc = npc;
        window.NPC_DIALOGUE_DATA[n.id] = Object.assign({ idle: [{ speaker: n.name, text: 'Gió hôm nay đẹp quá!', choices: [{ text: 'Tạm biệt', action: 'end' }] }] }, window.NPC_DIALOGUE_DATA[n.id] || {});
    }
    function buildKites() {
        const i = isleById.ben_dieu, mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
        [[-4, 2, 15, [0xe5573f, 0xf2b53d]], [4.5, 4, 19, [0x3f9fb5, 0xf4ead2]], [1, -6, 24, [0xf2b53d, 0x9b5fc0]]].forEach(([dx, dz, h, c], k) => {
            const b = new Builder(), s = 1.5 + k * 0.25;
            b.tri([0, s, 0], [-s * 0.8, 0, 0.12], [0, 0, 0.3], c[0]); b.tri([0, s, 0], [0, 0, 0.3], [s * 0.8, 0, 0.12], c[1]); b.tri([0, -s * 1.3, 0], [0, 0, 0.3], [-s * 0.8, 0, 0.12], c[1]); b.tri([0, -s * 1.3, 0], [s * 0.8, 0, 0.12], [0, 0, 0.3], c[0]);
            for (let t = 0; t < 5; t++) b.add(box(0.34, 0.16, 0.02), c[t % 2], Math.sin(t) * 0.25, -s * 1.3 - 0.45 - t * 0.5, 0, { rz: t % 2 ? 0.5 : -0.5 });
            const m = b.mesh(mat); m.matrixAutoUpdate = true; m.raycast = function () {}; built.root.add(m);
            const anchor = new THREE.Vector3(i.x + dx, i.top + 0.5, i.z + dz), lg = new THREE.BufferGeometry().setFromPoints([anchor, anchor.clone()]), line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xf4ead2, transparent: true, opacity: 0.7 }));
            line.raycast = function () {}; line.frustumCulled = false; built.root.add(line); built.kites.push({ mesh: m, line: line, anchor: anchor, h: h, k: k });
        });
        // Thác nước chảy khỏi Đảo Mạch Nước
        const mi = isleById.mach_nuoc, tex = streakTexture().clone(); tex.needsUpdate = true; tex.repeat.set(0.6, 1.1);
        const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 17), new THREE.MeshBasicMaterial({ map: tex, color: 0xbfeaf7, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
        fall.position.set(mi.x - 1.2, mi.top - 8.4, mi.z + 7.35); fall.raycast = function () {}; built.root.add(fall); built.falls.push(tex);
        // Chấm tròn chỉ chỗ đáp khi đang ở trên không (đứng trên đất đã có bóng nắng thật)
        built.blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshBasicMaterial({ color: 0x0b1220, transparent: true, opacity: 0.32, depthWrite: false }));
        built.blob.rotation.x = -Math.PI / 2; built.blob.visible = false; built.blob.raycast = function () {}; built.root.add(built.blob);
    }

    // ------------------------------------------------------------------ đồng bộ với WorldState (sau nạp save / sau khi giải đố)
    function syncFromState() {
        if (!built.ready) return;
        const WS = window.WorldState;
        built.totems.forEach(t => {
            const done = WS.isActivated(t.puzzle.id), idx = enemies.indexOf(t);
            if (done) { setLit(t, true); t.timer = 0; if (idx !== -1) enemies.splice(idx, 1); } else { if (idx === -1) enemies.push(t); if (t.puzzle.hold === 0 || !t.timer) setLit(t, false); }
        });
        built.shards.forEach(s => { s.taken = WS.isActivated(s.id); s.group.visible = !s.taken; });
        Object.keys(built.chests).forEach(id => { const c = built.chests[id]; if (c && WS.isOpened(id) && !c.pendingRemoval && !c.isOpened) { c.isOpened = true; c.state = 'opened'; c.removeFromWorld(); } });
    }

    // ------------------------------------------------------------------ rơi khỏi đảo + biên vùng trời
    function isleUnder(p) {
        for (let k = 0; k < C.isles.length; k++) { const i = C.isles[k]; if (Math.hypot(p.x - i.x, p.z - i.z) <= i.r + 0.6 && p.y >= i.top - 0.5) return i; }
        return null;
    }
    function safePoint() {
        if (lastSafe) return new THREE.Vector3(lastSafe.safe[0], lastSafe.top + player.height / 2 + 0.05, lastSafe.safe[1]);
        const s = C.gate.safe; return new THREE.Vector3(s[0], getTerrainHeight(s[0], s[1]) + player.height / 2 + 0.05, s[1]);
    }
    function rescue() {
        if (window.cancelHeldCombatInput) window.cancelHeldCombatInput('fall');
        if (player.isGliding && window.deactivateGlider) window.deactivateGlider();
        // Đang đâm xuống (đánh giữa lúc lượn) mà không có đất để chạm: kết thúc đòn như nhánh rơi xuống nước ở 08, nếu không
        // attackState kẹt mãi ở 'plunge' và nhân vật không đánh được nữa.
        if (player.isPlunging || player.attackState === 'plunge') {
            player.attackState = 'idle';
            if (window.closeBurstStateIfPending) window.closeBurstStateIfPending();
            const grip = getWeaponGripRotation(); player.sword.rotation.set(grip.x + player.tiltRoot.rotation.x, grip.y, grip.z);
        }
        player.softTargetLockY = null;
        player.isPlunging = false; player.isClimbing = false; player.isDashing = false;
        player.position.copy(safePoint()); player.velocity.set(0, 0, 0); player.inputVelocity.set(0, 0, 0);
        player.fallStartY = player.position.y; player.wasGrounded = true; player.mesh.position.copy(player.position);
        popup('fa-solid fa-wind text-teal-200', 'Một luồng gió đưa bạn trở lại');
    }
    // Gọi từ clampPlayerToPlayArea() (16) khi người chơi ở quá mép Nam. true = đã xử lý xong (16 không chặn nữa).
    function handleSouthEdge(p, limit) {
        if (!built.ready) return false;
        const prev = strip.lastZ; strip.lastZ = p.position.z;
        if (p.position.z >= -limit) return true;
        if (p.position.z < C.bounds.zMin) { p.position.z = C.bounds.zMin; if (p.velocity.z < 0) p.velocity.z = 0; return true; }
        if (p.position.z < C.bounds.zMax) return true;
        // Dải -47..-50 còn mặt đất: đi bộ ra thì vẫn bị chặn như cũ; bay qua hoặc vừa đáp từ ngoài vào thì cho qua.
        const high = !p.isGrounded && p.position.y - p.height / 2 > getTerrainHeight(p.position.x, p.position.z) + 2.5;
        if (high) return true;
        if (prev < -limit) { p.position.z = Math.max(p.position.z, prev); strip.lastZ = p.position.z; return true; }
        strip.lastZ = -limit;      // 16 sẽ kẹp về đúng mép
        return false;
    }

    // ------------------------------------------------------------------ vòng lặp (gọi từ updateWorld — 16)
    function update(dt) {
        if (!built.ready) return;
        built.t += dt; if (wrongCd > 0) wrongCd -= dt; if (hintCd > 0) hintCd -= dt;
        const p = player.position, near = p.z < -30, t = built.t;

        built.winds.forEach(o => {
            const target = windTarget(o); if (o.top !== target) { o.top = Math.abs(target - o.top) < 0.05 ? target : o.top + (target - o.top) * Math.min(1, dt * 1.5); layoutWind(o); }
            o.tex.offset.y -= dt * 0.75; o.mesh.rotation.y += dt * 0.5; o.ring.material.opacity = 0.4 + Math.sin(t * 3) * 0.15;
        });
        built.falls.forEach(f => { f.offset.y += dt * 0.9; });
        built.kites.forEach(q => {
            const x = q.anchor.x + Math.sin(t * 0.5 + q.k * 2) * 2.2 + 3, y = q.anchor.y + q.h + Math.sin(t * 0.9 + q.k) * 0.8, z = q.anchor.z + 4 + Math.cos(t * 0.4 + q.k) * 1.5;
            q.mesh.position.set(x, y, z); q.mesh.rotation.set(-0.35, Math.sin(t * 0.6 + q.k) * 0.35, Math.sin(t * 1.3 + q.k) * 0.16);
            const a = q.line.geometry.attributes.position; a.setXYZ(1, x, y, z); a.needsUpdate = true;
        });
        built.shards.forEach((s, k) => {
            if (s.taken) return;
            s.group.position.y = s.y + Math.sin(t * 1.7 + k) * 0.15; s.core.rotation.y += dt * 1.8; s.ring.rotation.set(t * 0.9 + k, t * 0.7, 0);
            if (near && !player.isDead && p.distanceTo(s.group.position) < C.shard.pickRadius) takeShard(s);
        });
        C.puzzles.forEach(pz => {
            if (!pz.hold || window.WorldState.isActivated(pz.id)) return;
            let off = 0; puzzleTotems(pz).forEach(q => { if (!q.lit) return; q.timer -= dt; if (q.timer <= 0) { setLit(q, false); off++; } });
            if (off) popup('fa-solid fa-wind text-stone-300', 'Gió thổi tắt lò rồi — thắp cả ba thật nhanh');
        });

        // Quái bị đánh văng khỏi đảo = hạ gục.
        if (near) enemies.forEach(e => {
            if (!e.isFieldEnemy || !e.alive || e.position.z > C.bounds.zMax) return;
            if (e.position.y < (isleById[C.encounterIsle].top - C.knockOffDepth) && e.die('knocked_off')) popup('fa-solid fa-wind text-teal-200', e.name + ' bị gió cuốn khỏi đảo!');
        });

        const on = player.isGrounded ? isleUnder(p) : null;
        if (on) lastSafe = on; else if (player.isGrounded && p.z > C.bounds.zMax) lastSafe = null;
        if (p.y < C.fallY && contains(p.x, p.z) && !player.isDead) rescue();

        // Nhắc cách bay: đứng trong cột gió mà chưa mở cánh.
        inWind = windAt(p);
        if (inWind && player.isGrounded && hintCd <= 0) { hintCd = C.popupCooldown.glideHint; popup('fa-solid fa-wind text-teal-200', window.isMobile ? 'Chạm Nhảy hai lần để mở cánh lượn' : 'Nhấn Space hai lần để mở cánh lượn'); }

        const showBlob = p.z < C.bounds.zMax + 2;
        const skyUi = showBlob || !!inWind;
        if (built.skyUi !== skyUi) { built.skyUi = skyUi; document.body.classList.toggle('in-sky-isles', skyUi); }
        built.blob.visible = false;
        if (showBlob) { const gy = window.getGroundYForPosition(p); if (!player.isGrounded && gy > -50 && p.y - gy < 30) { built.blob.visible = true; built.blob.position.set(p.x, gy + 0.06, p.z); built.blob.scale.setScalar(Math.max(0.45, 1 - (p.y - gy) * 0.03)); } }
    }

    // ------------------------------------------------------------------ API
    function getAnchor(id) {
        const pz = C.puzzles.find(q => q.id === id), far = player && player.position.z > C.bounds.zMax;
        const gate = { x: C.gate.x, y: getTerrainHeight(C.gate.x, C.gate.z) + 4.4, z: C.gate.z };
        if (id === 'wind_gate') return gate;
        if (id === C.npc.id) { if (far) return gate; const q = built.npc.position; return { x: q.x, y: q.y + 2.5, z: q.z }; }
        if (id === 'kite_maker_self') { const q = built.npc.position; return { x: q.x, y: q.y + 2.5, z: q.z }; }
        if (id === 'vong_phong_lamps') {     // đèn chưa thắp gần nhất
            if (far) return gate;
            let best = null, bd = Infinity;
            built.totems.forEach(t => { if (t.lit || window.WorldState.isActivated(t.puzzle.id)) return; const d = t.fixed.distanceTo(player.position); if (d < bd) { bd = d; best = t; } });
            return best ? { x: best.fixed.x, y: best.fixed.y + 2.3, z: best.fixed.z } : null;
        }
        if (pz) { const t = puzzleTotems(pz)[0]; return { x: t.fixed.x, y: t.fixed.y + 2.3, z: t.fixed.z }; }
        const i = isleById[id];
        if (i) return far ? gate : { x: i.x, y: i.top + 3, z: i.z };
        if (id === C.encounter) { const b = window.ENCOUNTER_DEFINITIONS[id].beacon; return far ? gate : { x: b.x, y: isleById.dai_vong_phong.top + 3.2, z: b.z }; }
        return null;
    }

    window.initSkyIsles = function () {
        if (built.ready || !window.scene || !window.WorldState || !window.WorldChest) return;
        const WS = window.WorldState;
        lampIds().concat([C.clearedId], C.shards.map((s, k) => shardId(k))).forEach(id => WS.registerId('activated', id));
        C.chests.forEach(c => WS.registerId('opened', c.id));
        built.root = new THREE.Group(); built.root.name = 'sky_isles'; window.scene.add(built.root);
        buildIsles(); buildWinds(); buildTotems(); buildShards(); buildChests(); buildNpc(); buildKites();
        WS.registerZone({ id: 'cong_gio', name: 'Cổng Gió', x: C.gate.x, z: C.gate.z, radius: 4 });
        C.isles.forEach(i => WS.registerZone({ id: i.id, name: i.name, x: i.x, z: i.z, radius: i.r, minY: i.top }));
        window.GameEvents.on('encounter:completed', e => {
            if (e.id !== C.encounter || !WS.activate(C.clearedId)) return;
            window.GameEvents.emit('world:activated', { id: C.clearedId });
        });
        // Người chơi tới Tháp Canh mà chưa biết Cổng Gió: nhắc một câu (mỗi lần vào vùng, tới khi đã tìm ra).
        window.GameEvents.on('world:enter', e => { if (e.id === 'watchtower' && !WS.isDiscovered('cong_gio')) popup('fa-solid fa-wind text-teal-200', 'Có tiếng gió lạ phía sau tháp…'); });
        built.ready = true;
        syncFromState();
    };

    window.SkyIsles = {
        CONFIG: C, contains: contains, update: update, syncFromState: syncFromState, getAnchor: getAnchor, handleSouthEdge: handleSouthEdge, lampIds: lampIds,
        hasNpc(id) { return !!(built.npc && built.npc.npcId === id); },
        // Gục trên đảo thì hồi sinh ở Bến Diều thay vì về khu cắm trại.
        respawnPoint() { if (!built.ready || !contains(player.position.x, player.position.z)) return null; lastSafe = isleById.ben_dieu; return safePoint(); },
        get ready() { return built.ready; }, get totems() { return built.totems; }, get winds() { return built.winds; }, get shards() { return built.shards; }, get chests() { return built.chests; }, get npc() { return built.npc; }, get root() { return built.root; }
    };
})();

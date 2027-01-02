// ============================================================
// VÒNG 3 — CẢNH MỞ ĐẦU "CỔNG GIÓ" (nạp ngay trước opening.js)
// ============================================================
// Cảnh 3D riêng của màn tiêu đề: đường đá nổi trên biển mây dẫn tới Cổng Gió của Vọng Phong. Mọi hình đều dựng bằng mã.
// File này chỉ VẼ. Thứ tự màn hình, nhập tên, vào game nằm ở opening.js.
//   OpeningScene.open(khung)      dựng cảnh trong phần tử khung, trả về false nếu máy không mở được WebGL
//   OpeningScene.fly(xong)        bay dọc con đường, cổng mở; gọi xong() đúng một lần khi màn hình đã trắng
//   OpeningScene.hurry()          đang bay mà chạm thêm -> bay nhanh hơn
//   OpeningScene.close()          giải phóng toàn bộ, trả lại ngữ cảnh WebGL (game cần một ngữ cảnh riêng ngay sau đó)
// Cảnh có ngữ cảnh WebGL riêng vì lúc này renderer của game chưa tồn tại. Phải close() trước khi vào game.
// Riêng lúc Thoát về màn hình chính thì hai ngữ cảnh cùng sống tới khi chơi tiếp (game được giữ nguyên trong bộ nhớ).
(function () {
    'use strict';
    // ---------------------------------------------------------------- số chỉnh được
    const CFG = {
        fov: 40, pixelRatio: 1.75,
        cam: { from: [0, 15, 25], rest: [0, 2.55, 17.6], look: [0, 3.05, 0] },
        settle: 3.4,                 // s — máy quay hạ từ trời xuống con đường
        fly: 4.6, flyFast: 2.6,      // s, và hệ số tăng tốc khi chạm thêm
        doorAt: [0.16, 0.66],        // phần quãng bay mà hai cánh cổng mở
        sway: 0.16,                  // m — máy quay trôi nhẹ khi đứng chờ
        clouds: 54, motes: 110, streaks: 7
    };
    // Trời theo giờ trên máy người chơi. sky = [đỉnh, giữa, chân trời]; cloud = [sáng, tối].
    const TIMES = {
        dawn:  { sky: ['#40619b', '#e9a7a0', '#ffe3b8'], cloud: ['#fff0dc', '#b08fb6'], fog: '#efc3b0', stone: '#b9a9b4', path: '#e6d3cb', sun: '#ffd9a0', hemi: ['#ffd9cf', '#6c6690', 0.78], amb: 0.74, disc: [-9, 8.5, 1.5, '#fff3cf'], stars: 0.15, light: true },
        day:   { sky: ['#2b78cf', '#7fc4f0', '#e2f5ff'], cloud: ['#ffffff', '#93bfe4'], fog: '#c3e4f7', stone: '#aebccb', path: '#e6e7df', sun: '#fff4d6', hemi: ['#e2f1ff', '#7288a8', 0.78], amb: 0.62, disc: [-10, 13, 1.5, '#fffdf0'], stars: 0, light: true },
        dusk:  { sky: ['#2b3372', '#c5688f', '#ffbd72'], cloud: ['#ffd3a6', '#6b5796'], fog: '#d98c8f', stone: '#8d7d9c', path: '#dcb4a4', sun: '#ffab66', hemi: ['#f4b3b0', '#443e70', 0.78], amb: 0.92, disc: [-9, 7.5, 1.9, '#ffe0a8'], stars: 0.35, light: true },
        night: { sky: ['#0e1546', '#2a4492', '#74addf'], cloud: ['#aedfff', '#2c559f'], fog: '#3f6cb4', stone: '#56709c', path: '#8fb9dc', sun: '#a9cfff', hemi: ['#88b6f0', '#1b2a5c', 0.72], amb: 0.85, disc: [-8.5, 11, 1.5, '#eef6ff'], stars: 1, light: false }
    };
    // Sáu cánh diều, màu theo nguyên tố của sáu nhân vật.
    const KITES = [[-4.9, 7.0, -4, '#3ba3ff'], [5.1, 7.5, -5, '#f0703a'], [-6.9, 10.3, -12, '#a76bf0'], [7.2, 9.4, -11, '#35c9ac'], [-3.3, 10.9, -14, '#e8dfcc'], [3.6, 12.0, -16, '#c48bff']];

    const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
    const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
    const clamp01 = t => Math.max(0, Math.min(1, t));
    function timeOfDay(h) { return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night'; }

    let S = null;        // toàn bộ trạng thái của lần mở hiện tại; null = đang đóng

    // ---------------------------------------------------------------- tranh vẽ bằng canvas
    function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
    // Mây: kênh đỏ = độ sáng (shader pha giữa màu sáng và tối), alpha = hình. Mỗi cuộn chỉ sáng ở vành trên rồi tan vào khối bên
    // dưới, nên các cuộn liền thành mảng chứ không thành từng viên bi.
    function cloudTex(seed) {
        const r = seeded(seed);
        return canvasTex(640, 360, (x, w, h) => {
            const puff = (px, py, k, hi, soft) => {
                const g = x.createLinearGradient(px - k * 0.3, py - k, px + k * 0.25, py + k * 0.9), v = q => Math.round(255 * q);
                g.addColorStop(0, `rgba(${v(hi)},0,0,1)`); g.addColorStop(0.2, `rgba(${v(hi * 0.86)},0,0,1)`); g.addColorStop(0.5, `rgba(${v(hi * 0.5 + 0.06)},0,0,${soft ? 0.75 : 1})`); g.addColorStop(1, `rgba(${v(0.2)},0,0,${soft ? 0 : 1})`);
                x.fillStyle = g; x.beginPath(); x.arc(px, py, k, 0, 7); x.fill();
            };
            const top = u => h * 0.66 - Math.pow(Math.sin(Math.PI * u), 0.8) * h * 0.33 * (0.62 + 0.38 * Math.sin(u * 9 + seed)), ds = [];
            for (let i = 0; i < 26; i++) { const u = (i + 0.5) / 26, k = 17 + Math.sin(Math.PI * u) * 30 * (0.5 + r() * 0.7); ds.push([w * (0.1 + 0.8 * u), top(u) + k * 0.7 + r() * 8, k, 1, 0]); }        // đường viền trên
            for (let i = 0; i < 46; i++) { const u = 0.08 + r() * 0.84, d = r(), k = 16 + r() * 26; ds.push([w * (0.1 + 0.8 * u), top(u) + k + d * h * 0.3, k, 0.95 - d * 0.42, 1]); }                          // khối bên trong
            x.fillStyle = 'rgb(66,0,0)'; x.beginPath(); x.moveTo(w * 0.08, h); for (let i = 0; i <= 40; i++) { const u = i / 40; x.lineTo(w * (0.1 + 0.8 * u), top(u) + 34); } x.lineTo(w * 0.92, h); x.fill();
            ds.sort((a, b) => a[1] - b[1]).forEach(q => puff(...q));
            x.globalCompositeOperation = 'destination-out';
            const f = x.createLinearGradient(0, h * 0.6, 0, h * 0.97); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = f; x.fillRect(0, 0, w, h);
            for (const s of [0, 1]) { const e = x.createLinearGradient(s ? w : 0, 0, s ? w * 0.84 : w * 0.16, 0); e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = e; x.fillRect(0, h * 0.5, w, h * 0.5); }
        });
    }
    // Hoa văn cánh cổng: con diều ở giữa, gió cuộn đối xứng hai bên. Chỉ có nét, dùng cho cả lớp chạm vàng lẫn lớp phát sáng.
    function doorLines(x, w, color) {
        const c = w / 2; x.strokeStyle = color; x.fillStyle = color; x.lineCap = 'round'; x.lineJoin = 'round';
        const ring = (k, lw) => { x.lineWidth = lw; x.beginPath(); x.arc(c, c, k * c, 0, 7); x.stroke(); };
        ring(0.95, 9); ring(0.87, 3); ring(0.3, 3);
        for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; x.beginPath(); x.arc(c + Math.cos(a) * 0.91 * c, c + Math.sin(a) * 0.91 * c, i % 6 ? 3 : 7, 0, 7); x.fill(); }
        for (const sx of [-1, 1]) for (const [ox, oy, k, sp, lw] of [[0.5, -0.34, 0.24, 1, 7], [0.57, 0.3, 0.2, -1, 6], [0.25, 0.62, 0.14, 1, 5], [0.24, -0.66, 0.13, -1, 5]]) {
            x.lineWidth = lw; x.beginPath();
            for (let t = 0; t <= 1.001; t += 0.02) { const a = sp * t * Math.PI * 3.1 + (sp > 0 ? 2.6 : -2.4), q = k * c * (1 - t * 0.9), px = c + sx * (ox * c + Math.cos(a) * q), py = c + oy * c + Math.sin(a) * q; t ? x.lineTo(px, py) : x.moveTo(px, py); }
            x.stroke();
        }
        x.lineWidth = 7; x.beginPath(); x.moveTo(c, c - 0.25 * c); x.lineTo(c + 0.15 * c, c - 0.04 * c); x.lineTo(c, c + 0.2 * c); x.lineTo(c - 0.15 * c, c - 0.04 * c); x.closePath(); x.stroke();
        x.lineWidth = 3; x.beginPath(); x.moveTo(c - 0.15 * c, c - 0.04 * c); x.lineTo(c + 0.15 * c, c - 0.04 * c); x.stroke();
        for (const sx of [-1, 1]) { x.lineWidth = 4; x.beginPath(); x.moveTo(c + sx * 0.03 * c, c + 0.33 * c); x.bezierCurveTo(c + sx * 0.14 * c, c + 0.45 * c, c - sx * 0.02 * c, c + 0.6 * c, c + sx * 0.07 * c, c + 0.84 * c); x.stroke(); x.beginPath(); x.moveTo(c + sx * 0.03 * c, c - 0.33 * c); x.lineTo(c + sx * 0.03 * c, c - 0.84 * c); x.stroke(); }
    }

    // ---------------------------------------------------------------- dựng cảnh
    function build(P) {
        const sc = S.scene, rnd = seeded(20270102), col = c => new THREE.Color(c);
        sc.fog = new THREE.Fog(col(P.fog), 17, 66);
        const lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: col(c) }, o));
        const stone = lam(P.stone), stoneDark = lam(col(P.stone).multiplyScalar(0.62)), path = lam(P.path), rock = lam(col(P.stone).multiplyScalar(0.78), { flatShading: true }), gold = lam('#d9ac58', { emissive: col('#6b4a16') });
        const grass = lam(col('#8fbf7a').lerp(col(P.fog), 0.35));
        const add = (g, m, x, y, z, cha) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); (cha || sc).add(o); return o; };
        const shade = (o, cast, recv) => { o.castShadow = !!cast; o.receiveShadow = !!recv; return o; };

        sc.add(new THREE.HemisphereLight(col(P.hemi[0]), col(P.hemi[1]), P.hemi[2]));
        const sun = new THREE.DirectionalLight(col(P.sun), P.amb); sun.position.set(-9, 13, -9); sun.target.position.set(0, 0, 5); sc.add(sun, sun.target);   // ngược sáng: bóng cổng đổ dài về phía người xem
        sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const k = sun.shadow.camera; k.left = k.bottom = -14; k.right = k.top = 14; k.near = 1; k.far = 46; sun.shadow.bias = -0.002;
        const fill = new THREE.DirectionalLight(col(P.hemi[0]), 0.28); fill.position.set(3, 4, 14); sc.add(fill);

        // ---- trời: cầu lớn đổ màu ba nấc, có mặt trời / mặt trăng và quầng
        const d = new THREE.Vector3(P.disc[0], P.disc[1], -30).normalize();
        S.sky = add(new THREE.SphereGeometry(140, 32, 20), new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false, fog: false,
            uniforms: { a: { value: col(P.sky[0]) }, b: { value: col(P.sky[1]) }, c: { value: col(P.sky[2]) }, d: { value: d }, e: { value: col(P.disc[3]) }, r: { value: P.disc[2] }, trang: { value: P.light ? 0 : 1 } },
            vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `varying vec3 v; uniform vec3 a, b, c, d, e; uniform float r, trang;
                void main(){ vec3 n = normalize(v); float h = n.y; vec3 m = mix(c, b, smoothstep(-0.02, 0.26, h)); m = mix(m, a, smoothstep(0.2, 0.78, h));
                    float g = acos(clamp(dot(n, d), -1.0, 1.0)) * 57.3, dia = 1.0 - smoothstep(r * 1.5, r * 1.5 + 0.12, g);
                    m += e * (0.42 * exp(-g * 0.16) + 0.22 * exp(-g * 0.045)) * (trang > 0.5 ? 0.55 : 1.0);
                    vec3 t = normalize(cross(d, vec3(0.0, 1.0, 0.0))), u = cross(t, d); vec2 q = vec2(dot(n, t), dot(n, u)) * 57.3 / (r * 1.5);
                    float ho = trang * 0.16 * (smoothstep(0.42, 0.3, length(q - vec2(0.2, 0.25))) + smoothstep(0.3, 0.2, length(q + vec2(0.35, 0.1))) + smoothstep(0.22, 0.14, length(q - vec2(-0.1, -0.5))));
                    m = mix(m, e * (1.0 - ho), dia); gl_FragColor = vec4(m, 1.0); }`
        }), 0, 0, 0); S.sky.renderOrder = -10;
        if (P.stars) { const n = 420, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const t = rnd() * 6.283, h = 0.12 + rnd() * 0.85, q = Math.sqrt(1 - h * h); a.set([Math.cos(t) * q * 130, h * 130, Math.sin(t) * q * 130], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const s = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.1, sizeAttenuation: false, transparent: true, opacity: 0.85 * P.stars, fog: false, depthWrite: false })); s.renderOrder = -9; sc.add(s); }

        // ---- mây
        const tex = [1, 5, 9, 14].map(s => cloudTex(s * 977)), cu = { s: { value: col(P.cloud[0]) }, t: { value: col(P.cloud[1]) }, f: { value: col(P.fog) } };
        const cloud = (w, x, y, z, a) => {
            const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: tex[Math.floor(rnd() * 4)] }, s: cu.s, t: cu.t, f: cu.f, a: { value: a }, k: { value: clamp01((-z - 8) / 70) * 0.72 } },
                vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
                fragmentShader: 'varying vec2 v; uniform sampler2D map; uniform vec3 s, t, f; uniform float a, k; void main(){ vec4 c = texture2D(map, v); if (c.a < 0.01) discard; vec3 m = mix(t, s, smoothstep(0.2, 0.92, c.r)); gl_FragColor = vec4(mix(m, f, k), c.a * a); }' });
            const o = add(S.plane, m, x, y, z); o.scale.set(w * (rnd() < 0.5 ? -1 : 1), w * 0.56, 1); o.renderOrder = 100 + z; o.userData = { v: 0.05 + rnd() * 0.12, x0: x, w }; S.clouds.push(o); return o;
        };
        S.plane = new THREE.PlaneGeometry(1, 1);
        for (let i = 0; i < CFG.clouds; i++) { const t = i / (CFG.clouds - 1), z = 11 - t * 74, side = i % 2 ? 1 : -1, w = 9 + t * 17 + rnd() * 5, x = side * (5.4 + t * 9 + rnd() * (6 + t * 34)); cloud(w, x, -2.9 - t * 1.6 - rnd() * 1.5, z, 0.96); }
        for (const [x, y, z, w] of [[-4, -4.7, 7, 11], [4.5, -5.1, 3, 13], [0, -4.9, -6, 17], [-9, -4.2, -11, 18], [8, -4.4, -14, 20], [0, -4.6, -24, 34], [-21, -3.5, -30, 32], [22, -3.2, -34, 36]]) cloud(w, x, y, z, 1);
        for (const [x, y, z, w] of [[-20, 15, -46, 19], [17, 18, -50, 23], [27, 11, -44, 17], [-33, 10, -52, 22], [4, 24, -58, 18]]) cloud(w, x, y, z, 0.92);

        // ---- đường đá: từng phiến lơ lửng, chỉ vàng hai mép
        const slabShape = new THREE.Shape(); { const a = 1.32, b = 0.74, c = 0.13; slabShape.moveTo(-a + c, -b); slabShape.lineTo(a - c, -b); slabShape.lineTo(a, -b + c); slabShape.lineTo(a, b - c); slabShape.lineTo(a - c, b); slabShape.lineTo(-a + c, b); slabShape.lineTo(-a, b - c); slabShape.lineTo(-a, -b + c); slabShape.closePath(); }
        const slabG = new THREE.ExtrudeGeometry(slabShape, { depth: 0.26, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }); slabG.rotateX(-Math.PI / 2); slabG.translate(0, -0.31, 0);
        const inlay = canvasTex(256, 144, (x, w, h) => {
            x.strokeStyle = 'rgba(120,96,70,.5)'; x.lineWidth = 3; x.strokeRect(30, 12, w - 60, h - 24); x.lineWidth = 2; x.strokeStyle = 'rgba(70,80,100,.32)'; x.beginPath(); x.moveTo(30, h / 2); x.lineTo(w - 30, h / 2); x.moveTo(w * 0.36, 12); x.lineTo(w * 0.36, h / 2); x.moveTo(w * 0.64, h / 2); x.lineTo(w * 0.64, h - 12); x.stroke();
            x.strokeStyle = 'rgba(196,142,60,.95)'; x.lineWidth = 6; x.beginPath(); x.moveTo(15, 8); x.lineTo(15, h - 8); x.moveTo(w - 15, 8); x.lineTo(w - 15, h - 8); x.stroke();
        }), inlayM = new THREE.MeshLambertMaterial({ map: inlay, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
        const coneG = new THREE.ConeGeometry(1, 1, 7, 2); { const p = coneG.attributes.position, r = seeded(31); for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.49 && p.getY(i) > -0.49) { const q = 0.82 + r() * 0.4; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } coneG.rotateX(Math.PI); coneG.computeVertexNormals(); }
        const under = (cha, x, y, z, rx, h, rz) => { const o = add(coneG, rock, x, y - h / 2, z, cha); o.scale.set(rx, h, rz || rx); o.rotation.y = rnd() * 6; return o; };
        for (let i = 0; i < 12; i++) {
            const g = new THREE.Group(), z = 4.75 + i * 1.62; g.position.set((rnd() - 0.5) * 0.06, 0, z); g.rotation.y = (rnd() - 0.5) * 0.025; sc.add(g);
            shade(add(slabG, path, 0, 0, 0, g), true, true); const t = shade(add(S.plane, inlayM, 0, 0.004, 0, g), false, true); t.rotation.x = -Math.PI / 2; t.scale.set(2.62, 1.46, 1);
            if (i % 2 === 0) under(g, (rnd() - 0.5) * 0.9, -0.3, 0, 0.9 + rnd() * 0.3, 1 + rnd() * 1.1, 0.6);
            g.userData = { p: rnd() * 6, y: (rnd() - 0.5) * 0.05 }; S.slabs.push(g);
        }
        for (let i = 0; i < 16; i++) { const o = add(coneG, rock, (rnd() < 0.5 ? -1 : 1) * (1.9 + rnd() * 2.4), -0.7 - rnd() * 1.4, 2 + rnd() * 17), q = 0.12 + rnd() * 0.28; o.scale.set(q, q * 1.5, q); S.bobs.push([o, o.position.y, rnd() * 6, 0.1]); }

        // ---- sân cổng
        const san = new THREE.Group(); sc.add(san);
        shade(add(new THREE.CylinderGeometry(4.3, 4.05, 0.42, 8), path, 0, -0.21, 0.35, san), true, true).rotation.y = Math.PI / 8;
        shade(add(new THREE.CylinderGeometry(4.55, 4.5, 0.2, 8), stoneDark, 0, -0.32, 0.35, san), false, true).rotation.y = Math.PI / 8;
        under(san, 0, -0.4, 0.2, 4.1, 5.5); under(san, -2.2, -0.4, 1, 1.9, 3.2); under(san, 2.3, -0.4, 0.6, 1.8, 3.9);
        const vong = canvasTex(512, 512, (x, w) => { const c = w / 2; x.strokeStyle = 'rgba(196,142,60,.85)'; x.lineWidth = 7; x.beginPath(); x.arc(c, c, 232, 0, 7); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(c, c, 212, 0, 7); x.stroke(); x.strokeStyle = 'rgba(90,90,110,.35)'; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; x.beginPath(); x.moveTo(c + Math.cos(a) * 110, c + Math.sin(a) * 110); x.lineTo(c + Math.cos(a) * 208, c + Math.sin(a) * 208); x.stroke(); } });
        const vt = shade(add(S.plane, new THREE.MeshLambertMaterial({ map: vong, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0.006, 0.35, san), false, true); vt.rotation.x = -Math.PI / 2; vt.scale.set(7.4, 7.4, 1);

        // ---- Cổng Gió: vòng đá tròn, hai dải gió cong ôm ngoài, chong chóng trên đỉnh
        const gate = S.gate = new THREE.Group(); gate.position.set(0, 3.3, 0); sc.add(gate);
        const annulus = (R, r, depth, bevel) => { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, r, 0, Math.PI * 2, true); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 56 }); g.translate(0, 0, -depth / 2); return g; };
        shade(add(annulus(2.9, 2.5, 0.62, 0.07), stone, 0, 0, 0, gate), true); shade(add(annulus(2.53, 2.39, 0.84, 0.02), gold, 0, 0, 0, gate), true); add(annulus(2.74, 2.68, 0.82, 0), gold, 0, 0, 0, gate);
        for (let i = 0; i < 16; i++) { const a = (i + 0.5) * Math.PI / 8, o = add(new THREE.BoxGeometry(0.34, 0.3, 0.78), stoneDark, Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0, gate); o.rotation.z = a - Math.PI / 2; shade(o, true); if (i % 2) { const g = add(new THREE.OctahedronGeometry(0.1), gold, Math.cos(a) * 2.95, Math.sin(a) * 2.95, 0.45, gate); g.scale.y = 1.5; g.rotation.z = o.rotation.z; } }
        // Dải gió: hình lưỡi liềm thuôn hai đầu, vuốt ngược lên trên như đuôi diều
        const wing = new THREE.Shape(); { const N = 30, o = [], q = []; for (let i = 0; i <= N; i++) { const t = i / N, a = -1.15 + t * 2.35, R = 3.32 + t * t * 0.85, b = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.25 + 0.015; o.push([Math.cos(a) * (R + b), Math.sin(a) * (R + b)]); q.unshift([Math.cos(a) * (R - b * 0.5), Math.sin(a) * (R - b * 0.5)]); } o.concat(q).forEach((p, i) => i ? wing.lineTo(p[0], p[1]) : wing.moveTo(p[0], p[1])); wing.closePath(); }
        const wingG = new THREE.ExtrudeGeometry(wing, { depth: 0.24, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }); wingG.translate(0, 0, -0.12);
        for (const s of [1, -1]) { const o = shade(add(wingG, stone, 0, 0, 0, gate), true); if (s < 0) { o.rotation.y = Math.PI; } S.wings.push(o); }
        // Chong chóng
        const pin = S.pin = new THREE.Group(); pin.position.set(0, 3.72, 0.1); gate.add(pin);
        const blade = new THREE.Shape(); blade.moveTo(0, 0); blade.lineTo(0.2, 0.3); blade.lineTo(0.13, 0.92); blade.lineTo(-0.07, 0.62); blade.closePath(); const bladeG = new THREE.ExtrudeGeometry(blade, { depth: 0.05, bevelEnabled: false });
        for (let i = 0; i < 8; i++) { const o = shade(add(bladeG, i % 2 ? gold : path, 0, 0, 0, pin), true); o.rotation.z = i * Math.PI / 4; } add(new THREE.SphereGeometry(0.13, 12, 8), gold, 0, 0, 0.06, pin);
        add(new THREE.CylinderGeometry(0.09, 0.15, 0.8, 8), stoneDark, 0, 3.2, 0, gate);
        // Bệ
        const box = (w, h, dd, y, m) => shade(add(new THREE.BoxGeometry(w, h, dd), m, 0, y, 0, san), true, true); box(4.6, 0.3, 1.9, 0.15, stone); box(3.7, 0.34, 1.45, 0.45, stoneDark);
        for (const s of [-1, 1]) { shade(add(new THREE.BoxGeometry(0.72, 1.5, 1.2), stone, s * 2.15, 0.85, 0, san), true, true); const c = shade(add(new THREE.ConeGeometry(0.5, 0.6, 4), stoneDark, s * 2.15, 1.88, 0, san), true); c.rotation.y = Math.PI / 4; }

        // ---- hai cánh: nửa hình tròn, bản lề ở hai bên
        const linesT = canvasTex(1024, 1024, (x, w) => doorLines(x, w, '#e0b25c')), glowT = canvasTex(1024, 1024, (x, w) => { x.shadowColor = '#bffff0'; x.shadowBlur = 26; doorLines(x, w, '#f2fffb'); doorLines(x, w, '#f2fffb'); });
        const doorM = lam(col(P.stone).multiplyScalar(0.74)), lineM = new THREE.MeshLambertMaterial({ map: linesT, transparent: true, emissive: col('#5b3f12'), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
        S.glowM = new THREE.MeshBasicMaterial({ map: glowT, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4 });
        for (const s of [-1, 1]) {
            const a0 = s < 0 ? Math.PI / 2 : -Math.PI / 2, half = new THREE.Shape(); half.absarc(0, 0, 2.4, a0, a0 + Math.PI, false); half.closePath();
            const g = new THREE.ExtrudeGeometry(half, { depth: 0.2, bevelEnabled: false, curveSegments: 40 }); g.translate(-s * 2.4, 0, -0.1);
            const leaf = new THREE.Group(); leaf.position.x = s * 2.4; gate.add(leaf); shade(add(g, doorM, 0, 0, 0, leaf), true);
            const c = new THREE.CircleGeometry(2.38, 48, a0, Math.PI); c.translate(-s * 2.4, 0, 0.104); add(c, lineM, 0, 0, 0, leaf); add(c, S.glowM, 0, 0, 0.004, leaf); S.leaves.push([leaf, s]);
        }
        // Ánh sáng phía sau cổng
        const flare = canvasTex(256, 256, (x, w) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,252,236,.85)'); g.addColorStop(0.6, 'rgba(255,240,200,.25)'); g.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
        S.back = add(new THREE.CircleGeometry(2.42, 40), new THREE.MeshBasicMaterial({ color: 0xfffdf2, fog: false, transparent: true, opacity: 0 }), 0, 0, -0.34, gate);
        S.flare = add(S.plane, new THREE.MeshBasicMaterial({ map: flare, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, depthTest: false }), 0, 3.3, 0.6); S.flare.renderOrder = 900;

        // ---- Cột Gió: các khúc đá tách rời, xoay chậm ngược chiều nhau
        const drum = [[0.01, 0], [0.9, 0], [0.97, 0.03], [0.97, 0.1], [0.9, 0.12], [0.9, 0.88], [0.97, 0.9], [0.97, 0.97], [0.9, 1], [0.01, 1]].map(p => new THREE.Vector2(p[0], p[1]));
        const drumG = new THREE.LatheGeometry(drum, 14), bandG = new THREE.TorusGeometry(0.905, 0.028, 6, 24); bandG.rotateX(Math.PI / 2);
        const flute = canvasTex(512, 256, (x, w, h) => {      // rãnh dọc, mạch đá, vài vết sứt
            x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const r = seeded(77);
            for (let i = 0; i < 14; i++) { const a = i * w / 14, g = x.createLinearGradient(a, 0, a + w / 14, 0); g.addColorStop(0, 'rgba(40,50,80,.42)'); g.addColorStop(0.3, 'rgba(40,50,80,0)'); g.addColorStop(0.72, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(40,50,80,.34)'); x.fillStyle = g; x.fillRect(a, h * 0.14, w / 14, h * 0.72); }
            x.fillStyle = 'rgba(40,50,80,.35)'; x.fillRect(0, h * 0.12, w, 3); x.fillRect(0, h * 0.875, w, 3); x.strokeStyle = 'rgba(40,50,80,.3)'; x.lineWidth = 1.6;
            for (let i = 0; i < 12; i++) { let a = r() * w, b = r() * h; x.beginPath(); x.moveTo(a, b); for (let j = 0; j < 4; j++) { a += (r() - 0.5) * 34; b += r() * 24; x.lineTo(a, b); } x.stroke(); }
        }), pillar = lam(P.stone, { map: flute });
        const column = (x, z, r, parts, y0) => { let y = y0; const far = z < -12; parts.forEach((h, i) => { const g = new THREE.Group(); g.position.set(x + (rnd() - 0.5) * 0.12 * r, y, z); g.rotation.z = (rnd() - 0.5) * 0.06; sc.add(g); const q = r * (1 - i * 0.07) * (i % 2 ? 0.93 : 1), o = shade(add(drumG, pillar, 0, 0, 0, g), !far && z < 9, false); o.scale.set(q, h, q); if (!far && i % 2 === 0) for (const f of [0.3, 0.7]) { const b = add(bandG, gold, 0, h * f, 0, g); b.scale.set(q, q, q); } S.bobs.push([g, y, rnd() * 6, 0.07, i % 2 ? 0.07 : -0.05]); y += h + 0.22 + r * 0.12; }); return y; };
        for (const s of [-1, 1]) {
            column(s * 5.6, 5.5, 0.92, [3.2, 2.1, 2.9, 2.2, 3], -6);
            column(s * 8.8 + 0.4, -3, 1.05, s < 0 ? [5, 2.4, 3.2, 2] : [5, 3, 2.2, 3.4, 2], -7);
            column(s * 7.2, -14, 1, s < 0 ? [6, 3, 3.5] : [6, 2, 3, 2.5], -8); column(s * 14, -20, 1.5, [7, 4, 3.5, 3], -9); column(s * 23, -28, 1.9, [9, 5, 4], -9); column(s * 11.5, -36, 1.5, [8, 4.5, 3], -9);
        }
        // Cờ vải treo ở hai cột gần nhất
        const flagT = (c1) => canvasTex(128, 384, (x, w, h) => { x.fillStyle = c1; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h * 0.86); x.lineTo(w / 2, h); x.lineTo(0, h * 0.86); x.closePath(); x.fill(); x.strokeStyle = '#e9c67c'; x.lineWidth = 7; x.beginPath(); x.moveTo(10, 0); x.lineTo(10, h * 0.845); x.lineTo(w / 2, h * 0.965); x.lineTo(w - 10, h * 0.845); x.lineTo(w - 10, 0); x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, 90); x.lineTo(w * 0.78, 150); x.lineTo(w / 2, 232); x.lineTo(w * 0.22, 150); x.closePath(); x.stroke(); });
        const flagG = new THREE.PlaneGeometry(1, 3, 3, 12); flagG.translate(0, -1.5, 0);
        for (const [x, y, z, c, q] of [[-4.5, 6.6, 6, '#2c7f86', 1], [4.5, 7.4, 6, '#a34b3e', 1], [-7.6, 6.8, -2.4, '#7a5aa8', 1.1], [8, 7.4, -2.4, '#2f6ba8', 1.1]]) { const o = add(flagG.clone(), new THREE.MeshLambertMaterial({ map: flagT(c), side: THREE.DoubleSide, transparent: true, alphaTest: 0.4, emissive: col(c).multiplyScalar(0.25) }), x, y, z); o.scale.setScalar(q); S.cloth.push([o, rnd() * 6, 0.16]); const b = add(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 6), gold, x - Math.sign(x) * -0.1, y + 0.02, z); b.rotation.z = Math.PI / 2; }

        // ---- đảo xa có chong chóng
        for (const [x, y, z, q] of [[-15, 1.5, -26, 2.6], [17, 3.4, -32, 3.2], [-27, 5.5, -46, 4.4], [5.5, 6.5, -52, 3], [33, 1, -50, 5]]) {
            const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(q / 2); sc.add(g); under(g, 0, 0, 0, 2, 3); under(g, 0.9, 0, 0.3, 1, 2); const t = add(new THREE.CylinderGeometry(2.05, 1.95, 0.28, 9), grass, 0, 0.1, 0, g); t.rotation.y = rnd() * 3;
            add(new THREE.CylinderGeometry(0.14, 0.24, 2.3, 7), stone, 0.3, 1.3, 0, g); const p = new THREE.Group(); p.position.set(0.3, 2.45, 0.25); g.add(p); for (let i = 0; i < 6; i++) { const o = add(bladeG, i % 2 ? gold : path, 0, 0, 0, p); o.rotation.z = i * Math.PI / 3; o.scale.setScalar(1.5); } S.spins.push([p, 0.5 + rnd() * 0.5]); S.bobs.push([g, y, rnd() * 6, 0.25]);
            for (let i = 0; i < 3; i++) add(new THREE.IcosahedronGeometry(0.42 + rnd() * 0.3, 0), grass, -0.9 + rnd() * 1.1, 0.5, -0.5 + rnd(), g);
        }
        // ---- diều
        const kiteG = new THREE.BufferGeometry(); kiteG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0.75, 0, -0.52, 0.12, 0.1, 0, 0.12, 0, 0, 0.75, 0, 0, 0.12, 0, 0.52, 0.12, 0.1, 0, -0.85, 0, 0, 0.12, 0, -0.52, 0.12, 0.1, 0, -0.85, 0, 0.52, 0.12, 0.1, 0, 0.12, 0]), 3)); kiteG.computeVertexNormals();
        for (const [x, y, z, c] of KITES) {
            const g = new THREE.Group(); g.position.set(x, y, z); sc.add(g); add(kiteG, new THREE.MeshLambertMaterial({ color: col(c), emissive: col(c).multiplyScalar(0.42), side: THREE.DoubleSide, flatShading: true }), 0, 0, 0, g);
            const tg = new THREE.PlaneGeometry(0.13, 2.6, 1, 14); tg.translate(0, -1.3, 0); const t = add(tg, new THREE.MeshLambertMaterial({ color: col(c), emissive: col(c).multiplyScalar(0.5), side: THREE.DoubleSide }), 0, -0.8, 0, g); S.cloth.push([t, rnd() * 6, 0.34]);
            const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-x * 0.25, -y * 0.55, 0.4), new THREE.Vector3(-x * 0.62, -y + 0.1, 0.8)]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 })); g.add(line); S.kites.push([g, x, y, z, rnd() * 6]);
        }
        // ---- bụi sáng và vệt gió
        { const n = CFG.motes, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([(rnd() - 0.5) * 16, rnd() * 8 - 0.5, rnd() * 20 - 2], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const dot = canvasTex(32, 32, x => { const q = x.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.4, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 32, 32); }); S.motes = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, color: col(P.light ? '#fffbe8' : '#cdefff'), size: 0.085, transparent: true, opacity: 0.85, depthWrite: false })); sc.add(S.motes); }
        for (let i = 0; i < CFG.streaks; i++) {
            const N = 40, v = [], uv = [], idx = [], s = i % 2 ? 1 : -1, h0 = 1.2 + rnd() * 4.4, r0 = 2.6 + rnd() * 2.4; for (let j = 0; j <= N; j++) { const t = j / N, z = 19 - t * 20, x = s * (r0 * (1 - t * 0.35) + Math.sin(t * 5 + i) * 0.7), y = h0 + Math.sin(t * 6.5 + i * 2) * 0.8; v.push(x, y - 0.018, z, x, y + 0.018, z); uv.push(t, 0, t, 1); if (j < N) { const k = j * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
            const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { p: { value: 0 }, a: { value: 0.4 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; uniform float p, a; void main(){ float d = (p - v.x) / 0.3; float k = d > 0.0 && d < 1.0 ? (1.0 - d) * smoothstep(0.0, 0.08, d) : 0.0; gl_FragColor = vec4(vec3(1.0), k * a); }' });
            const o = add(g, m, 0, 0, 0); o.frustumCulled = false; o.renderOrder = 500; S.winds.push([m, rnd() * 1.6, 0.28 + rnd() * 0.16]);
        }
    }

    // ---------------------------------------------------------------- mỗi khung hình
    function resize() {
        if (!S) return; const w = S.host.clientWidth || innerWidth, h = S.host.clientHeight || innerHeight, a = w / h;
        S.rd.setSize(w, h, false); S.cam.aspect = a;
        S.cam.fov = a >= 1 ? CFG.fov : Math.min(74, 2 * Math.atan(Math.tan(CFG.fov * Math.PI / 360) * 1.06 / a) * 180 / Math.PI);   // màn dọc: mở góc nhìn để cổng vẫn lọt khung
        S.cam.updateProjectionMatrix();
    }
    function frame(ms) {
        if (!S) return; S.raf = requestAnimationFrame(frame);
        const dt = Math.min(0.1, (ms - (S.last || ms)) / 1000); S.last = ms; S.t += dt; step(dt); S.rd.render(S.scene, S.cam);
        if (S.done) { const f = S.done; S.done = null; f(); }
    }
    function step(dt) {
        const t = S.t, C = CFG.cam; let gust = 0, open = 0, white = 0;
        if (S.flying) {
            S.fly += dt * (S.fast ? CFG.flyFast : 1); const u = clamp01(S.fly / CFG.fly); gust = Math.sin(Math.PI * clamp01(u * 1.15)); open = ease((u - CFG.doorAt[0]) / (CFG.doorAt[1] - CFG.doorAt[0])); white = ease((u - 0.74) / 0.22);
            const go = u < 0.5 ? 2.6 * u * u * u : 1 - Math.pow(1 - u, 1.9) * 2.52, q = clamp01(go);    // lấy đà chậm rồi lướt
            S.cam.position.set(S.from.x * (1 - q) + Math.sin(u * 9) * 0.1 * (1 - u), S.from.y + (3.1 - S.from.y) * q + Math.sin(u * 7) * 0.12 * (1 - u), S.from.z + (0.9 - S.from.z) * q);
            S.cam.lookAt(0, C.look[1] + 0.25 * q, C.look[2] - 6 * q); S.cam.rotation.z = Math.sin(u * 6.3) * 0.03;
            if (u >= 0.97 && S.onWhite) { S.done = S.onWhite; S.onWhite = null; }
        } else {
            const q = 1 - Math.pow(1 - clamp01(t / S.settle), 3), m = S.pointer, sw = CFG.sway * q; S.px += (m.x - S.px) * Math.min(1, dt * 2.5); S.py += (m.y - S.py) * Math.min(1, dt * 2.5);
            S.cam.position.set(C.from[0] + (C.rest[0] - C.from[0]) * q + Math.sin(t * 0.31) * sw + S.px * 0.5, C.from[1] + (C.rest[1] - C.from[1]) * q + Math.sin(t * 0.43) * sw * 0.5 - S.py * 0.22, C.from[2] + (C.rest[2] - C.from[2]) * q);
            S.cam.lookAt(0, C.look[1] + (1 - q) * 3.5, 0);
        }
        S.openness = open; const wind = 1 + gust * 5;
        S.spin += dt * (0.55 + gust * 9); S.pin.rotation.z = -S.spin; S.wings.forEach((w, i) => { w.rotation.z = Math.sin(t * 0.6) * 0.012 + (i ? -1 : 1) * open * -0.32; });
        S.spins.forEach(([p, v]) => { p.rotation.z -= dt * v * wind; });
        S.slabs.forEach(g => { g.position.y = g.userData.y + Math.sin(t * 0.9 + g.userData.p) * 0.022; });
        S.bobs.forEach(([o, y, p, a, r]) => { o.position.y = y + Math.sin(t * 0.55 + p) * a; if (r) o.rotation.y += r * dt * wind; });
        S.clouds.forEach(o => { o.position.x = o.userData.x0 + Math.sin(t * o.userData.v * 0.22 + o.userData.w) * 2.2; });
        S.kites.forEach(([g, x, y, z, p]) => { g.position.set(x + Math.sin(t * 0.5 + p) * 0.45, y + Math.sin(t * 0.8 + p) * 0.3 + gust * 0.9, z); g.rotation.set(-0.35, Math.sin(t * 0.6 + p) * 0.35, Math.sin(t * 0.9 + p) * 0.16 * wind * 0.6); });
        S.cloth.forEach(([o, p, a]) => { const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const k = -q.getY(i) / 3; q.setZ(i, Math.sin(k * 5.2 - t * (2.1 + gust * 5) + p) * a * k * (1 + gust * 1.6)); } q.needsUpdate = true; });
        { const q = S.motes.geometry.attributes.position; for (let i = 0; i < q.count; i++) { let x = q.getX(i) + dt * (0.22 + (i % 5) * 0.05) * wind, z = q.getZ(i) - dt * gust * 5; if (x > 8) x = -8; if (z < -2) z = 18; q.setX(i, x); q.setZ(i, z); q.setY(i, q.getY(i) + Math.sin(t + i) * dt * 0.1); } q.needsUpdate = true; }
        S.winds.forEach(w => { w[1] += dt * w[2] * (1 + gust * 4); if (w[1] > 1.7) w[1] = -0.1; w[0].uniforms.p.value = w[1]; w[0].uniforms.a.value = 0.38 + gust * 0.5; });
        S.leaves.forEach(([l, s]) => { l.rotation.y = s * open * 1.72; });
        S.glowM.opacity = S.flying ? clamp01(S.fly * 1.6) * (1 - open * 0.3) : 0.1 + Math.sin(t * 1.3) * 0.07;
        S.back.material.opacity = S.flying ? clamp01(open * 3) : 0; S.flare.material.opacity = open * 0.95; S.flare.scale.setScalar(5 + open * 11);
        S.veil.style.opacity = white.toFixed(3);
    }
    function onPointer(e) { if (S && e.pointerType === 'mouse') { S.pointer.x = e.clientX / innerWidth * 2 - 1; S.pointer.y = e.clientY / innerHeight * 2 - 1; } }

    window.OpeningScene = {
        CONFIG: CFG, TIMES, timeOfDay,
        get isOpen() { return !!S; }, get isFlying() { return !!(S && S.flying); }, get openness() { return S ? S.openness : 0; },
        open(host) {
            this.close(); if (!window.THREE) return false;
            const cv = document.createElement('canvas'); cv.id = 'canvas-opening'; let rd;
            try { rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { console.warn('[Mở đầu] không mở được WebGL, dùng nền tĩnh.', e); return false; }
            rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, CFG.pixelRatio)); rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap;
            const veil = document.createElement('div'); veil.id = 'opening-veil'; host.append(cv, veil);
            const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
            S = { host, rd, cv, veil, calm, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(CFG.fov, 1, 0.1, 200), t: 0, settle: calm ? 0.01 : CFG.settle, spin: 0, fly: 0, openness: 0, px: 0, py: 0, pointer: { x: 0, y: 0 }, clouds: [], slabs: [], bobs: [], spins: [], cloth: [], kites: [], winds: [], leaves: [], wings: [] };
            S.time = timeOfDay(new Date().getHours()); build(TIMES[S.time]); resize(); step(0); rd.render(S.scene, S.cam); rd.shadowMap.autoUpdate = false;       // bóng đổ tính một lần là đủ
            window.addEventListener('resize', resize); window.addEventListener('pointermove', onPointer, { passive: true }); S.raf = requestAnimationFrame(frame);
            return true;
        },
        get time() { return S ? S.time : timeOfDay(new Date().getHours()); },
        get isLight() { return TIMES[this.time].light; },
        fly(onWhite) { if (!S) { onWhite(); return; } if (S.flying) return; S.flying = true; S.onWhite = onWhite; S.from = S.cam.position.clone(); if (S.calm) S.fly = CFG.fly * 0.72; },
        hurry() { if (S && S.flying) S.fast = true; },
        close() {
            if (!S) return; const s = S; S = null; cancelAnimationFrame(s.raf); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onPointer);
            s.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); const u = o.material.uniforms; if (u && u.map) u.map.value.dispose(); o.material.dispose(); } });
            s.rd.dispose(); s.rd.forceContextLoss(); s.cv.remove(); s.veil.remove();
        }
    };
})();

// ============================================================
// Bản 1.2 (vòng 7) — HIỆU ỨNG NGUYÊN TỐ VÀ PHẢN ỨNG (chỉ vẽ, không có luật chơi)
// ============================================================
// Ba thứ để vẽ, mỗi thứ gộp vào MỘT lệnh vẽ cho nhẹ điện thoại:
//   hạt    một khối THREE.Points, chuyển động tính trong shader: lúc sinh ra ghi một lần rồi thôi, CPU không đụng tới nữa
//   tia    một khối dải điện quay mặt về máy quay, gãy khúc lại vài chục lần mỗi giây
//   vòng   vài tấm phẳng sát đất, loang ra rồi tắt
// Dữ liệu: ELEMENTS[...].ambient (quái đang dính nguyên tố trông thế nào) và REACTIONS[...].fx (phản ứng nổ ra trông thế nào), ở file 21.
// Thêm phản ứng mới mà không khai fx thì dùng 'plasma' với màu của hai nguyên tố.
(function () {
    'use strict';
    const FX_CONFIG = window.ELEMENT_FX_CONFIG = {
        particles: 1400, bolts: 52, boltSegments: 9, rings: 10, funnels: 3,
        mobileRate: 0.7,                // điện thoại sinh ít hạt hơn
        ambientRange: 32, ambientMax: 10,      // m, số quái: xa hơn hoặc nhiều hơn thì thôi hiệu ứng bám
        rejitter: 0.045,                // s — tia điện đổi hình
        bodyArc: 0.07, linkArc: 0.1,    // s — nhịp thêm tia quanh người quái và giữa hai quái khi bị Điện Cảm
        twitch: 0.055                   // m — biên độ co giật
    };
    const KIND = { glow: 0, flame: 1, drop: 2, spark: 3, puff: 4, wind: 5, bubble: 6, zap: 7 };
    const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
    let scene = null, time = 0, ready = false;

    // ------------------------------------------------------------------ hình hạt: 4 x 2 ô, trắng trên nền trong
    function atlas() {
        const S = 64, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
        const o = (i, f) => { x.save(); x.beginPath(); x.rect((i % 4) * S, (i >> 2) * S, S, S); x.clip(); x.translate((i % 4) * S + S / 2, (i >> 2) * S + S / 2); f(); x.restore(); };
        const toa = (r, ds) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); ds.forEach(([k, a]) => g.addColorStop(k, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.fillStyle = '#fff'; };
        o(0, () => toa(31, [[0, 1], [0.25, 0.75], [0.6, 0.2], [1, 0]]));
        o(1, () => { x.shadowColor = '#fff'; x.shadowBlur = 7; x.beginPath(); x.moveTo(1, -25); x.bezierCurveTo(5, -10, 17, -3, 15, 10); x.bezierCurveTo(13, 21, 6, 24, 0, 24); x.bezierCurveTo(-8, 24, -15, 18, -15, 9); x.bezierCurveTo(-15, 0, -7, -3, -7, -11); x.bezierCurveTo(-3, -8, 0, -14, 1, -25); x.fill(); });
        o(2, () => { x.beginPath(); x.moveTo(0, -24); x.bezierCurveTo(8, -8, 15, -2, 15, 8); x.arc(0, 8, 15, 0, Math.PI); x.bezierCurveTo(-15, -2, -8, -8, 0, -24); x.globalAlpha = 0.85; x.fill(); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 0.45; x.beginPath(); x.arc(2, 9, 8, 0, TAU); x.fill(); });
        o(3, () => { toa(13, [[0, 1], [0.5, 0.5], [1, 0]]); x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 3 : 28; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); });
        o(4, () => { [[-8, 4, 17], [9, 6, 16], [0, -8, 18], [1, 3, 20]].forEach(([a, b, r]) => { x.save(); x.translate(a, b); toa(r, [[0, 0.5], [0.6, 0.28], [1, 0]]); x.restore(); }); });
        o(5, () => { for (const [y, w, l, a] of [[0, 5, 29, 0.95], [-8, 2.5, 20, 0.6], [7, 2, 23, 0.5]]) { x.globalAlpha = a; x.beginPath(); x.moveTo(-l, y + 3); x.quadraticCurveTo(0, y - w, l, y + 1); x.quadraticCurveTo(0, y + w * 0.6, -l, y + 3); x.fill(); } });
        o(6, () => { x.lineWidth = 3.5; x.beginPath(); x.arc(0, 0, 22, 0, TAU); x.stroke(); x.globalAlpha = 0.25; x.fill(); x.globalAlpha = 1; x.beginPath(); x.arc(-8, -9, 4, 0, TAU); x.fill(); });
        o(7, () => { x.lineWidth = 6; x.shadowColor = '#fff'; x.shadowBlur = 8; x.beginPath(); x.moveTo(-9, -24); x.lineTo(6, -7); x.lineTo(-6, 3); x.lineTo(9, 24); x.stroke(); });
        const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
    }

    // ------------------------------------------------------------------ hạt
    const ST = 21; let buf = null, arr = null, head = 0, dirtyA = -1, dirtyB = -1, points = null;
    const VS = `uniform float uT, uH; attribute vec3 aVel; attribute vec2 aTime, aSize; attribute vec4 aCol, aMisc, aOrb; varying vec4 vC; varying vec2 vU; varying float vR;
void main() { float t = uT - aTime.x, k = t / aTime.y; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vC = vec4(0.0); vU = vec2(0.0); vR = 0.0;
    if (t < 0.0 || k >= 1.0) return; float d = aMisc.z, f = d > 0.01 ? (1.0 - exp(-d * t)) / d : t; vec3 p = position + aVel * f; p.y -= 0.5 * aMisc.y * t * t;
    if (aOrb.z != 0.0) { vec2 r = (p.xz - aOrb.xy) * (1.0 + aOrb.w * t); float a = aOrb.z * t, c = cos(a), s = sin(a); p.xz = aOrb.xy + vec2(c * r.x - s * r.y, s * r.x + c * r.y); }
    vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(mix(aSize.x, aSize.y, k) * uH * projectionMatrix[1][1] / max(0.2, -m.z), 0.0, 420.0);
    float a = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.55, 1.0, k)); float add = fract(aCol.a), al = floor(aCol.a) / 100.0; vC = vec4(aCol.rgb * a * al, a * al * (1.0 - add)); vU = vec2(mod(aMisc.x, 4.0), floor(aMisc.x / 4.0)); vR = aMisc.w * (1.0 + t * 0.6); }`;
    const FS = `uniform sampler2D uM; varying vec4 vC; varying vec2 vU; varying float vR;
void main() { vec2 q = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); if (max(abs(q.x), abs(q.y)) > 0.49) discard; vec2 u = (vU + q + 0.5) / vec2(4.0, 2.0); float a = texture2D(uM, vec2(u.x, 1.0 - u.y)).a; if (a < 0.01) discard; gl_FragColor = vC * a; }`;
    const col = new THREE.Color();
    // o: { kind, pos, vel, life, delay, size:[đầu, cuối], color, alpha 0..1, add 0..0.99 (phát sáng), g, drag, rot, orbit:[x, z, tốc độ, nở ra] }
    function emit(o) {
        if (!ready) return; const i = head * ST; head = (head + 1) % FX_CONFIG.particles; col.set(o.color); const v = o.vel || [0, 0, 0], O = o.orbit || [0, 0, 0, 0], p = o.pos;
        arr.set([p.x, p.y, p.z, v[0], v[1], v[2], time + (o.delay || 0), o.life, o.size[0], o.size[1], col.r, col.g, col.b, Math.round((o.alpha === undefined ? 1 : o.alpha) * 100) + Math.min(0.99, o.add || 0), KIND[o.kind] || 0, o.g || 0, o.drag || 0, o.rot || 0, O[0], O[1], O[2]], i);
        orb[i / ST] = O[3]; if (dirtyA < 0) { dirtyA = i; dirtyB = i + ST; } else { dirtyA = Math.min(dirtyA, i); dirtyB = Math.max(dirtyB, i + ST); } het = Math.max(het, time + (o.delay || 0) + o.life);
        // Gửi ngay ở đây chứ không đợi update(): lúc dừng hình game vẽ mà không gọi update(), đợi thì mất hạt.
        buf.updateRange.offset = dirtyA; buf.updateRange.count = dirtyB - dirtyA; buf.needsUpdate = true; orbAttr.needsUpdate = true; points.visible = true;
    }
    let orb = null, orbAttr = null, het = 0;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), many = n => Math.max(1, Math.round(n * (window.isMobile ? FX_CONFIG.mobileRate : 1)));

    // ------------------------------------------------------------------ tia điện
    let bMesh = null, bPos = null, bUv = null, bCol = null; const bolts = [];
    const BVS = 'attribute vec2 aU; attribute vec4 aC; varying vec2 vU; varying vec4 vC; void main() { vU = aU; vC = aC; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; vec4 g = projectionMatrix * vec4(m.xyz * max(0.05, 1.0 - aU.y / length(m.xyz)), 1.0); gl_Position.z = g.z / g.w * gl_Position.w; }';
    const BFS = 'varying vec2 vU; varying vec4 vC; void main() { float d = abs(vU.x), e = smoothstep(1.0, 0.1, d), c = smoothstep(0.34, 0.12, d); float a = e * vC.a; gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), c) * a, a * mix(0.55, 0.9, c)); }';
    // o.near: mét kéo về phía máy quay khi so độ sâu, để tia không lút vào thân quái mà vẫn nằm sau nhân vật.
    // a, b: Vector3 hoặc hàm trả về Vector3 (để tia bám theo quái đang chạy)
    function bolt(a, b, o) { if (!ready) return; o = o || {}; if (bolts.length >= FX_CONFIG.bolts) bolts.shift(); bolts.push({ a, b, color: new THREE.Color(o.color || 0xb47bff), w: o.width || 0.09, life: o.life || 0.16, max: o.life || 0.16, wait: o.delay || 0, jag: o.jag === undefined ? 0.2 : o.jag, near: o.near === undefined ? 0.35 : o.near, next: 0, off: [] }); het = Math.max(het, time + 1); }
    const diem = p => (typeof p === 'function' ? p() : p);
    function updateBolts(dt) {
        const N = FX_CONFIG.boltSegments, cam = window.camera; let n = 0; const d = V(), nhin = V(), side = V(), p = V();
        for (let i = bolts.length - 1; i >= 0; i--) {
            const B = bolts[i]; if (B.wait > 0) { B.wait -= dt; continue; } B.life -= dt; if (B.life <= 0) { bolts.splice(i, 1); continue; }
            const A = diem(B.a), C = diem(B.b); if (!A || !C) { bolts.splice(i, 1); continue; }
            B.next -= dt; if (B.next <= 0) { B.next = FX_CONFIG.rejitter; const L = Math.max(0.3, A.distanceTo(C)); B.off = []; for (let k = 0; k <= N; k++) { const m = k === 0 || k === N ? 0 : L * B.jag; B.off.push(rnd(-m, m), rnd(-m, m), rnd(-m, m)); } }
            d.subVectors(C, A).normalize(); const al = Math.min(1, B.life / B.max * 2) * rnd(0.75, 1); let truoc = -1;
            for (let k = 0; k <= N; k++) {
                const t = k / N; p.lerpVectors(A, C, t); p.x += B.off[k * 3]; p.y += B.off[k * 3 + 1]; p.z += B.off[k * 3 + 2]; nhin.subVectors(cam.position, p).normalize(); side.crossVectors(d, nhin).normalize().multiplyScalar(B.w * (0.35 + Math.sin(Math.PI * t) * 0.65));
                const v = n * (N + 1) * 2 + k * 2; for (const s of [0, 1]) { const q = v + s, g = s ? 1 : -1; bPos.setXYZ(q, p.x + side.x * g, p.y + side.y * g, p.z + side.z * g); bUv.setXY(q, g, B.near); bCol.setXYZW(q, B.color.r, B.color.g, B.color.b, al); } truoc = v;
            }
            n++;
        }
        bMesh.visible = n > 0; bMesh.geometry.setDrawRange(0, n * N * 6); if (n) bPos.needsUpdate = bUv.needsUpdate = bCol.needsUpdate = true;
    }

    // ------------------------------------------------------------------ vòng loang sát đất
    const rings = []; const RFS = `uniform vec3 uA, uB; uniform float uK, uS, uZ; varying vec2 vU; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() { vec2 p = vU * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x), n = h(vec2(floor(a * 9.0), floor(uK * 14.0))) - 0.5, e = mix(0.12, 0.96, 1.0 - pow(1.0 - uK, 3.0)) + n * uZ; float w = mix(0.16, 0.05, uK), v = exp(-pow((r - e) / w, 2.0)) + 0.35 * smoothstep(e, e * 0.35, r) * step(r, e) * (1.0 - uK);
    if (uS != 0.0) v *= 0.55 + 0.45 * sin(a * 3.0 + r * 9.0 * uS - uK * 9.0); float al = v * (1.0 - smoothstep(0.45, 1.0, uK)) * step(r, 1.0); gl_FragColor = vec4(mix(uA, uB, smoothstep(e - 0.16, e + 0.05, r)) * al, al * 0.7); }`;
    function ring(pos, radius, a, b, o) {
        if (!ready) return; o = o || {}; const R = rings.find(r => !r.visible) || rings[0], g = window.groundPointUnder ? window.groundPointUnder(pos) : pos; R.visible = true; R.userData = { t: -(o.delay || 0), life: o.life || 0.5 };
        R.position.set(g.x, g.y + 0.12, g.z); R.scale.setScalar(radius * 2); R.material.uniforms.uA.value.set(a); R.material.uniforms.uB.value.set(b); R.material.uniforms.uS.value = o.swirl || 0; R.material.uniforms.uZ.value = o.jag || 0; het = Math.max(het, time + 2);
    }

    // ------------------------------------------------------------------ phễu lốc: mặt nón hở, vân xoắn chạy quanh
    const funnels = []; const LFS = `uniform vec3 uA, uB; uniform float uK, uT; varying vec2 vU; void main() { float y = vU.y, a = vU.x * 6.2832; float s1 = sin(a * 2.0 + y * 9.0 - uT * 13.0), s2 = sin(a * 3.0 + y * 15.0 - uT * 19.0 + 1.7); float v = smoothstep(0.35, 1.0, s1) * 0.85 + smoothstep(0.62, 1.0, s2) * 0.8 + 0.1;
v *= smoothstep(0.0, 0.1, y) * (1.0 - smoothstep(0.7, 1.0, y)); float al = v * smoothstep(0.0, 0.12, uK) * (1.0 - smoothstep(0.6, 1.0, uK)); vec3 c = mix(uB, uA, smoothstep(0.1, 0.9, 0.5 + 0.5 * s2 * 0.6 + (y - 0.5) * 0.7)); gl_FragColor = vec4(c * al, al * 0.72); }`;
    function funnel(pos, a, b, o) {
        if (!ready) return; const F = funnels.find(f => !f.visible) || funnels[0], g = window.groundPointUnder ? window.groundPointUnder(pos) : pos; F.visible = true; F.userData = { t: 0, life: o.life, r: o.radius, h: o.height };
        F.position.set(pos.x, g.y + 0.05, pos.z); F.material.uniforms.uA.value.set(a); F.material.uniforms.uB.value.set(b); het = Math.max(het, time + 2);
    }

    function init() {
        if (ready || !window.scene) return; scene = window.scene; const N = FX_CONFIG.particles; arr = new Float32Array(N * ST); for (let i = 0; i < N; i++) { arr[i * ST + 6] = -99; arr[i * ST + 7] = 1; }
        const g = new THREE.BufferGeometry(); buf = new THREE.InterleavedBuffer(arr, ST).setUsage(THREE.DynamicDrawUsage); let o = 0; const at = (n, k) => { g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, k, o)); o += k; };
        at('position', 3); at('aVel', 3); at('aTime', 2); at('aSize', 2); at('aCol', 4); at('aMisc', 4); g.setAttribute('aOrb3', new THREE.InterleavedBufferAttribute(buf, 3, o)); orb = new Float32Array(N); orbAttr = new THREE.BufferAttribute(orb, 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aOrbW', orbAttr);
        const pre = { transparent: true, premultipliedAlpha: true, depthWrite: false };
        points = new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({ uniforms: { uT: { value: 0 }, uH: { value: 400 }, uM: { value: atlas() } }, vertexShader: VS.replace('aCol, aMisc, aOrb;', 'aCol, aMisc; attribute vec3 aOrb3; attribute float aOrbW;').replace('void main() {', 'void main() { vec4 aOrb = vec4(aOrb3, aOrbW);'), fragmentShader: FS }, pre)));
        // Đoạn đã đổi chỉ được xóa dấu sau khi thật sự vẽ: có khung sinh hạt mà không vẽ thì khung sau vẫn gửi đủ.
        points.onAfterRender = () => { dirtyA = dirtyB = -1; };
        const M = FX_CONFIG.bolts, S = FX_CONFIG.boltSegments, bg = new THREE.BufferGeometry(), ix = []; bPos = new THREE.BufferAttribute(new Float32Array(M * (S + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage); bUv = new THREE.BufferAttribute(new Float32Array(M * (S + 1) * 4), 2).setUsage(THREE.DynamicDrawUsage); bCol = new THREE.BufferAttribute(new Float32Array(M * (S + 1) * 8), 4).setUsage(THREE.DynamicDrawUsage);
        for (let b = 0; b < M; b++) for (let k = 0; k < S; k++) { const v = (b * (S + 1) + k) * 2; ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } bg.setIndex(ix); bg.setAttribute('position', bPos); bg.setAttribute('aU', bUv); bg.setAttribute('aC', bCol);
        bMesh = new THREE.Mesh(bg, new THREE.ShaderMaterial(Object.assign({ vertexShader: BVS, fragmentShader: BFS, side: THREE.DoubleSide }, pre))); bMesh.visible = false;
        const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
        for (let i = 0; i < FX_CONFIG.rings; i++) { const m = new THREE.Mesh(pg, new THREE.ShaderMaterial(Object.assign({ uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uK: { value: 0 }, uS: { value: 0 }, uZ: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: RFS, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }, pre))); m.visible = false; m.renderOrder = 6; rings.push(m); }
        const cg = new THREE.CylinderGeometry(1, 0.28, 1, 28, 6, true); cg.translate(0, 0.5, 0);
        for (let i = 0; i < FX_CONFIG.funnels; i++) { const m = new THREE.Mesh(cg, new THREE.ShaderMaterial(Object.assign({ uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uK: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: LFS, side: THREE.DoubleSide }, pre))); m.visible = false; m.renderOrder = 28; funnels.push(m); }
        [points, bMesh].forEach(m => { m.frustumCulled = false; m.renderOrder = 30; }); [points, bMesh].concat(rings, funnels).forEach(m => { m.name = 'element_fx'; m.raycast = function () {}; m.castShadow = m.receiveShadow = false; scene.add(m); }); ready = true;
    }

    // ------------------------------------------------------------------ màu và hình của từng nguyên tố
    const C = id => { const E = (window.ELEMENTS || {})[id], v = window.getElementVfx ? window.getElementVfx(E ? E.vfx : null) : { main: 0xffffff, light: 0xffffff, core: 0xffffff }; return v; };
    const bit = id => { const a = ((window.ELEMENTS || {})[id] || {}).ambient; return a === 'burn' ? 'flame' : a === 'drip' ? 'drop' : a === 'spark' ? 'zap' : ((window.ELEMENTS || {})[id] || {}).sticks ? 'glow' : 'wind'; };
    const onBody = (e, k) => { const a = rnd(0, TAU), y = rnd(-0.42, 0.46), r = (e.width || 1) * 0.5 * Math.sqrt(Math.max(0.15, 1 - y * y * 2.6)) * (k || 1); return V(e.position.x + Math.cos(a) * r, e.position.y + y * (e.height || 1), e.position.z + Math.sin(a) * r); };

    // Quái đang dính nguyên tố: mỗi kiểu một hàm, gọi mỗi khung với dt.
    const AMBIENT = {
        drip(e, c, n) {
            for (let i = 0; i < n(22); i++) emit({ kind: 'drop', pos: onBody(e, 1.05), vel: [0, 0.3, 0], g: 7, life: rnd(0.45, 0.75), size: [rnd(0.3, 0.44), 0.22], color: i % 2 ? c.main : 0x38bdf8, add: 0.1 });
            for (let i = 0; i < n(4); i++) emit({ kind: 'bubble', pos: onBody(e, 1.08), vel: [0, rnd(0.2, 0.5), 0], life: 0.7, size: [0.14, 0.46], color: c.light, alpha: 0.9 });
        },
        burn(e, c, n) {
            for (let i = 0; i < n(44); i++) emit({ kind: 'flame', pos: onBody(e, 1), vel: [rnd(-0.25, 0.25), rnd(1.1, 2.2), rnd(-0.25, 0.25)], life: rnd(0.35, 0.65), size: [rnd(0.62, 0.95), 0.12], color: Math.random() < 0.3 ? c.light : c.main, add: 0.35, rot: rnd(-0.35, 0.35) });
            for (let i = 0; i < n(7); i++) emit({ kind: 'glow', pos: onBody(e, 1), vel: [rnd(-0.6, 0.6), rnd(1.6, 3), rnd(-0.6, 0.6)], life: rnd(0.6, 1.1), size: [0.16, 0.04], color: c.main, add: 0.6 });
        },
        spark(e, c, n) {
            for (let i = 0; i < n(18); i++) emit({ kind: 'zap', pos: onBody(e, 1.1), life: 0.2, size: [0.62, 0.42], color: i % 2 ? c.main : c.light, add: 0.35, rot: rnd(0, TAU) });
            for (let i = 0; i < n(16); i++) bodyArc(e, c, 0.16, 0.085);
        }
    };
    function bodyArc(e, c, life, w) { const a = onBody(e, 1.12).sub(e.position), b = onBody(e, 1.12).sub(e.position), noi = o => () => (e.alive === false ? null : V(e.position.x + o.x, e.position.y + o.y, e.position.z + o.z)); bolt(noi(a), noi(b), { color: Math.random() < 0.3 ? c.light : c.main, width: w, life, jag: 0.16, near: (e.width || 1) * 0.55 }); }

    // Phản ứng: o = { pos, enemy, trigger, aura, damageAs, radius, targets, strong }
    const PRESETS = {
        // Nước gặp lửa: hơi nước trắng bung ra và bốc cao.
        steam(o) {
            const nong = bit(o.aura) === 'flame' ? o.aura : o.trigger, lanh = nong === o.aura ? o.trigger : o.aura, w = C(lanh), f = C(nong), kw = bit(lanh), kf = bit(nong), h = o.enemy.height || 1, r = (o.enemy.width || 1) * 0.5, k = o.strong ? 1.35 : 1;
            emit({ kind: 'glow', pos: o.pos, life: 0.22, size: [1.2 * k, 3.6 * k], color: o.trigger === nong ? f.light : w.light, add: 0.95, alpha: 0.85 }); ring(o.pos, 2.1 * k, 0xffffff, w.light, { life: 0.5 });
            for (let i = 0, n = many(30 * k); i < n; i++) { const a = rnd(0, TAU), v = rnd(1.2, 3.4) * k; emit({ kind: 'puff', pos: V(o.pos.x + Math.cos(a) * r * 0.6, o.pos.y + rnd(-0.3, 0.3) * h, o.pos.z + Math.sin(a) * r * 0.6), vel: [Math.cos(a) * v, rnd(1.6, 3.6), Math.sin(a) * v], drag: 2.2, life: rnd(0.8, 1.35), size: [0.8 * k, 2.5 * k], color: [0xffffff, 0xd3e6f5, 0xa9cbe4, 0xffe6cf][i % 4], alpha: 0.95, rot: rnd(0, TAU) }); }
            for (let i = 0, n = many(12); i < n; i++) { const a = rnd(0, TAU), v = rnd(2, 4.5); emit({ kind: i % 3 ? kw : kf, pos: o.pos, vel: [Math.cos(a) * v, rnd(2.5, 5), Math.sin(a) * v], g: 11, life: rnd(0.45, 0.7), size: [0.34, 0.16], color: i % 3 ? w.main : f.main, add: 0.3 }); }
        },
        // Lửa gặp điện: chớp trắng tím, tia sét xé ra mọi hướng trên mặt đất, lưỡi lửa phóng theo. Không khói, không hình cầu.
        plasma(o) {
            const A = C(o.trigger), B = C(o.aura), dien = bit(o.trigger) === 'zap' ? A : bit(o.aura) === 'zap' ? B : A, lua = dien === A ? B : A, p = o.pos, g = window.groundPointUnder ? window.groundPointUnder(p) : p, R = o.radius || 4;
            emit({ kind: 'glow', pos: p, life: 0.2, size: [2.5, 7.5], color: dien.core, add: 0.97 }); emit({ kind: 'spark', pos: p, life: 0.3, size: [6, 1.2], color: lua.light, add: 0.95, rot: rnd(0, 1) }); emit({ kind: 'glow', pos: p, delay: 0.05, life: 0.45, size: [5, 2.2], color: lua.main, add: 0.85, alpha: 0.8 });
            ring(p, R, lua.main, dien.main, { life: 0.55, jag: 0.13 }); ring(p, R * 0.62, dien.light, lua.light, { life: 0.42, jag: 0.2, delay: 0.09 });
            const t0 = rnd(0, TAU), n = 9; for (let i = 0; i < n; i++) { const a = t0 + i / n * TAU + rnd(-0.2, 0.2), r = R * rnd(0.55, 0.95), q = V(p.x + Math.cos(a) * r, g.y + rnd(0.1, 0.35), p.z + Math.sin(a) * r); bolt(p.clone(), q, { color: i % 3 ? dien.main : lua.light, width: 0.15, life: rnd(0.26, 0.42), delay: i % 2 * 0.07, jag: 0.13 }); emit({ kind: 'spark', pos: q, delay: 0.04 + i % 2 * 0.07, life: 0.3, size: [1.1, 0.2], color: dien.light, add: 0.9, rot: rnd(0, 1) }); }
            for (let i = 0; i < 3; i++) bolt(p.clone(), V(p.x + rnd(-1.2, 1.2), p.y + rnd(2.2, 3.4), p.z + rnd(-1.2, 1.2)), { color: dien.main, width: 0.13, life: 0.3, delay: i * 0.05, jag: 0.15 });
            for (let i = 0, m = many(30); i < m; i++) { const a = rnd(0, TAU), v = rnd(6, 13), u = rnd(0.5, 5); emit({ kind: 'flame', pos: p, vel: [Math.cos(a) * v, u, Math.sin(a) * v], drag: 3.6, life: rnd(0.35, 0.75), size: [rnd(0.9, 1.5), 0.15], color: i % 4 === 0 ? lua.light : lua.main, add: 0.4, rot: rnd(-0.5, 0.5) }); }
            for (let i = 0, m = many(22); i < m; i++) { const a = rnd(0, TAU), v = rnd(4, 10); emit({ kind: i % 2 ? 'zap' : 'glow', pos: p, vel: [Math.cos(a) * v, rnd(3, 8), Math.sin(a) * v], g: 12, drag: 0.8, life: rnd(0.5, 0.95), size: i % 2 ? [0.5, 0.2] : [0.22, 0.05], color: i % 2 ? dien.light : lua.light, add: 0.85, rot: rnd(0, TAU) }); }
            const cs = window.cameraState, xa = window.player ? window.player.position.distanceTo(p) : 99; if (cs && xa < 16) { cs.shakeTimer = Math.max(cs.shakeTimer || 0, 0.32); cs.shakeIntensity = Math.max(cs.shakeIntensity || 0, 0.42 * (1 - xa / 16)); }
        },
        // Lốc: gió xoắn cuốn nguyên tố lên cao, rồi từng dòng bay sang quái bên cạnh.
        vortex(o) {
            const w = C(o.trigger), c = C(o.aura), k = bit(o.aura), p = o.pos, g = window.groundPointUnder ? window.groundPointUnder(p) : p, R = o.radius || 4;
            emit({ kind: 'glow', pos: p, life: 0.3, size: [1, 3.8], color: c.light, add: 0.9, alpha: 0.8 }); ring(p, R, w.main, c.main, { life: 0.85, swirl: 1 }); ring(p, R * 0.55, c.light, w.light, { life: 0.7, swirl: 1, delay: 0.16 });
            funnel(p, w.main, c.main, { radius: 1.55, height: 3.1, life: 1.25 });
            for (let i = 0, n = many(56); i < n; i++) { const a = rnd(0, TAU), y = rnd(0, 1), r = 0.4 + y * 1.25, gio = i % 3 === 0; emit({ kind: gio ? 'wind' : k, pos: V(p.x + Math.cos(a) * r, g.y + 0.1 + y * 1.9, p.z + Math.sin(a) * r), vel: [0, rnd(0.8, 2), 0], orbit: [p.x, p.z, -rnd(6, 9), rnd(0.1, 0.5)], delay: rnd(0, 0.6), life: rnd(0.6, 0.95), size: gio ? [rnd(0.9, 1.4), 1.6] : [rnd(0.5, 0.8), 0.2], color: gio ? w.light : (i % 4 ? c.main : c.light), add: gio ? 0.3 : 0.3, alpha: gio ? 0.75 : 1, rot: gio ? rnd(-0.25, 0.25) : rnd(-0.3, 0.3) }); }
            if (k === 'zap') for (let i = 0; i < 6; i++) { const a = rnd(0, TAU), b = a + rnd(1.4, 2.4), y = rnd(0.2, 1.8); bolt(V(p.x + Math.cos(a) * 1.2, g.y + y, p.z + Math.sin(a) * 1.2), V(p.x + Math.cos(b) * 1.3, g.y + y + 0.4, p.z + Math.sin(b) * 1.3), { color: c.main, width: 0.07, life: 0.2, delay: i * 0.12 }); }
            (o.targets || []).slice(0, 6).forEach(e => { const q = e.position, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, tt = 0.42; for (let i = 0, n = many(9); i < n; i++) { const s = rnd(-0.35, 0.35); emit({ kind: i % 3 === 0 ? 'wind' : k, pos: V(p.x + dz * s * 0.2, p.y + rnd(-0.2, 0.3), p.z - dx * s * 0.2), vel: [dx / tt, dy / tt + 1.6, dz / tt], g: 2 * 1.6 / tt, delay: 0.14 + i * 0.035, life: tt + 0.06, size: [0.55, 0.38], color: i % 3 === 0 ? w.light : c.main, add: 0.5 }); } for (let i = 0; i < many(7); i++) { const a = rnd(0, TAU); emit({ kind: k, pos: q, vel: [Math.cos(a) * 2.6, rnd(1.5, 3.4), Math.sin(a) * 2.6], g: 8, delay: 0.58, life: 0.5, size: [0.42, 0.12], color: c.main, add: 0.4, rot: rnd(-0.5, 0.5) }); } ring(q, 1.3, c.light, c.main, { life: 0.4, delay: 0.56 }); });
        },
        // Mỗi nhịp Điện Cảm: chớp trên người và tia nối sang quái ướt. Phần giật liên tục giữa hai nhịp nằm ở shocked().
        pulse(o) { const c = C(o.damageAs), phu = o.aura === o.damageAs ? o.trigger : o.aura, w = C(phu), kw = bit(phu); [o.enemy].concat(o.targets || []).slice(0, 7).forEach((e, i) => { emit({ kind: 'glow', pos: e.position, life: 0.16, size: [(e.width || 1) * 1.3, (e.width || 1) * 2.1], color: c.light, add: 0.95, alpha: 0.75 }); for (let k = 0; k < many(4); k++) { const a = rnd(0, TAU); emit({ kind: k % 2 ? kw : 'zap', pos: onBody(e, 1), vel: [Math.cos(a) * 2.2, rnd(1.5, 3), Math.sin(a) * 2.2], g: 10, life: 0.45, size: [0.3, 0.14], color: k % 2 ? w.light : c.light, add: 0.5 }); } }); }
    };
    function play(name, o) { init(); if (!ready) return; if (window.camera && window.camera.position.distanceTo(o.pos) > 60) return; (PRESETS[name] || PRESETS.plasma)(Object.assign({}, o, { pos: o.pos.clone() })); }

    // Quái đang bị Điện Cảm: tia chạy quanh người không ngừng, người co giật, dây điện nối sang quái ướt.
    // Mỗi con chỉ nối dây tới hai con gần nhất, mỗi cặp vẽ một dây, và đông quái thì thưa nhịp: tổng số tia gần như không đổi.
    function shocked(e, id, links, dt, dong) {
        const c = C((window.REACTIONS[id] || {}).damageAs), dangGiat = x => !!(x.elementState && x.elementState.shock[id]), s = e.__zap || (e.__zap = { body: 0, link: 0 }); s.body -= dt; s.link -= dt;
        const gan = s.noi = (links || []).filter(x => x.alive).sort((a, b) => a.position.distanceToSquared(e.position) - b.position.distanceToSquared(e.position)).slice(0, 2);
        if (s.body <= 0) { s.body = FX_CONFIG.bodyArc * dong; bodyArc(e, c, 0.16, 0.13); if (dong < 1.5) bodyArc(e, c, 0.11, 0.08); gan.forEach(x => { if (!dangGiat(x)) bodyArc(x, c, 0.14, 0.11); }); emit({ kind: 'glow', pos: e.position, life: 0.15, size: [(e.width || 1) * 1.5, (e.width || 1) * 1.9], color: c.main, add: 0.5, alpha: 0.42 }); emit({ kind: 'zap', pos: onBody(e, 1.15), life: 0.12, size: [0.75, 0.5], color: c.light, add: 0.5, rot: rnd(0, TAU) }); }
        if (gan.length && s.link <= 0) { s.link = FX_CONFIG.linkArc * dong; gan.forEach(x => { if (dangGiat(x) && x.__zap && x.__zap.noi && x.__zap.noi.includes(e) && window.enemies.indexOf(x) < window.enemies.indexOf(e)) return; bolt(() => e.position, () => x.position, { color: c.main, width: 0.14, life: 0.18, jag: 0.1, near: Math.max(e.width || 1, x.width || 1) * 0.5 }); }); }
        if (e.mesh) { const j = FX_CONFIG.twitch; e.mesh.position.x += rnd(-j, j); e.mesh.position.z += rnd(-j, j); }
    }

    // Gọi SAU khi quái đã cập nhật trong khung (file 08): phần co giật chỉ dời hình, khung sau quái tự đặt lại.
    function update(dt) {
        init(); if (!ready) return; time += dt; const L = window.enemies || [], cam = window.camera, dong = Math.max(1, L.filter(e => e.alive && e.elementState && Object.keys(e.elementState.shock).length).length / 3); let k = 0;
        for (let i = 0; i < L.length; i++) {
            const e = L[i], S = e.alive && e.elementState; if (!S || (e.mesh && !e.mesh.visible)) continue; if (cam.position.distanceTo(e.position) > FX_CONFIG.ambientRange || k >= FX_CONFIG.ambientMax) continue;
            const giat = Object.keys(S.shock), ids = Object.keys(S.auras); if (!ids.length) continue; k++;
            const n = nhip => { const x = nhip * Math.min(dt, 0.1) * Math.min(3, Math.max(0.8, e.width || 1)) * (window.isMobile ? FX_CONFIG.mobileRate : 1); return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0); };
            ids.forEach(id => { const f = AMBIENT[(window.ELEMENTS[id] || {}).ambient]; if (f) f(e, C(id), n); }); giat.forEach(id => shocked(e, id, S.shock[id].links, dt, dong));
        }
        const con = time < het; points.visible = con; points.material.uniforms.uT.value = time; if (window.renderer) points.material.uniforms.uH.value = window.renderer.domElement.height / 2;
        updateBolts(dt); rings.forEach(r => { if (!r.visible) return; const u = r.userData; u.t += dt; const x = u.t / u.life; r.material.uniforms.uK.value = Math.max(0, x); if (x >= 1) r.visible = false; });
        funnels.forEach(f => { if (!f.visible) return; const u = f.userData; u.t += dt; const x = u.t / u.life, n = 0.45 + 0.55 * (1 - Math.pow(1 - Math.min(1, x * 1.6), 3)); f.scale.set(u.r * n * (1 + x * 0.35), u.h * n, u.r * n * (1 + x * 0.35)); f.rotation.y = -u.t * 5; f.material.uniforms.uK.value = x; f.material.uniforms.uT.value = u.t; if (x >= 1) f.visible = false; });
    }
    const stats = () => { let p = 0; if (arr) for (let i = 0; i < FX_CONFIG.particles; i++) { const b = arr[i * ST + 6]; if (time >= b && time < b + arr[i * ST + 7]) p++; } return { particles: p, bolts: bolts.length, rings: rings.filter(r => r.visible).length, funnels: funnels.filter(f => f.visible).length }; };
    window.ElementFx = { play, emit, bolt, ring, update, stats, PRESETS, AMBIENT };
})();

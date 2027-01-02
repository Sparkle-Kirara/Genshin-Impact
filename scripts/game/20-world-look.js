// ============================================================
// VÒNG 4 — DIỆN MẠO THẾ GIỚI (nạp sau 19, trước combat.js)
// ============================================================
// Chỉ lo phần NHÌN: trời, mây, nắng, đất, cỏ, cây, đá, nước, vách, Cổng Gió. Không có va chạm, không có luật chơi nào ở đây:
// 04 / 05 / 17 / 19 vẫn quyết định cái gì nằm ở đâu và chạm được hay không, rồi gọi sang WorldLook để dựng hình.
// Chuẩn đồ họa là màn mở đầu (opening-scene.js): mảng màu sạch, mây vẽ tay, viền vàng, nắng ấm bóng mát.
//
// Cách giữ nhẹ cho điện thoại:
//   - Cây, bụi, đá, hoa, cỏ đều là InstancedMesh, chia theo ô để phần ngoài tầm nhìn không phải vẽ.
//   - Mọi chất liệu là Lambert (tính sáng theo đỉnh), thêm một lớp nhiễu lấy theo toạ độ thế giới cho giống nét cọ.
//   - Bóng nắng đi theo người chơi: vùng nhỏ nên nét, và Vọng Phong cũng có bóng.
(function () {
    'use strict';
    const LOOK = {
        sky: ['#2b78cf', '#7fc4f0', '#dff3fb'], fog: '#cfe9f4', fogDensity: 0.0088,
        sun: { dir: [20, 27, 13], color: '#fff0cf', power: 0.64, range: 27, map: 1024, disc: '#fffdf0' },
        hemi: { sky: '#e0f0ff', ground: '#b9bfae', power: 0.7 },
        grass: ['#6f9f55', '#8db662', '#b3c674', '#5a8f5c'],     // thường, sáng, nắng, râm
        dirt: '#cfac78', sand: '#e0cfa4', mud: '#4f8f8c',
        rock: ['#a59e96', '#8e8887', '#bdb6aa'], moss: '#7fb257',
        blades: { cell: 10, perCell: 140, fadeFrom: 16, fadeTo: 23, near: [6, 11], push: 1.0 },       // cỏ: m, cụm / ô, m, m, [m, m] (ngoài mốc 1 vẽ 3 trong 5 lá mỗi cụm, ngoài mốc 2 vẽ 2 lá)
        clouds: { ring: 74, high: 15 }, motes: 46,
        cell: 16, lodFrom: 14, lodKeep: 0.26, lodShade: 0.25, groundFrom: 11, hide: { flower: 26, reed: 50, bush: 70 },     // m — cây ngoài lodFrom chỉ giữ 26% số thẻ lá, bóng đổ chỉ cần 25%, ô đất ngoài groundFrom vẽ lưới thưa
        seeThrough: { radius: [0.16, 0.5], near: 2.6 }           // tán cây giữa máy quay và nhân vật thì thưa đi
    };
    const col = c => new THREE.Color(c), clamp01 = t => Math.max(0, Math.min(1, t)), smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    const U = { t: { value: 0 }, noise: { value: null }, pl: { value: null }, near: { value: 9 }, res: { value: null } };
    const S = { ready: false, batch: new Map(), spins: [], flags: [], sun: null, sky: null, clouds: null, motes: null, grass: [], cells: [], tiles: [], aim: [], wait: 0 };

    // ---------------------------------------------------------------- nhiễu lặp kín mép: R = mảng lớn, G = nét nhỏ
    function noiseTex() {
        if (U.noise.value) return U.noise.value;
        const n = 256, r = seeded(5), grid = p => { const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = r(); return (x, y) => { const X = x * p, Y = y * p, i = Math.floor(X), j = Math.floor(Y), f = X - i, h = Y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), a = (q, w) => g[((w % p + p) % p) * p + ((q % p + p) % p)]; return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; }; };
        const A = [grid(5), grid(11), grid(23), grid(47)], B = [grid(37), grid(83)], d = new Uint8Array(n * n * 4);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, i = (y * n + x) * 4; d[i] = 255 * clamp01((A[0](u, v) * 0.46 + A[1](u, v) * 0.28 + A[2](u, v) * 0.17 + A[3](u, v) * 0.09 - 0.5) * 1.9 + 0.5); d[i + 1] = 255 * clamp01((B[0](u, v) * 0.6 + B[1](u, v) * 0.4 - 0.5) * 1.8 + 0.5); d[i + 2] = d[i]; d[i + 3] = 255; }
        const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.noise.value = t; return t;
    }
    // ---------------------------------------------------------------- chất liệu
    // look(): MeshLambert + các lớp thêm. wind: m lay động, push: cỏ rạp quanh chân, shrink: [từ, tới] thu nhỏ theo khoảng cách,
    // see: thưa đi khi che nhân vật, brush: độ mạnh nét cọ (0 = khỏi tính nhiễu, cho lá và cỏ), splat: trộn đất / cát theo thuộc tính aG (chỉ mặt đất).
    const made = new Map();
    function look(opts) {
        const o = Object.assign({ color: '#ffffff', brush: 0.3 }, opts), key = JSON.stringify(Object.assign({}, o, { map: o.map ? o.map.uuid : 0 }));
        if (made.has(key)) return made.get(key);
        noiseTex();
        const p = { color: col(o.color), vertexColors: !!o.vc, side: o.double ? THREE.DoubleSide : THREE.FrontSide };
        if (o.map) p.map = o.map; if (o.alphaTest) p.alphaTest = o.alphaTest; if (o.emissive) { p.emissive = col(o.emissive); p.emissiveIntensity = o.glow || 1; }
        const m = new THREE.MeshLambertMaterial(p), flags = ['wind', 'push', 'shrink', 'see', 'splat'].filter(k => o[k]).join(), wind = (o.wind || 0).toFixed(3);
        m.customProgramCacheKey = () => 'look|' + flags + wind + o.brush + (o.shrink || '');
        m.onBeforeCompile = s => {
            Object.assign(s.uniforms, { uT: U.t, uNoise: U.noise, uPl: U.pl, uNear: U.near, uRes: U.res, uDirt: { value: col(LOOK.dirt) }, uSand: { value: col(LOOK.sand) } });
            const inst = o.wind || o.push || o.shrink;
            s.vertexShader = 'uniform float uT; uniform vec3 uPl; varying vec3 vW; varying float vZ;\n' + (inst ? 'attribute vec2 aL;\n' : '') + (o.splat ? 'attribute vec2 aG; varying vec2 vG;\n' : '') + s.vertexShader
                .replace('#include <color_vertex>', inst ? '#ifdef USE_COLOR\nvColor = color;\n#endif\n#ifdef USE_INSTANCING_COLOR\nvColor *= mix(vec3(1.0), instanceColor, aL.y);\n#endif' : '#include <color_vertex>')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.splat ? 'vG = aG;\n' : '') + (inst ? `
                    vec3 ic = vec3(0.0);
                    #ifdef USE_INSTANCING
                    ic = vec3(instanceMatrix[3]);
                    #endif
                    ${o.shrink ? `transformed *= 1.0 - smoothstep(${o.shrink[0].toFixed(1)}, ${o.shrink[1].toFixed(1)}, distance(ic.xz, uPl.xz));` : ''}
                    ${o.wind ? `float g = sin(uT * 1.15 + ic.x * 0.22 + ic.z * 0.17) * 0.6 + sin(uT * 2.3 + ic.x * 0.6 + position.y * 0.9 + position.x * 1.3) * 0.4; transformed.xz += vec2(0.9, 0.45) * (g + 0.25) * aL.x * ${wind};` : ''}
                    ${o.push ? `vec2 aw = ic.xz - uPl.xz; float pd = length(aw) + 0.001; float pk = (1.0 - smoothstep(0.25, ${LOOK.blades.push.toFixed(2)}, pd)) * step(abs(ic.y - uPl.y), 1.6); transformed.xz += aw / pd * pk * aL.x * 0.34; transformed.y *= 1.0 - pk * 0.45;` : ''}` : ''))
                .replace('#include <lights_lambert_vertex>', '#include <lights_lambert_vertex>\n' + (inst && o.double ? '#ifdef DOUBLE_SIDED\nvLightBack = vLightFront; vIndirectBack = vIndirectFront;\n#endif' : ''))
                .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvW = (modelMatrix * wq).xyz; vZ = -mvPosition.z;');
            s.fragmentShader = 'uniform sampler2D uNoise; uniform float uNear; uniform vec2 uRes; uniform vec3 uDirt, uSand; varying vec3 vW; varying float vZ;\n' + (o.splat ? 'varying vec2 vG;\n' : '') + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.splat ? `
                    float b1 = texture2D(uNoise, vW.xz * 0.052).r; vec2 bb = texture2D(uNoise, vW.xz * 0.21).rg; float b2 = bb.x, b3 = bb.y, e = (b2 - 0.5) * 0.5 + (b3 - 0.5) * 0.34;
                    diffuseColor.rgb *= 0.8 + 0.2 * b1 + 0.16 * b2 + 0.08 * b3;
                    float dd = smoothstep(0.44, 0.56, vG.x + e), lip = smoothstep(0.3, 0.46, vG.x + e) - dd, ss = smoothstep(0.42, 0.54, vG.y + e * 0.8);
                    diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - lip * 0.2), uDirt * (0.82 + 0.2 * b2 + 0.16 * b3), dd);
                    diffuseColor.rgb = mix(diffuseColor.rgb, uSand * (0.88 + 0.1 * b2 + 0.1 * b3), ss);` : !Number(o.brush) ? '' : `
                    float b1 = texture2D(uNoise, vW.xz * 0.083 + vW.yx * vec2(0.11, 0.037)).r, b2 = texture2D(uNoise, vW.xz * 0.27 + vW.yy * vec2(0.19, 0.33)).g;
                    diffuseColor.rgb *= 1.0 + ${Number(o.brush).toFixed(2)} * (b1 * 0.65 + b2 * 0.35 - 0.5);`) + (o.see ? `
                    if (vZ < uNear - 1.2) { float rr = length((gl_FragCoord.xy - uRes * 0.5) / uRes.y), keep = max(smoothstep(${LOOK.seeThrough.radius[0].toFixed(2)}, ${LOOK.seeThrough.radius[1].toFixed(2)}, rr), 0.0) * smoothstep(0.6, ${LOOK.seeThrough.near.toFixed(1)}, vZ);
                        vec2 q = mod(floor(gl_FragCoord.xy), 4.0); float bay = mod(q.x * 5.0 + q.y * 7.0 + mod(q.x + q.y, 2.0) * 3.0, 16.0) / 16.0; if (bay >= keep) discard; }` : ''));
        };
        m.dispose = function () {};          // dùng chung khắp thế giới: nhặt một món đồ không được hủy chất liệu của mọi món khác
        made.set(key, m); return m;
    }
    const paint = (color, more) => look(Object.assign({ color }, more));

    // ---------------------------------------------------------------- gộp hình: nhiều khối -> 1 mesh, mỗi khối một màu (mặt phẳng, cạnh gọn)
    class Shape {
        constructor() { this.p = []; this.c = []; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.k = new THREE.Color(); }
        // shade(x, y, z) trả về hệ số sáng theo vị trí, để chân tối đầu sáng
        add(geo, color, x, y, z, o) {
            o = o || {}; const g = geo.index ? geo.toNonIndexed() : geo, s = o.s || [1, 1, 1]; this.e.set(o.rx || 0, o.ry || 0, o.rz || 0); this.m.compose(new THREE.Vector3(x || 0, y || 0, z || 0), this.q.setFromEuler(this.e), new THREE.Vector3(...s));
            const a = g.attributes.position, v = new THREE.Vector3(); this.k.set(color);
            for (let i = 0; i < a.count; i += 3) { const t = [0, 1, 2].map(j => v.fromBufferAttribute(a, i + j).clone().applyMatrix4(this.m)), my = (t[0].y + t[1].y + t[2].y) / 3, f = o.shade ? o.shade((t[0].x + t[1].x + t[2].x) / 3, my, (t[0].z + t[1].z + t[2].z) / 3) : 1; if (s[0] * s[1] * s[2] < 0) t.reverse(); t.forEach(q => { this.p.push(q.x, q.y, q.z); this.c.push(this.k.r * f, this.k.g * f, this.k.b * f); }); }
            return this;
        }
        tri(a, b, c, color, f) { this.p.push(...a, ...b, ...c); this.k.set(color); f = f || 1; for (let i = 0; i < 3; i++) this.c.push(this.k.r * f, this.k.g * f, this.k.b * f); return this; }
        geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
        mesh(more) { const m = new THREE.Mesh(this.geo(), look(Object.assign({ vc: true, brush: 0.34 }, more))); m.castShadow = m.receiveShadow = true; return m; }
    }
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 8), cone = (r, h, n) => new THREE.ConeGeometry(r, h, n || 7);
    // Khối đá đẽo: lồi lõm CHỈ vào trong hộp va chạm, nên leo và đứng vẫn khớp.
    function rockBox(w, h, d, seed, o) {
        o = Object.assign({ cell: 1.15, bite: 0.13, moss: true, rock: LOOK.rock }, o); const r = seeded(seed), seg = v => Math.max(2, Math.min(13, Math.round(v / o.cell))), G = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d));
        const a = G.attributes.position, memo = {}, v = new THREE.Vector3(), edge = Math.min(0.16, Math.min(w, d) * 0.06);
        for (let i = 0; i < a.count; i++) {
            v.fromBufferAttribute(a, i); const k = Math.round(v.x * 50) + ',' + Math.round(v.y * 50) + ',' + Math.round(v.z * 50);
            if (!memo[k]) { const ex = Math.abs(Math.abs(v.x) - w / 2) < 1e-3, ey = v.y > h / 2 - 1e-3, ez = Math.abs(Math.abs(v.z) - d / 2) < 1e-3, n = ex + ez + ey, q = n > 1 ? edge * (0.5 + r() * 0.9) : 0, b = () => q + r() * o.bite; memo[k] = [ex ? v.x - Math.sign(v.x) * b() : v.x + (r() - 0.5) * o.cell * 0.3, ey ? v.y - (n > 1 ? q * 0.7 : 0) : v.y + (Math.abs(v.y) < h / 2 - 1e-3 ? (r() - 0.5) * o.cell * 0.36 : 0), ez ? v.z - Math.sign(v.z) * b() : v.z + (r() - 0.5) * o.cell * 0.3]; }
            a.setXYZ(i, ...memo[k]);
        }
        const s = new Shape(), n = G.toNonIndexed(), P = n.attributes.position, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), cs = o.rock.map(col), moss = col(LOOK.moss), c = new THREE.Color();
        for (let i = 0; i < P.count; i += 3) {
            A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2); N.crossVectors(B.clone().sub(A), C.clone().sub(A)).normalize(); const y = (A.y + B.y + C.y) / 3, top = h / 2 - y;
            const band = Math.sin(y * (o.cell > 2 ? 0.85 : 1.9) + seed + r() * 0.5) * 0.5 + 0.5; c.copy(cs[0]).lerp(cs[band > 0.55 ? 2 : 1], band > 0.55 ? 0.75 : 0.85 * (1 - band)); if (o.moss && N.y > 0.22 && r() > 0.45) c.lerp(moss, 0.5); if (o.moss) c.lerp(moss, N.y > 0.55 ? 0.95 : Math.max(0, 0.62 - top * 0.75) * (0.5 + r() * 0.5));
            s.tri(A.toArray(), B.toArray(), C.toArray(), c, (0.9 + r() * 0.16) * (N.y > 0.55 ? 1.05 : 0.84 + 0.2 * clamp01((y + h / 2) / h)));
        }
        G.dispose(); n.dispose(); return s.geo();
    }

    // ---------------------------------------------------------------- mây vẽ tay (màn mở đầu dùng chung hàm này)
    // Kênh đỏ = độ sáng, alpha = hình. Mỗi cuộn chỉ sáng ở vành trên rồi tan vào khối bên dưới, nên các cuộn liền thành mảng.
    function paintCloud(x, w, h, seed) {
        const r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(seed);
        const puff = (px, py, k, hi, soft) => {
            const g = x.createLinearGradient(px - k * 0.3, py - k, px + k * 0.25, py + k * 0.9), v = q => Math.round(255 * q);
            g.addColorStop(0, `rgba(${v(hi)},0,0,1)`); g.addColorStop(0.2, `rgba(${v(hi * 0.86)},0,0,1)`); g.addColorStop(0.5, `rgba(${v(hi * 0.5 + 0.06)},0,0,${soft ? 0.75 : 1})`); g.addColorStop(1, `rgba(${v(0.2)},0,0,${soft ? 0 : 1})`);
            x.fillStyle = g; x.beginPath(); x.arc(px, py, k, 0, 7); x.fill();
        };
        const top = u => h * 0.66 - Math.pow(Math.sin(Math.PI * u), 0.8) * h * 0.33 * (0.62 + 0.38 * Math.sin(u * 9 + seed)), ds = [], q = w / 640;
        for (let i = 0; i < 26; i++) { const u = (i + 0.5) / 26, k = (17 + Math.sin(Math.PI * u) * 30 * (0.5 + r() * 0.7)) * q; ds.push([w * (0.1 + 0.8 * u), top(u) + k * 0.7 + r() * 8 * q, k, 1, 0]); }
        for (let i = 0; i < 46; i++) { const u = 0.08 + r() * 0.84, d = r(), k = (16 + r() * 26) * q; ds.push([w * (0.1 + 0.8 * u), top(u) + k + d * h * 0.3, k, 0.95 - d * 0.42, 1]); }
        x.fillStyle = 'rgb(66,0,0)'; x.beginPath(); x.moveTo(w * 0.08, h); for (let i = 0; i <= 40; i++) { const u = i / 40; x.lineTo(w * (0.1 + 0.8 * u), top(u) + 34 * q); } x.lineTo(w * 0.92, h); x.fill();
        ds.sort((a, b) => a[1] - b[1]).forEach(a => puff(...a));
        x.globalCompositeOperation = 'destination-out';
        const f = x.createLinearGradient(0, h * 0.6, 0, h * 0.97); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = f; x.fillRect(0, 0, w, h);
        for (const s of [0, 1]) { const e = x.createLinearGradient(s ? w : 0, 0, s ? w * 0.84 : w * 0.16, 0); e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = e; x.fillRect(0, h * 0.5, w, h * 0.5); }
        x.globalCompositeOperation = 'source-over';
    }
    function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }

    // ---------------------------------------------------------------- trời, nắng, mây
    function atmosphere(scene) {
        U.pl.value = new THREE.Vector3(); U.res.value = new THREE.Vector2(innerWidth, innerHeight);
        scene.background = col(LOOK.sky[2]); scene.fog = new THREE.FogExp2(LOOK.fog, LOOK.fogDensity);
        scene.add(new THREE.HemisphereLight(col(LOOK.hemi.sky), col(LOOK.hemi.ground), LOOK.hemi.power));
        const L = LOOK.sun, sun = S.sun = new THREE.DirectionalLight(col(L.color), L.power); sun.position.set(...L.dir); sun.castShadow = true; sun.shadow.mapSize.set(L.map, L.map); sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0.03;
        const c = sun.shadow.camera; c.near = 1; c.far = 110; c.left = c.bottom = -L.range; c.right = c.top = L.range; scene.add(sun, sun.target);
        const d = new THREE.Vector3(...L.dir).normalize();
        const sky = S.sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: col(LOOK.sky[0]) }, b: { value: col(LOOK.sky[1]) }, c: { value: col(LOOK.sky[2]) }, f: { value: col(LOOK.fog) }, d: { value: d }, e: { value: col(L.disc) } },
            vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: 'varying vec3 v; uniform vec3 a, b, c, d, e, f; void main(){ vec3 n = normalize(v); float h = n.y; vec3 m = mix(f, c, smoothstep(-0.05, 0.05, h)); m = mix(m, b, smoothstep(0.02, 0.3, h)); m = mix(m, a, smoothstep(0.22, 0.8, h)); float g = acos(clamp(dot(n, d), -1.0, 1.0)) * 57.3; m += e * (0.3 * exp(-g * 0.13) + 0.14 * exp(-g * 0.04)); m = mix(m, e, 1.0 - smoothstep(2.4, 2.6, g)); gl_FragColor = vec4(m, 1.0); }' }));
        // Trời và đất vẽ sau cùng trong lớp đặc: chỗ đã bị cây, đá che thì không phải tô màu nữa.
        sky.renderOrder = 10; sky.frustumCulled = false; sky.raycast = function () {}; scene.add(sky);
        buildClouds(scene); buildMotes(scene);
    }
    function buildClouds(scene) {
        const tex = canvasTex(1024, 576, x => { [3, 8, 15, 22].forEach((s, i) => { x.save(); x.translate((i % 2) * 512, (i >> 1) * 288); x.beginPath(); x.rect(0, 0, 512, 288); x.clip(); paintCloud(x, 512, 288, s * 977); x.restore(); }); });
        const r = seeded(44), L = [];
        for (let i = 0; i < LOOK.clouds.ring; i++) { const a = i / LOOK.clouds.ring * 6.283 * 3.02, k = i / LOOK.clouds.ring, d = 66 + k * 118 + r() * 12, w = 30 + k * 40 + r() * 12; L.push([Math.cos(a) * d, -12 - k * 7 + r() * 4, Math.sin(a) * d - 22, w, r()]); }
        for (let i = 0; i < 22; i++) { const w = 22 + r() * 16; L.push([-44 + r() * 100, -11 - r() * 5, -62 - r() * 84, w, r()]); }        // dưới các đảo Vọng Phong
        for (let i = 0; i < LOOK.clouds.high; i++) { const a = i / LOOK.clouds.high * 6.283 + r() * 0.3, d = 230 + r() * 120; L.push([Math.cos(a) * d, 46 + r() * 92, Math.sin(a) * d, 70 + r() * 80, r()]); }
        const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
        const c = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 3), 3), q = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 2), 2); g.setAttribute('iC', c); g.setAttribute('iS', q); g.instanceCount = L.length;
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: tex }, t: U.t, hi: { value: col('#ffffff') }, lo: { value: col('#9cc6e6') }, f: { value: col(LOOK.fog) } },
            vertexShader: 'attribute vec3 iC; attribute vec2 iS; varying vec2 v; varying float k; uniform float t; void main(){ vec3 c = iC; c.x += sin(t * 0.03 + iS.y * 40.0) * 5.0; vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), W = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 p = c + R * position.x * iS.x + normalize(mix(vec3(0.0, 1.0, 0.0), W, 0.6)) * position.y * iS.x * 0.56; vec4 mv = viewMatrix * vec4(p, 1.0); float q = floor(iS.y * 3.999); v = (uv + vec2(mod(q, 2.0), floor(q / 2.0))) * 0.5; k = clamp((length(mv.xyz) - 50.0) / 300.0, 0.0, 1.0) * 0.62; gl_Position = projectionMatrix * mv; }',
            fragmentShader: 'varying vec2 v; varying float k; uniform sampler2D map; uniform vec3 hi, lo, f; void main(){ vec4 c = texture2D(map, v); if (c.a < 0.01) discard; gl_FragColor = vec4(mix(mix(lo, hi, smoothstep(0.2, 0.9, c.r)), f, k), c.a * 0.97); }' }));
        m.frustumCulled = false; m.renderOrder = -5; m.raycast = function () {}; scene.add(m); S.clouds = { mesh: m, list: L, c, q, wait: 0 }; sortClouds(0, 0, 0);
    }
    // Mây trong suốt nên phải vẽ từ xa tới gần; góc nhìn đổi chậm nên xếp lại vài lần mỗi giây là đủ.
    function sortClouds(x, y, z) { const C = S.clouds; C.list.sort((a, b) => ((b[0] - x) ** 2 + (b[1] - y) ** 2 + (b[2] - z) ** 2) - ((a[0] - x) ** 2 + (a[1] - y) ** 2 + (a[2] - z) ** 2)); C.list.forEach((a, i) => { C.c.setXYZ(i, a[0], a[1], a[2]); C.q.setXY(i, a[3], a[4]); }); C.c.needsUpdate = C.q.needsUpdate = true; }
    function buildMotes(scene) {
        const n = LOOK.motes, a = new Float32Array(n * 3), r = seeded(8); for (let i = 0; i < n * 3; i++) a[i] = r() * 20; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
        S.motes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, pl: U.pl }, vertexShader: 'uniform float t; uniform vec3 pl; varying float a; void main(){ vec3 p = position + vec3(t * 0.45, sin(t * 0.7 + position.x * 3.0) * 0.5, t * 0.2); p = mod(p - pl, 20.0) - 10.0; p.y *= 0.4; a = (1.0 - smoothstep(6.0, 10.0, length(p.xz))) * (0.6 + 0.4 * sin(t * 2.0 + position.z * 5.0)); vec4 mv = viewMatrix * vec4(p + pl + vec3(0.0, 1.8, 0.0), 1.0); gl_PointSize = clamp(46.0 / -mv.z, 1.5, 7.0); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(1.0, 0.98, 0.84, (1.0 - smoothstep(0.35, 1.0, d)) * a * 0.75); }' }));
        S.motes.frustumCulled = false; S.motes.raycast = function () {}; scene.add(S.motes);
    }

    // ---------------------------------------------------------------- mặt đất
    const G4 = LOOK.grass.map(c => c), gc = [];
    function grassTint(x, z, out) { if (!gc.length) G4.forEach(c => gc.push(col(c))); const a = Math.sin(x * 0.11 + z * 0.07) * 0.5 + Math.sin(x * 0.047 - z * 0.13 + 2) * 0.5, b = Math.sin(x * 0.23 + 1) * Math.sin(z * 0.19 + 0.6); out.copy(gc[0]).lerp(gc[1], clamp01(a * 0.6 + 0.5)).lerp(gc[2], clamp01(b * 0.9 - 0.12)).lerp(gc[3], clamp01(-a * 0.9 - 0.2)); const f = forestShade(x, z); if (f) out.lerp(gc[3], f * 0.8).multiplyScalar(1 - f * 0.14); return out; }
    function forestShade(x, z) { const f = (window.FOREST_CONFIGS || [])[0]; return f ? 1 - smooth(f.radius * 0.7, f.radius * 1.15, Math.hypot(x - f.x, z - f.z)) : 0; }
    function trailDist(x, z) { let best = 1e9; (window.TERRAIN_CONFIG.trails || []).forEach(t => { const w = t.waypoints; for (let i = 0; i < w.length - 1; i++) { const ax = w[i][0], az = w[i][1], bx = w[i + 1][0] - ax, bz = w[i + 1][1] - az, l = bx * bx + bz * bz, k = clamp01(((x - ax) * bx + (z - az) * bz) / (l || 1)); best = Math.min(best, Math.hypot(x - ax - bx * k, z - az - bz * k)); } }); return best; }
    // Đường mòn phụ chỉ tô màu (không khoét địa hình): trại -> Tháp Canh -> Cổng Gió, theo hàng đèn lồng.
    function paintedPath(x, z) { const P = [[1, -6], [2, -12.5], [3.2, -18.5], [4.3, -24.8], [5.4, -31], [1.8, -36], [3.2, -40.5], [6, -42]]; let best = 1e9; for (let i = 0; i < P.length - 1; i++) { const bx = P[i + 1][0] - P[i][0], bz = P[i + 1][1] - P[i][1], k = clamp01(((x - P[i][0]) * bx + (z - P[i][1]) * bz) / (bx * bx + bz * bz)); best = Math.min(best, Math.hypot(x - P[i][0] - bx * k, z - P[i][1] - bz * k)); } return best; }
    function dirtAt(x, z) { const c = Math.hypot(x, z); return Math.max(1 - smooth(1.0, 2.5, trailDist(x, z)), 1 - smooth(0.8, 2.1, paintedPath(x, z)), (1 - smooth(3.6, 6.6, c)) * 0.92, 1 - smooth(3, 5.6, Math.hypot(x - 6, z + 44)), (1 - smooth(3.4, 6.2, Math.hypot(x + 11, z + 10))) * 0.8); }
    function sandAt(x, z) { const k = window.TERRAIN_CONFIG.lake, d = Math.hypot(x - k.x, z - k.z); return d > k.radius * 1.4 ? 0 : (1 - smooth(k.radius * 0.96, k.radius * 1.34, d)) * (1 - smooth(0.3, 1.0, getTerrainHeight(x, z) - window.getTerrainBaseHeight(k.x, k.z))); }
    // geo: PlaneGeometry CHƯA xoay (x, y cục bộ = x, -z thế giới) do 04 dựng theo getTerrainHeight.
    function ground(geo) {
        const a = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(a.count * 3), g = new Float32Array(a.count * 2), k = new THREE.Color(), rock = col(LOOK.dirt), mud = col(LOOK.mud);
        for (let i = 0; i < a.count; i++) {
            const x = a.getX(i), z = -a.getY(i), h = a.getZ(i), sl = 1 - clamp01(n.getZ(i)); grassTint(x, z, k);
            const wet = clamp01((-h - 0.5) / 1.6), sand = sandAt(x, z); if (sand > 0.5 && h < -0.4) k.lerp(mud, wet); else if (sl > 0.16) k.lerp(rock, clamp01((sl - 0.16) / 0.4) * 0.7); k.multiplyScalar(1 + clamp01(h / 3.4) * 0.1);
            c.set([k.r, k.g, k.b], i * 3); g[i * 2] = dirtAt(x, z); g[i * 2 + 1] = sand * (1 - wet);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.setAttribute('aG', new THREE.BufferAttribute(g, 2));
        return look({ vc: true, splat: true, double: true });
    }
    // Mặt đất một khối nghĩa là lúc nào cũng vẽ trọn. Chia thành ô dùng chung đỉnh, mỗi ô một đoạn chỉ số, phần sau lưng tự được bỏ qua.
    // Lưới thưa của ô đất ở xa: gộp 2 x 2 ô vuông làm một, riêng mép giữ đủ đỉnh để không hở với ô bên cạnh.
    function thin(ix, X, Y, s, w) {
        for (let y = 0; y < s; y += 2) for (let x = 0; x < s; x += 2) {
            const at = (a, b) => (Y + y + b) * w + X + x + a, P = [at(0, 0)]; if (x === 0) P.push(at(0, 1)); P.push(at(0, 2)); if (y + 2 === s) P.push(at(1, 2)); P.push(at(2, 2)); if (x + 2 === s) P.push(at(2, 1)); P.push(at(2, 0)); if (y === 0) P.push(at(1, 0));
            const k = P.length === 4 ? 0 : (x === 0 ? (y === 0 ? P.indexOf(at(2, 2)) : P.indexOf(at(2, 0))) : (y === 0 ? P.indexOf(at(0, 2)) : 0)); for (let q = 1; q < P.length - 1; q++) ix.push(P[k], P[(k + q) % P.length], P[(k + q + 1) % P.length]);
        }
    }
    function groundTiles(geo, mat, n) {
        const g = new THREE.Group(), seg = geo.parameters.widthSegments, s = seg / n, src = geo.index.array, a = geo.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const ix = []; for (let y = j * s; y < (j + 1) * s; y++) for (let x = i * s; x < (i + 1) * s; x++) { const k = (y * seg + x) * 6; for (let q = 0; q < 6; q++) ix.push(src[k + q]); } const full = ix.length; thin(ix, i * s, j * s, s, seg + 1); const b = new THREE.Box3(); ix.forEach(k => b.expandByPoint(v.fromBufferAttribute(a, k))); const t = shareGeo(geo, b.getBoundingSphere(new THREE.Sphere())); t.index = new THREE.BufferAttribute(new Uint16Array(ix), 1); const m = new THREE.Mesh(t, mat); m.receiveShadow = true; m.renderOrder = 5; m.name = 'look_ground'; g.add(m); t.setDrawRange(0, full); const c = t.boundingSphere.center; S.tiles.push({ mesh: m, geo: t, full, thin: ix.length - full, mid: new THREE.Vector3(c.x, 0, -c.y), rad: s * geo.parameters.width / seg * 0.71 }); }
        return g;
    }
    // Rìa bản đồ: vách đá đổ xuống biển mây, để khu trại cũng là một hòn đảo bay như Vọng Phong.
    function cliffs(scene) {
        const s = new Shape(), r = seeded(99), E = 50, step = 3.2, pts = [], H = (x, z) => getTerrainHeight(Math.max(-49.9, Math.min(49.9, x)), Math.max(-49.9, Math.min(49.9, z)));
        for (const [ax, az, bx, bz] of [[-E, -E, E, -E], [E, -E, E, E], [E, E, -E, E], [-E, E, -E, -E]]) for (let d = 0; d < 100; d += step) { const k = d / 100; pts.push([ax + (bx - ax) * k, az + (bz - az) * k]); }
        const rings = [[0, 1], [-0.9, 1.012], [-2.6, 0.985], [-8, 0.93], [-17, 0.78], [-30, 0.52], [-46, 0.2]], cs = ['#7fb257', '#a98258', '#9a8b78', '#8d857f', '#7e7a80', '#73727e'];
        const R = rings.map(([y, k], i) => pts.map(([x, z]) => { const j = i < 2 ? 1 : 1 + (r() - 0.5) * 0.09; return [x * k * j, H(x, z) * (i < 3 ? 1 : 0) + y * (i > 2 ? 0.85 + r() * 0.3 : 1), z * k * j]; }));
        for (let i = 0; i < pts.length; i++) { const n = (i + 1) % pts.length; for (let q = 0; q < rings.length - 1; q++) { const f = 0.88 + r() * 0.22; s.tri(R[q][i], R[q][n], R[q + 1][i], cs[q], f); s.tri(R[q][n], R[q + 1][n], R[q + 1][i], cs[q], f * 0.96); } }
        const m = s.mesh({ double: true }); m.castShadow = false; m.raycast = function () {}; m.name = 'look_cliffs'; scene.add(m);
    }
    // Đảo và cột đá ở xa, chỉ để nhìn: đường chân trời không còn trống.
    function farIsles(scene) {
        const s = new Shape(), r = seeded(61), N = 15, R0 = [[0, 1], [-0.1, 0.97], [-0.3, 0.88], [-0.62, 0.64], [-1.4, 0.05]], cs = ['', '#a98258', '#948a80', '#7f7b82'];
        const isle = (x, y, z, q, tint) => {
            const wob = Array.from({ length: N }, () => 0.84 + r() * 0.28), R = R0.map(([h, k], i) => wob.map((w, a) => { const t = a / N * 6.2832, j = i > 1 ? 0.86 + r() * 0.28 : 1; return [x + Math.cos(t) * q * k * w * j, y + h * q * (i > 2 ? 0.8 + r() * 0.4 : 1), z + Math.sin(t) * q * k * w * j]; }));
            for (let i = 0; i < N; i++) { const n = (i + 1) % N; s.tri([x, y + q * 0.07, z], R[0][n], R[0][i], tint, 0.94 + r() * 0.12); for (let k = 0; k < R0.length - 1; k++) { const g = 0.86 + r() * 0.24; s.tri(R[k][i], R[k][n], R[k + 1][i], cs[k] || tint, g); s.tri(R[k][n], R[k + 1][n], R[k + 1][i], cs[k] || tint, g * 0.96); } }
            for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = q * Math.sqrt(r()) * 0.7, k = q * (0.07 + r() * 0.06), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; s.add(cone(k * 0.2, k * 2.4, 3), '#8a6242', X, y + k, Z); [[0, 2.3, 0, 1.25]].forEach(([u, v, w, c]) => s.add(new THREE.IcosahedronGeometry(k * c, 0), i % 4 ? '#79b257' : '#dcb455', X + u * k, y + v * k, Z + w * k, { s: [1, 0.8, 1], ry: r() * 3, shade: (p, b) => 0.72 + 0.36 * clamp01((b - y - k) / (k * 2)) })); }
        };
        [[-142, 10, -46, 15, '#9dc274'], [-124, -6, 66, 11, '#a9c97a'], [140, 24, -40, 16, '#9dc274'], [150, 0, 52, 13, '#b3cc7c'], [-84, 30, 148, 14, '#9dc274'], [74, 8, 152, 17, '#a9c97a'], [-132, 34, -176, 17, '#9dc274'], [158, 30, -182, 16, '#b3cc7c'], [-40, 4, -262, 20, '#9dc274'], [70, 44, -270, 15, '#a9c97a'], [-172, 42, 14, 12, '#a9c97a']].forEach(a => isle(...a));
        for (const [x, z, h, q] of [[-112, -112, 34, 4.5], [118, -104, 42, 5], [-118, 112, 30, 4.5], [124, 104, 36, 5], [12, 138, 26, 4]]) { let y = -14; for (let i = 0; i < 4; i++) { const k = h / 4 * (0.8 + r() * 0.4); s.add(cyl(q * (1 - i * 0.08), q * (1 - i * 0.05), k, 10), '#c3c0bd', x + (r() - 0.5), y + k / 2, z, { shade: () => 0.9 + r() * 0.14, rz: (r() - 0.5) * 0.05 }); s.add(cyl(q * 1.05 * (1 - i * 0.05), q * 1.05 * (1 - i * 0.05), 0.6, 10), '#d9ac58', x, y + k * 0.8, z); y += k + 1.6; } }
        const m = s.mesh(); m.castShadow = m.receiveShadow = false; m.raycast = function () {}; m.name = 'look_far'; scene.add(m);
    }

    // ---------------------------------------------------------------- gieo trồng: gom theo loại và theo ô
    const KINDS = {}, AIM_THROUGH = ['flower', 'reed'];
    function shareGeo(src, sphere) { const g = new THREE.BufferGeometry(); g.index = src.index; Object.keys(src.attributes).forEach(k => g.setAttribute(k, src.attributes[k])); g.boundingSphere = sphere; return g; }
    function plant(kind, x, y, z, ry, s, tint) { const key = kind + '|' + Math.floor(x / LOOK.cell) + '|' + Math.floor(z / LOOK.cell); if (!S.batch.has(key)) S.batch.set(key, { kind, list: [] }); S.batch.get(key).list.push([x, y, z, ry, s, tint]); }
    function flush(scene) {
        const o = new THREE.Object3D(), c = new THREE.Color();
        S.batch.forEach(b => {
            const K = KINDS[b.kind] || (KINDS[b.kind] = KIND_BUILD[b.kind]()), L = b.list, mid = new THREE.Vector3(); L.forEach(a => mid.add(new THREE.Vector3(a[0], a[1], a[2]))); mid.multiplyScalar(1 / L.length); let rad = 0; L.forEach(a => { rad = Math.max(rad, mid.distanceTo(new THREE.Vector3(a[0], a[1], a[2]))); });
            const m = new THREE.InstancedMesh(shareGeo(K.geo, new THREE.Sphere(mid, rad + K.size)), K.mat, L.length);
            L.forEach((a, i) => { const s = Array.isArray(a[4]) ? a[4] : [a[4], a[4], a[4]]; o.position.set(a[0], a[1], a[2]); o.rotation.set(0, a[3], 0); o.scale.set(...s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(a[5] || '#ffffff')); });
            m.castShadow = K.cast !== false; m.receiveShadow = !!K.recv; const full = K.geo.attributes.position.count, part = k => K.core ? K.core + Math.round((full - K.core) * k / 6) * 6 : full, cell = { m, mid, rad, kind: b.kind, full, far: part(LOOK.lodKeep), now: full, cast: m.castShadow };
            // Lượt vẽ bóng chạy trước lượt vẽ hình và không gọi onBeforeRender, nên một khối dùng được hai số lá khác nhau.
            if (K.core) { const shade = part(LOOK.lodShade); m.geometry.setDrawRange(0, shade); m.onBeforeRender = () => m.geometry.setDrawRange(0, cell.now); m.onAfterRender = () => m.geometry.setDrawRange(0, shade); } if (K.depth) m.customDepthMaterial = K.depth; m.raycast = function () {}; m.name = 'look_' + b.kind; scene.add(m);
            S.cells.push(cell);
            // Hình gieo theo khối bị tia ngắm (combat.js) bỏ qua, nên cây, bụi, đá, gốc cây có thêm vật chắn không vẽ: thân và khối tán, không tính thẻ lá rìa.
            if (!AIM_THROUGH.includes(b.kind)) { const g = shareGeo(K.geo, new THREE.Sphere(new THREE.Vector3(), 0)); g.boundingSphere = null; if (K.core) g.setDrawRange(0, K.core); g.computeBoundingSphere(); L.forEach((a, i) => { const q = new THREE.Mesh(g, K.mat); q.matrixAutoUpdate = false; m.getMatrixAt(i, q.matrix); q.matrixWorld.copy(q.matrix); q.name = 'aim_' + b.kind; S.aim.push(q); }); }
        });
        S.batch.clear();
    }
    // Lá: mỗi thẻ là một chùm lá vẽ sẵn; nửa phải của ảnh là vỏ cây.
    let leafT = null;
    function leafTex() {
        return leafT || (leafT = canvasTex(512, 256, (x, w, h) => {
            const r = seeded(12); for (let i = 0; i < 74; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 92, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, k = 15 + r() * 13, v = Math.round(168 + (1 - (py / 256)) * 60 + r() * 42); x.save(); x.translate(px, py); x.rotate(a + (r() - 0.5) * 1.6); const g = x.createLinearGradient(-k, 0, k, 0); g.addColorStop(0, `rgb(${v - 34},${v - 30},${v - 40})`); g.addColorStop(1, `rgb(${Math.min(255, v + 14)},${Math.min(255, v + 12)},${v - 8})`); x.fillStyle = g; x.beginPath(); x.moveTo(-k, 0); x.quadraticCurveTo(0, -k * 0.66, k, 0); x.quadraticCurveTo(0, k * 0.66, -k, 0); x.fill(); x.restore(); }
            x.fillStyle = '#fff'; x.fillRect(262, 0, 250, h); for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(60,35,20,${0.08 + r() * 0.2})`; x.lineWidth = 2 + r() * 5; let a = 262 + r() * 250; x.beginPath(); x.moveTo(a, 0); for (let y = 0; y <= h; y += 32) { a += (r() - 0.5) * 12; x.lineTo(a, y); } x.stroke(); }
            x.clearRect(256, 0, 6, h);
        }));
    }
    class Plant {     // thuộc tính aL: x = lay theo gió, y = nhận màu riêng của từng cây
        constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.l = []; this.core = 0; }
        v(p, n, u, c, l) { this.p.push(...p); this.n.push(...n); this.u.push(...u); this.c.push(...c); this.l.push(...l); }
        geo() { const g = new THREE.BufferGeometry(); [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3], ['aL', this.l, 2]].forEach(([k, a, s]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s))); return g; }
        tube(pts, rad, color, sides) {
            const k = col(color), n = sides || 6; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { const q = (a, b) => { const t = b / n * 6.2832, c = Math.cos(t), s = Math.sin(t), R = rad[a], f = 0.74 + 0.3 * a / (pts.length - 1); return [[pts[a][0] + c * R, pts[a][1], pts[a][2] + s * R], [c, 0.1, s], [0.53 + 0.44 * b / n, a / (pts.length - 1)], [k.r * f, k.g * f, k.b * f], [pts[a][1] * 0.02, 0]]; }, A = q(i, j), B = q(i, j + 1), C = q(i + 1, j), D = q(i + 1, j + 1); [A, C, B, B, C, D].forEach(e => this.v(...e)); }
        }
        // blobs: [x, y, z, r]. cards thẻ lá phủ ngoài, pháp tuyến hướng ra khỏi khối nên cả tán sáng tối như một khối mềm.
        canopy(blobs, cards, size, r, sway) {
            const mid = blobs.reduce((a, b) => [a[0] + b[0] / blobs.length, a[1] + b[1] / blobs.length, a[2] + b[2] / blobs.length], [0, 0, 0]), lo = Math.min(...blobs.map(b => b[1] - b[3])), hi = Math.max(...blobs.map(b => b[1] + b[3])), V = (x, y, z) => new THREE.Vector3(x, y, z);
            const light = y => 0.5 + 0.66 * Math.pow(clamp01((y - lo) / (hi - lo)), 1.15);
            blobs.forEach(b => { const g = new THREE.IcosahedronGeometry(b[3] * 0.8, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const q = [a.getX(i) + b[0], a.getY(i) * 0.85 + b[1], a.getZ(i) + b[2]], n = V(a.getX(i), a.getY(i), a.getZ(i)).normalize(), f = light(q[1]) * 0.72; this.v(q, n.toArray(), [0.7, 0.5], [f, f, f * 0.94], [sway, 1]); } g.dispose(); });
            this.core = this.p.length / 3; const quads = [];
            const vol = blobs.reduce((s, b) => s + b[3] * b[3], 0); blobs.forEach(b => { const N = Math.round(cards * b[3] * b[3] / vol); for (let i = 0; i < N; i++) {
                const y = 1 - (i + 0.5) / N * 1.82, a = i * 2.39996 + r() * 0.5, s = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * s, y, Math.sin(a) * s), c = V(...b).addScaledVector(d, b[3] * (0.86 + r() * 0.2)); c.y = b[1] + (c.y - b[1]) * 0.86;
                const t = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(d).normalize(), tilt = d.clone().lerp(V(r() - 0.5, r() - 0.5, r() - 0.5), 0.45).normalize(), X = t.clone().cross(tilt).normalize(), Y = tilt.clone().cross(X), k = size * (0.8 + r() * 0.5), jit = 0.92 + r() * 0.16;
                const P = (u, w) => { const q = c.clone().addScaledVector(X, (u - 0.5) * k * 2).addScaledVector(Y, (w - 0.5) * k * 2), n = q.clone().sub(V(...b)).normalize().multiplyScalar(0.6).add(q.clone().sub(V(...mid)).normalize().multiplyScalar(0.5)); n.y += 0.3; n.normalize(); const f = light(q.y) * jit; return [q.toArray(), n.toArray(), [u * 0.5, w], [f * 1.02, f, f * 0.9], [sway, 1]]; };
                const A = P(0, 0), B = P(1, 0), C = P(0, 1), D = P(1, 1); quads.push([A, B, C, B, D, C]); } });
            for (let i = quads.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [quads[i], quads[j]] = [quads[j], quads[i]]; }     // xáo: lấy phần đầu vẫn phủ đều cả tán (cây ở xa)
            quads.forEach(q => q.forEach(e => this.v(...e)));
        }
    }
    function leafy(build, size, wind) { const p = new Plant(); build(p, seeded(size * 977)); const map = leafTex(); return { geo: p.geo(), core: p.core, size, recv: false, mat: look({ vc: true, map, alphaTest: 0.5, double: true, wind, see: true, brush: 0 }), depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide }) }; }
    function rockGeo(seed) { const r = seeded(seed), g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position, memo = {}; for (let i = 0; i < a.count; i++) { const k = [a.getX(i), a.getY(i), a.getZ(i)].map(v => v.toFixed(2)).join(); const f = memo[k] || (memo[k] = 0.78 + r() * 0.38); a.setXYZ(i, a.getX(i) * f * 1.1, Math.max(-0.45, a.getY(i) * f * 0.82), a.getZ(i) * f); }
        const s = new Shape(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), c = new THREE.Color(), cs = LOOK.rock.map(col), moss = col(LOOK.moss); for (let i = 0; i < a.count; i += 3) { A.fromBufferAttribute(a, i); B.fromBufferAttribute(a, i + 1); C.fromBufferAttribute(a, i + 2); N.crossVectors(B.clone().sub(A), C.clone().sub(A)).normalize(); c.copy(cs[Math.floor(r() * 3)]).lerp(cs[0], 0.4); if (N.y > 0.62) c.lerp(moss, 0.7); s.tri(A.toArray(), B.toArray(), C.toArray(), c, 0.82 + 0.2 * clamp01(N.y + 0.5) + r() * 0.06); } return s.geo(); }
    const KIND_BUILD = {
        tree: () => leafy((p, r) => { p.tube([[0, -0.3, 0], [0.05, 0.5, 0], [0.16, 2, 0.06], [0.06, 3.6, 0.12], [-0.05, 5.2, 0]], [0.42, 0.27, 0.2, 0.17, 0.1], '#8a6242', 6); p.tube([[0.1, 3.3, 0.1], [0.7, 4.3, 0.5], [1.1, 5, 0.8]], [0.1, 0.07, 0.03], '#8a6242', 3); p.tube([[0.08, 3.7, 0.1], [-0.6, 4.6, -0.4], [-1.1, 5.2, -0.6]], [0.1, 0.07, 0.03], '#8a6242', 3); p.canopy([[0, 6.5, 0, 1.75], [1.35, 5.7, 0.5, 1.3], [-1.2, 5.8, -0.6, 1.35], [0.3, 5.6, -1.4, 1.2], [-0.4, 5.5, 1.35, 1.2]], 78, 0.78, r, 1); }, 8, 0.07),
        forestTree: () => leafy((p, r) => { p.tube([[0, -0.3, 0], [0.04, 0.6, 0.02], [-0.12, 2.6, 0.1], [0.05, 5, 0], [0, 8.5, 0]], [0.62, 0.4, 0.31, 0.26, 0.1], '#77543b', 6); p.tube([[-0.05, 4.6, 0], [1, 5.9, 0.4], [1.8, 6.6, 0.7]], [0.15, 0.1, 0.04], '#77543b', 3); p.tube([[0, 5.2, 0], [-1.1, 6.2, 0.6], [-1.7, 7, 0.9]], [0.14, 0.09, 0.04], '#77543b', 3); p.canopy([[0, 10.2, 0, 1.9], [0.3, 8.5, -0.4, 2.3], [1.9, 7.4, 0.9, 1.75], [-1.8, 7.6, 0.8, 1.8], [0.1, 7.2, -2, 1.75], [-0.3, 7, 2.1, 1.6]], 96, 1.0, r, 1); }, 12, 0.09),
        appleTree: () => leafy((p, r) => { p.tube([[0, -0.3, 0], [0.04, 0.4, 0], [-0.1, 1.8, 0.05], [0, 3.9, 0]], [0.4, 0.25, 0.19, 0.1], '#8a6242', 6); p.tube([[-0.06, 2.6, 0], [0.8, 3.7, 0.3], [1.2, 4.3, 0.4]], [0.1, 0.07, 0.03], '#8a6242', 3); p.canopy([[0, 5.5, 0, 1.55], [1, 4.7, 0.5, 1.25], [-0.95, 4.8, 0.55, 1.25], [0.05, 4.7, -1.1, 1.25]], 80, 0.62, r, 1); }, 7, 0.06),
        bush: () => leafy((p, r) => { p.canopy([[0, 0.62, 0, 0.66], [0.55, 0.45, 0.2, 0.5], [-0.5, 0.48, 0.15, 0.52], [0.05, 0.42, -0.5, 0.48]], 40, 0.34, r, 0.5); }, 2, 0.05),
        rock0: () => ({ geo: rockGeo(3), size: 2, recv: true, mat: look({ vc: true, brush: 0.42 }) }), rock1: () => ({ geo: rockGeo(19), size: 2, recv: true, mat: look({ vc: true, brush: 0.42 }) }), rock2: () => ({ geo: rockGeo(41), size: 2, recv: true, mat: look({ vc: true, brush: 0.42 }) }),
        stump: () => { const s = new Shape(); s.add(cyl(0.33, 0.46, 0.62, 9), '#8a6242', 0, 0.3, 0, { shade: (x, y) => 0.8 + y * 0.4 }); s.add(cyl(0.29, 0.29, 0.03, 9), '#e2bd86', 0, 0.62, 0); s.add(cyl(0.15, 0.15, 0.034, 9), '#c99d66', 0, 0.622, 0); [0.4, 2.3, 4.2].forEach(a => s.add(box(0.5, 0.16, 0.18), '#77543b', Math.cos(a) * 0.45, 0.06, Math.sin(a) * 0.45, { ry: -a, rz: -0.25 })); return { geo: s.geo(), size: 1, recv: true, mat: look({ vc: true, brush: 0.4 }) }; },
        flower: () => { const p = new Plant(), up = [0, 1, 0], st = [0.36, 0.6, 0.27]; for (const a of [0, 1.57]) { const c = Math.cos(a) * 0.016, s = Math.sin(a) * 0.016; [[-c, 0, -s], [c, 0, s], [0, 0.3, 0]].forEach(q => p.v(q, up, [0, 0], st, [q[1], 0])); } [[0.09, 0.1, 0.02], [-0.08, 0.14, -0.03]].forEach(q => { p.v([0, 0.03, 0], up, [0, 0], st, [0, 0]); p.v([q[0], q[1], q[2] - 0.03], up, [0, 0], st, [0.1, 0]); p.v([q[0], q[1], q[2] + 0.03], up, [0, 0], st, [0.1, 0]); });
            for (let i = 0; i < 5; i++) { const a = i * 1.2566, q = (b, d, h) => [Math.cos(a + b) * d, 0.3 + h, Math.sin(a + b) * d], A = [0, 0.3, 0], B = q(-0.46, 0.125, 0.022), D = q(0.46, 0.125, 0.022); [[A, 0.82], [B, 1.04], [D, 1.04]].forEach(([v, f]) => p.v(v, up, [0, 0], [f, f, f], [0.3, 1])); } for (let i = 0; i < 4; i++) { const a = i * 1.57; [[0, 0.34, 0], [Math.cos(a) * 0.032, 0.315, Math.sin(a) * 0.032], [Math.cos(a + 1.57) * 0.032, 0.315, Math.sin(a + 1.57) * 0.032]].forEach(v => p.v(v, up, [0, 0], [1, 0.85, 0.35], [0.3, 0])); }
            return { geo: p.geo(), size: 1, cast: false, recv: true, mat: look({ vc: true, double: true, wind: 0.22, push: true, brush: 0, shrink: [21, 30] }) }; },
        reed: () => { const p = new Plant(), r = seeded(4), up = [0, 1, 0]; for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = r() * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.9 + r() * 0.8, l = 0.16 + r() * 0.2; [[x - 0.03, 0, z], [x + 0.03, 0, z], [x + Math.cos(a) * l, h, z + Math.sin(a) * l]].forEach((q, j) => p.v(q, up, [0, 0], j === 2 ? [0.72, 0.84, 0.42] : [0.3, 0.52, 0.34], [q[1] * 0.6, 0])); if (i < 3) { const X = x + Math.cos(a) * l, Z = z + Math.sin(a) * l; [[X - 0.035, h - 0.05, Z], [X + 0.035, h - 0.05, Z], [X, h + 0.28, Z]].forEach(q => p.v(q, up, [0, 0], [0.62, 0.4, 0.24], [h * 0.6, 0])); } } return { geo: p.geo(), size: 2, cast: false, recv: true, mat: look({ vc: true, double: true, wind: 0.12, brush: 0.05 }) }; }
    };

    // ---------------------------------------------------------------- cỏ
    let bladeK = null;
    function bladeKind() {
        if (bladeK) return bladeK; const p = new Plant(), r = seeded(71), up = [0, 1, 0];
        for (let i = 0; i < 5; i++) { const a = i * 1.35 + r(), d = 0.05 + r() * 0.17, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.3 + r() * 0.3, w = 0.03 + r() * 0.014, c = Math.cos(a + 1.4) * w, s = Math.sin(a + 1.4) * w, l = 0.05 + r() * 0.13, lx = Math.cos(a) * l, lz = Math.sin(a) * l, lo = [0.66, 0.72, 0.62], mi = [0.96, 1, 0.84], hi = [1.34, 1.3, 0.96];
            const A = [[x - c, 0, z - s], lo], B = [[x + c, 0, z + s], lo], C = [[x - c * 0.7 + lx * 0.35, h * 0.55, z - s * 0.7 + lz * 0.35], mi], D = [[x + c * 0.7 + lx * 0.35, h * 0.55, z + s * 0.7 + lz * 0.35], mi], E = [[x + lx, h, z + lz], hi]; [A, B, C, B, D, C, C, D, E].forEach(([q, k]) => p.v(q, up, [0, 0], k, [q[1] * 1.6, 1])); }
        return (bladeK = { geo: p.geo(), mat: look({ vc: true, double: true, wind: 0.1, push: true, brush: 0, shrink: [LOOK.blades.fadeFrom, LOOK.blades.fadeTo] }) });
    }
    // spot(r) trả về [x, y, z, màu, cao] hoặc null. Một mảng cỏ = 1 lệnh vẽ.
    function grassPatch(scene, n, spot, r, mid, rad) {
        const K = bladeKind(), L = []; for (let i = 0; i < n; i++) { const q = spot(r); if (q) L.push(q); } if (!L.length) return;
        const m = new THREE.InstancedMesh(shareGeo(K.geo, new THREE.Sphere(mid, rad)), K.mat, L.length), o = new THREE.Object3D(); L.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(0, r() * 6.28, 0); const s = 0.85 + r() * 0.5; o.scale.set(s, s * (q[4] || 1), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, q[3]); });
        m.castShadow = false; m.receiveShadow = true; m.raycast = function () {}; m.name = 'look_grass'; scene.add(m); S.grass.push([m, mid, LOOK.blades.fadeTo + rad * 0.62, rad]);
    }
    function meadow(scene) {
        const B = LOOK.blades, r = seeded(777), lim = 49, c = B.cell;
        const tw = window.ALPHA_REGION ? window.ALPHA_REGION.tower : { x: 1e9, z: 0 };
        const solid = (x, z) => (typeof CLIMB_WALL_CONFIGS !== 'undefined') && CLIMB_WALL_CONFIGS.some(([X, Y, Z, w, h, d]) => Math.abs(x - X) < w / 2 && Math.abs(z - Z) < d / 2) || Math.max(Math.abs(x - tw.x), Math.abs(z - tw.z)) < 3;
        for (let gx = -50; gx < 50; gx += c) for (let gz = -50; gz < 50; gz += c) {
            grassPatch(scene, B.perCell, q => {
                const x = gx + q() * c, z = gz + q() * c, h = getTerrainHeight(x, z), k = new THREE.Color(); if (Math.abs(x) > lim || Math.abs(z) > lim || solid(x, z)) return null;
                const d = dirtAt(x, z), s = sandAt(x, z); if (d > 0.3 + q() * 0.25 || s > 0.3 + q() * 0.2 || h < -0.45) return null;
                if (Math.hypot(getTerrainHeight(x + 0.5, z) - getTerrainHeight(x - 0.5, z), getTerrainHeight(x, z + 0.5) - getTerrainHeight(x, z - 0.5)) > 0.5) return null;
                const lush = Math.sin(x * 0.31 + 1.7) * Math.sin(z * 0.27) * 0.5 + 0.5; if (q() > 0.55 + lush * 0.45) return null;
                grassTint(x, z, k); k.multiplyScalar(0.94 + q() * 0.14); return [x, h - 0.02, z, k, 0.75 + lush * 0.6 - d * 0.5];
            }, r, new THREE.Vector3(gx + c / 2, 0.5, gz + c / 2), c);
        }
    }

    // ---------------------------------------------------------------- nước
    function water(scene, x, y, z, R) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(R, 56), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: U.t, n: { value: noiseTex() }, R: { value: R }, c: { value: new THREE.Vector2(x, z) }, f: { value: col(LOOK.fog) }, sun: { value: new THREE.Vector3(...LOOK.sun.dir).normalize() }, lo: { value: col('#8fe3d2') }, hi: { value: col('#2f8fcf') }, sky: { value: col('#bfe6fa') } },
            vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
            fragmentShader: `varying vec3 w; uniform float t, R; uniform vec2 c; uniform vec3 f, sun, lo, hi, sky; uniform sampler2D n;
                void main(){ float e = length(w.xz - c) / R; vec2 p = w.xz; float a = texture2D(n, p * 0.07 + vec2(t * 0.012, t * 0.007)).r, b = texture2D(n, p * 0.11 - vec2(t * 0.016, -t * 0.01)).r, g = texture2D(n, p * 0.35 + vec2(-t * 0.03, t * 0.02)).g;
                    vec3 N = normalize(vec3((a - b) * 0.55 + (g - 0.5) * 0.1, 1.0, (a + b - 1.0) * 0.4)), V = normalize(cameraPosition - w); float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
                    vec3 m = mix(hi, lo, smoothstep(0.45, 1.0, e + (a - 0.5) * 0.12)); m = mix(m, sky, clamp(fr * 0.75, 0.0, 0.7));
                    float line = 1.0 - smoothstep(0.0, 0.035, abs(a - b)); m += line * 0.13 * (0.35 + e);                                       // vân nước
                    float foam = smoothstep(0.93, 0.985, e + (g - 0.5) * 0.1 + sin(t * 0.8 + a * 9.0) * 0.012); m = mix(m, vec3(1.0), foam * 0.8);
                    float sp = pow(max(dot(reflect(-sun, N), V), 0.0), 120.0); m += vec3(1.0, 0.96, 0.82) * sp * 0.9 + step(0.965, g) * step(0.62, a) * 0.3;
                    float d = length(cameraPosition - w); m = mix(m, f, 1.0 - exp(-d * d * ${(LOOK.fogDensity ** 2).toFixed(8)})); gl_FragColor = vec4(m, mix(0.9, 0.66, smoothstep(0.5, 1.0, e)) + foam * 0.25); }` }));
        m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 1; m.raycast = function () {}; m.name = 'look_water'; scene.add(m); return m;
    }
    function lakeside(scene, L, y) {
        const r = seeded(33), s = new Shape(); for (let i = 0; i < 46; i++) { const a = r() * 6.28; if (Math.abs(((a - (-0.9) + 9.42) % 6.28) - 3.14) < 0.5) continue; const d = L.radius * (0.95 + r() * 0.13), x = L.x + Math.cos(a) * d, z = L.z + Math.sin(a) * d; if (Math.abs(x) < 49 && Math.abs(z) < 49) plant('reed', x, getTerrainHeight(x, z) - 0.1, z, r() * 6, 0.8 + r() * 0.5); }
        for (let i = 0; i < 20; i++) { const a = r() * 6.28, d = L.radius * (0.5 + r() * 0.34), k = 0.22 + r() * 0.2, x = L.x + Math.cos(a) * d, z = L.z + Math.sin(a) * d; s.add(new THREE.CylinderGeometry(k, k, 0.03, 9, 1, false, 0.3, 5.6), i % 3 ? '#5fae62' : '#78c26c', x, y + 0.03, z, { ry: r() * 6 }); if (i % 4 === 0) for (let j = 0; j < 6; j++) { const b = j * 1.05; s.add(new THREE.OctahedronGeometry(0.09, 0), j % 2 ? '#ffd9ea' : '#ffb3d1', x + Math.cos(b) * 0.1, y + 0.11, z + Math.sin(b) * 0.1, { s: [0.5, 1.2, 1], ry: -b, rz: -0.6 }); } }
        for (let i = 0; i < 9; i++) { const a = r() * 6.28, x = L.x + Math.cos(a) * L.radius * 1.02, z = L.z + Math.sin(a) * L.radius * 1.02; if (Math.abs(x) < 49 && Math.abs(z) < 49) plant('rock' + i % 3, x, getTerrainHeight(x, z), z, r() * 6, 0.4 + r() * 0.5); }
        const m = s.mesh(); m.raycast = function () {}; m.castShadow = false; scene.add(m);
    }

    // ---------------------------------------------------------------- công trình
    let brickT = null;
    function brickTex() {
        return brickT || (brickT = canvasTex(256, 256, (x, w) => { const r = seeded(21); x.fillStyle = '#6f6a72'; x.fillRect(0, 0, w, w); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const o = j % 2 ? 32 : 0, v = Math.round(206 + r() * 44), a = i * 64 + o + 2, b = j * 32 + 2; for (const q of [0, 256]) { const g = x.createLinearGradient(0, b, 0, b + 28); g.addColorStop(0, `rgb(${v + 5},${v + 3},${v - 2})`); g.addColorStop(1, `rgb(${v - 30},${v - 32},${v - 28})`); x.fillStyle = g; x.beginPath(); x.moveTo(a + q + 4, b); x.lineTo(a + q + 57, b); x.lineTo(a + q + 60, b + 4); x.lineTo(a + q + 60, b + 25); x.lineTo(a + q + 56, b + 28); x.lineTo(a + q + 3, b + 28); x.lineTo(a + q, b + 24); x.lineTo(a + q, b + 4); x.fill(); } } }), brickT.wrapS = brickT.wrapT = THREE.RepeatWrapping, brickT);
    }
    function brickBox(w, h, d, m) { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, k = m || 2.4, D = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < u.count; i++) { const f = D[i >> 2]; u.setXY(i, u.getX(i) * f[0] / k, u.getY(i) * f[1] / k); } return g; }
    const bricks = color => look({ color, map: brickTex(), brush: 0.3 });
    // Dây leo: thẻ lá mọc dày ở chân tường, thưa dần lên trên. spots: [x, y, z, hướng mặt tường].
    function ivy(parent, spots, seed) {
        const p = new Plant(), r = seeded(seed), g = [col('#5f9a48'), col('#7cb350'), col('#4c8644')];
        spots.forEach(([x, y, z, ry], i) => { const k = 0.34 + r() * 0.2, t = r() * 6.28, c = Math.cos(ry), s = Math.sin(ry), q = g[i % 3], P = (u, v) => { const a = (u * Math.cos(t) - v * Math.sin(t)) * k, b = (u * Math.sin(t) + v * Math.cos(t)) * k, o = 0.03 + (u + 1) * 0.05; return [[x + c * a + s * o, y + b, z - s * a + c * o], [s * 0.9, 0.35, c * 0.9], [(u + 1) * 0.25, (v + 1) * 0.5], [q.r, q.g, q.b], [0.05, 0]]; }, A = P(-1, -1), B = P(1, -1), C = P(-1, 1), D = P(1, 1); [A, B, C, B, D, C].forEach(e => p.v(...e)); });
        const m = new THREE.Mesh(p.geo(), look({ vc: true, map: leafTex(), alphaTest: 0.5, double: true, wind: 0.08, brush: 0 })); m.receiveShadow = true; m.raycast = function () {}; m.name = 'look_ivy'; parent.add(m); return m;
    }
    const FLAG = {};
    function flag(parent, x, y, z, w, h, color, ry) {
        const map = FLAG[color] || (FLAG[color] = canvasTex(128, 320, (c, W, H) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, H * 0.86); c.lineTo(W / 2, H); c.lineTo(0, H * 0.86); c.closePath(); c.fill(); c.strokeStyle = '#f0cf86'; c.lineWidth = 7; c.beginPath(); c.moveTo(10, 0); c.lineTo(10, H * 0.845); c.lineTo(W / 2, H * 0.965); c.lineTo(W - 10, H * 0.845); c.lineTo(W - 10, 0); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(W / 2, 74); c.lineTo(W * 0.78, 126); c.lineTo(W / 2, 200); c.lineTo(W * 0.22, 126); c.closePath(); c.stroke(); }));
        const g = new THREE.PlaneGeometry(w, h, 3, 9), n = g.attributes.position.count, l = new Float32Array(n * 2); g.translate(0, -h / 2, 0); for (let i = 0; i < n; i++) l[i * 2] = Math.pow(-g.attributes.position.getY(i) / h, 1.3); g.setAttribute('aL', new THREE.BufferAttribute(l, 2));
        const m = new THREE.Mesh(g, look({ map, alphaTest: 0.4, double: true, wind: 0.34, brush: 0.08, emissive: '#3a342c' })); m.position.set(x, y, z); m.rotation.y = ry || 0; m.castShadow = true; m.raycast = function () {}; parent.add(m); return m;
    }
    // Phải đúng Math.PI * 2: lớn hơn một chút là three.js hiểu thành cung gần bằng 0 và vòng đá biến mất.
    function ringGeo(R, r, depth, bevel) { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, r, 0, Math.PI * 2, true); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 40 }); g.translate(0, 0, -depth / 2); return g; }
    function pinwheel(parent, x, y, z, k, speed) { const s = new Shape(), b = new THREE.Shape(); b.moveTo(0, 0); b.lineTo(0.2, 0.3); b.lineTo(0.13, 0.92); b.lineTo(-0.07, 0.62); b.closePath(); for (let i = 0; i < 8; i++) s.add(new THREE.ExtrudeGeometry(b, { depth: 0.05, bevelEnabled: false }), i % 2 ? '#d9ac58' : '#f1ecdf', 0, 0, 0, { rz: i * Math.PI / 4 }); s.add(new THREE.SphereGeometry(0.13, 10, 6), '#d9ac58', 0, 0, 0.06); const m = s.mesh({ double: true }); m.position.set(x, y, z); m.scale.setScalar(k); m.raycast = function () {}; parent.add(m); S.spins.push([m, speed]); return m; }
    // Cổng Gió thật trong thế giới, cùng dáng với cổng ở màn mở đầu nhưng đã mở: bước qua vòng là tới cột gió.
    function windGate(parent, x, y, z) {
        const s = new Shape(), cy = 3.0, st = '#aeb0bd', dk = '#7c7e90', gd = '#d9ac58', lit = (a, b) => 0.86 + 0.16 * clamp01((b + 4) / 8);
        s.add(ringGeo(4.25, 3.62, 0.72, 0.09), st, 0, 0, 0, { shade: lit }); s.add(ringGeo(3.68, 3.48, 0.94, 0.02), gd, 0, 0, 0); s.add(ringGeo(4.0, 3.92, 0.95, 0), gd, 0, 0, 0);
        for (let i = 0; i < 18; i++) { const a = (i + 0.5) * Math.PI / 9; s.add(box(0.44, 0.38, 0.92), dk, Math.cos(a) * 4.25, Math.sin(a) * 4.25, 0, { rz: a - Math.PI / 2 }); if (i % 2) s.add(new THREE.OctahedronGeometry(0.13, 0), gd, Math.cos(a) * 4.3, Math.sin(a) * 4.3, 0.5, { s: [1, 1.5, 1], rz: a - Math.PI / 2 }); }
        const w = new THREE.Shape(), o = [], q = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = -0.7 + t * 1.9, R = 4.95 + t * t * 1.25, b = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.34 + 0.02; o.push([Math.cos(a) * (R + b), Math.sin(a) * (R + b)]); q.unshift([Math.cos(a) * (R - b * 0.5), Math.sin(a) * (R - b * 0.5)]); } o.concat(q).forEach((p, i) => i ? w.lineTo(p[0], p[1]) : w.moveTo(p[0], p[1])); w.closePath();
        for (const k of [1, -1]) { const g = new THREE.ExtrudeGeometry(w, { depth: 0.28, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }); g.translate(0, 0, -0.14); s.add(g, st, 0, 0, 0, { s: [k, 1, 1], shade: lit }); }
        s.add(cyl(0.12, 0.2, 1, 8), dk, 0, 4.6, 0); for (const k of [-1, 1]) { s.add(box(1.1, 2.1, 1.7), st, k * 3.15, -cy + 0.55, 0, { shade: lit }); s.add(box(1.3, 0.28, 1.9), gd, k * 3.15, -cy + 1.66, 0); s.add(cone(0.72, 0.8, 4), dk, k * 3.15, -cy + 2.2, 0, { ry: Math.PI / 4 }); }
        const m = s.mesh(); m.position.set(x, y + cy, z); parent.add(m); pinwheel(parent, x, y + cy + 5.5, z + 0.12, 1.15, 0.8); flag(parent, x - 5.6, y + 4.4, z, 0.9, 2.7, '#2c8a8f'); flag(parent, x + 5.6, y + 4.4, z, 0.9, 2.7, '#b8503f');
        const p = new Shape(); for (const k of [-1, 1]) { p.add(cyl(0.09, 0.13, 4.8, 7), '#8a6242', x + k * 5.6, y + 2.3, z - 0.06); p.add(box(1.15, 0.1, 0.1), gd, x + k * 5.6, y + 4.42, z - 0.02); p.add(new THREE.OctahedronGeometry(0.16, 0), gd, x + k * 5.6, y + 4.86, z - 0.06); } parent.add(p.mesh());
    }

    // Vật nhặt được: hình đúng với tên, kèm một đốm sáng nhỏ để từ xa vẫn nhận ra. base = khoảng từ tâm vật tới mặt đất.
    const ITEM = {
        sweet_flower: { base: 0.28, build(s) { s.add(cyl(0.02, 0.028, 0.34, 5), '#5f9f45', 0, 0.16, 0); [0.5, 3.4].forEach(a => s.add(new THREE.OctahedronGeometry(0.12, 0), '#4f8f4a', Math.cos(a) * 0.1, 0.09, Math.sin(a) * 0.1, { s: [1.3, 0.16, 0.6], ry: -a, rz: 0.4 })); for (let i = 0; i < 6; i++) { const a = i * 1.047; s.add(new THREE.OctahedronGeometry(0.11, 0), i % 2 ? '#ff6fa8' : '#ff9cc6', Math.cos(a) * 0.14, 0.38, Math.sin(a) * 0.14, { s: [1.5, 0.36, 0.9], ry: -a, rz: 0.35 }); } s.add(new THREE.IcosahedronGeometry(0.085, 0), '#ffe08a', 0, 0.43, 0); } },
        mushroom: { base: 0.12, build(s) { [[0, 0, 1], [0.17, 0.08, 0.66], [-0.13, 0.12, 0.52]].forEach(([x, z, k]) => { s.add(cyl(0.05 * k, 0.07 * k, 0.2 * k, 7), '#f3e6cf', x, 0.1 * k, z); s.add(new THREE.SphereGeometry(0.17 * k, 9, 5, 0, 6.2832, 0, 1.6), '#d9694a', x, 0.17 * k, z, { s: [1, 0.78, 1] }); s.add(new THREE.OctahedronGeometry(0.035 * k, 0), '#fff3df', x + 0.06 * k, 0.28 * k, z + 0.07 * k); s.add(new THREE.OctahedronGeometry(0.03 * k, 0), '#fff3df', x - 0.08 * k, 0.26 * k, z + 0.03 * k); }); } },
        berry: { base: 0.35, build(s) { const r = seeded(6); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.07 + (i % 3) * 0.07; s.add(new THREE.OctahedronGeometry(0.15, 0), i % 2 ? '#2f7350' : '#3f8a58', Math.cos(a) * d, 0.1 + (i % 4) * 0.075, Math.sin(a) * d, { s: [1.3, 0.42, 0.8], ry: -a, rz: 0.5 - r() * 0.4 }); } for (let i = 0; i < 9; i++) { const a = i * 2.1, d = 0.24 - (i > 6 ? 0.14 : 0); s.add(new THREE.IcosahedronGeometry(0.085, 0), i % 3 ? '#d4204f' : '#ff5a7f', Math.cos(a) * d, 0.18 + (i % 3) * 0.1 + (i > 6 ? 0.14 : 0), Math.sin(a) * d); } } },
        apple: { base: 0.13, glow: false, build(s) { s.add(new THREE.SphereGeometry(0.15, 9, 7), '#dd3b35', 0, 0.13, 0, { s: [1, 0.92, 1], shade: (x, y) => 0.78 + y * 1.5 }); s.add(cyl(0.012, 0.014, 0.09, 4), '#6b4a2f', 0.01, 0.3, 0, { rz: -0.2 }); s.add(new THREE.OctahedronGeometry(0.06, 0), '#76b84f', 0.06, 0.31, 0, { s: [1.2, 0.2, 0.6], rz: 0.3 }); } },
        other: { base: 0.22, build(s) { s.add(new THREE.OctahedronGeometry(0.17, 0), '#8ff0c0', 0, 0.24, 0, { s: [1, 1.35, 1] }); } }
    }, itemGeo = {};
    // Đốm sáng bốn cánh trên vật nhặt được: nhìn từ xa biết ngay là đồ nhặt, không lẫn với hoa cỏ trang trí.
    let sparkM = null;
    function sparkMat() {
        if (sparkM) return sparkM; const t = canvasTex(64, 64, (x, w) => { const c = w / 2, g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, 'rgba(255,244,190,.95)'); g.addColorStop(0.22, 'rgba(255,226,130,.5)'); g.addColorStop(1, 'rgba(255,214,110,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); x.fillStyle = '#fffbe6'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 4 : 25; x[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * r, c + Math.sin(a) * r); } x.closePath(); x.fill(); });
        sparkM = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }); sparkM.dispose = function () {}; return sparkM;
    }
    function item(id) {
        const D = ITEM[id] || ITEM.other, k = ITEM[id] ? id : 'other'; if (!itemGeo[k]) { const s = new Shape(); D.build(s); itemGeo[k] = s.geo(); itemGeo[k].translate(0, -D.base, 0); itemGeo[k].dispose = function () {}; }
        const m = new THREE.Mesh(itemGeo[k], look({ vc: true, brush: 0.16, emissive: k === 'other' ? '#2b8f63' : '#2a241c' }));
        if (D.glow !== false) { const q = new THREE.Sprite(sparkMat()); q.geometry.dispose = function () {}; q.position.y = 0.66 - D.base; q.scale.setScalar(0.62); q.raycast = function () {}; m.add(q); }
        return m;
    }

    // ---------------------------------------------------------------- vòng lặp
    function update(dt) {
        if (!S.ready) return; U.t.value += dt; const p = window.player.position, cam = window.camera, L = LOOK.sun;
        U.pl.value.set(p.x, p.y - window.player.height / 2, p.z); U.near.value = cam.position.distanceTo(p); window.renderer.getDrawingBufferSize(U.res.value);
        // Nhảy theo từng ô bóng thay vì trượt liên tục, nếu không mép bóng sẽ rung khi chạy.
        const k = L.range * 2 / L.map * 8, fx = Math.round(p.x / k) * k, fy = Math.round(p.y / k) * k, fz = Math.round(p.z / k) * k; S.sun.target.position.set(fx, fy, fz); S.sun.position.set(fx + L.dir[0], fy + L.dir[1], fz + L.dir[2]); S.sun.target.updateMatrixWorld();
        S.sky.position.copy(cam.position); S.clouds.wait -= dt; if (S.clouds.wait <= 0) { S.clouds.wait = 0.4; sortClouds(cam.position.x, cam.position.y, cam.position.z); }
        S.wait -= dt; if (S.wait <= 0) { S.wait = 0.25; S.cells.forEach(c => {       // cây, đá, hoa: bóng chỉ tính ở gần, xa thì bớt lá hoặc ẩn
            const d = Math.hypot(c.mid.x - p.x, c.mid.y - p.y, c.mid.z - p.z) - c.rad; c.m.castShadow = c.cast && d < L.range; if (LOOK.hide[c.kind]) c.m.visible = d < LOOK.hide[c.kind]; c.now = d > LOOK.lodFrom ? c.far : c.full; });
            S.tiles.forEach(q => { const d = Math.hypot(q.mid.x - p.x, q.mid.z - p.z) - q.rad; if (d > LOOK.groundFrom) q.geo.setDrawRange(q.full, q.thin); else q.geo.setDrawRange(0, q.full); }); }
        S.grass.forEach(g => { const d = Math.hypot(g[1].x - p.x, g[1].z - p.z); g[0].visible = d < g[2] && Math.abs(g[1].y - p.y) < 30; const e = d - g[3] * 0.7; g[0].geometry.setDrawRange(0, e > LOOK.blades.near[1] ? 18 : e > LOOK.blades.near[0] ? 27 : 45); });
        S.spins.forEach(a => { a[0].rotation.z -= dt * a[1]; });
    }
    window.WorldLook = { aimTargets: S.aim, ivy, dirtAt, tileRange: m => S.tiles.find(t => t.mesh === m),
        CONFIG: LOOK, look, paint, Shape, rockBox, paintCloud, canvasTex, atmosphere, ground, groundTiles, cliffs, farIsles, plant, flush, grassPatch, meadow, grassTint, water, lakeside, bricks, brickBox, flag, pinwheel, windGate, item, seeded, update,
        ready() { S.ready = true; }, get sun() { return S.sun; }, get time() { return U.t; }
    };
})();

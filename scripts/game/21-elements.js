// ============================================================
// Bản 1.2 (vòng 6) — NGUYÊN TỐ VÀ PHẢN ỨNG
// ============================================================
// Ba bảng dữ liệu ở đầu file quyết định mọi thứ:
//   ELEMENTS       mỗi dòng một nguyên tố (tên, màu, có bám lên quái hay không, hình biểu tượng)
//   REACTIONS      mỗi dòng một phản ứng: cặp nào kích hoạt, thuộc kiểu nào, con số bao nhiêu
//   ELEMENT_HITS   loại đòn nào mang nguyên tố (theo loại vũ khí, không theo từng nhân vật)
// Thêm nguyên tố hay phản ứng mới = thêm dòng. Chỉ khi phản ứng có TÁC DỤNG hoàn toàn mới thì mới thêm một hàm vào
// REACTION_KINDS. Không viết code riêng cho một nhân vật hay một nguyên tố.
//
// Luật theo KQM TCL (library.keqingmains.com), mục Elemental Gauge Theory và Transformative Reactions:
//   - Đòn mang G đơn vị để lại 0,8 x G trên quái, tan hết sau 2,5 x G + 7 giây; tốc độ tan theo lần bám đầu tiên.
//   - Đòn kích hoạt phản ứng ăn bớt nguyên tố đang bám và KHÔNG để lại nguyên tố của mình (trừ Điện Cảm: cả hai cùng bám).
//   - Nhịp bám: cùng một nguồn đòn lên cùng một quái chỉ bám lại sau 2,5 giây hoặc sau 3 đòn.
//   - Sát thương phản ứng (trừ Bốc Hơi) tính theo cấp người kích hoạt, bỏ qua phòng thủ của quái.
//
// Luồng: takeDamage của Enemy / Slime / FieldEnemy được bọc MỘT lần ở cuối file. Trước khi trừ máu: bám nguyên tố, tính Bốc Hơi.
// Sau khi trừ máu: nổ, giật, lan. Đòn mang nguyên tố hay không do withDamageSource(impact, nhân vật, loại đòn) ghi vào impact.element.
// Sát thương do phản ứng KHÔNG tính là damage event (không sinh hạt năng lượng, không kích Coordinated Attack).
(function () {
    'use strict';

    // ambient: quái đang dính nguyên tố trông thế nào; fx (ở REACTIONS): phản ứng nổ ra trông thế nào. Cả hai vẽ ở 22-element-vfx.js.
    const ELEMENTS = window.ELEMENTS = {
        Hydro:   { name: 'Thủy', vfx: 'hydro',   sticks: true,  fill: '#a5f3fc', stroke: '#155e75', glow: '#38d5f5', icon: 'drop', ambient: 'drip' },
        Pyro:    { name: 'Hỏa',  vfx: 'pyro',    sticks: true,  fill: '#fdba74', stroke: '#7c2d12', glow: '#ff8a3c', icon: 'flame', ambient: 'burn' },
        Electro: { name: 'Lôi',  vfx: 'electro', sticks: true,  fill: '#e0c3ff', stroke: '#4c1d95', glow: '#b47bff', icon: 'bolt', ambient: 'spark' },
        Anemo:   { name: 'Phong', vfx: 'anemo',  sticks: false, fill: '#99f6e4', stroke: '#115e59', glow: '#3fe0c5', icon: 'swirl' }
    };

    // kind: tên hàm trong REACTION_KINDS. pairs: đòn `trigger` đánh vào quái đang dính `aura`; `consume` = mỗi đơn vị của đòn
    // ăn bao nhiêu đơn vị đang bám. mult: hệ số phản ứng. limit: một quái nhận tối đa `hits` lần trong `window` giây
    // (Điện Cảm không có giới hạn này thì gom quái ướt lại là sát thương tăng theo bình phương).
    const REACTIONS = window.REACTIONS = {
        vaporize: {
            name: 'Bốc Hơi', kind: 'amplify', fx: 'steam', fill: '#fde1b0', stroke: '#9a3412',
            pairs: [{ trigger: 'Hydro', aura: 'Pyro', consume: 2, mult: 2 }, { trigger: 'Pyro', aura: 'Hydro', consume: 0.5, mult: 1.5 }]
        },
        overloaded: {
            name: 'Quá Tải', kind: 'blast', fx: 'plasma', fill: '#ffb3c1', stroke: '#9f1239', mult: 2.75, damageAs: 'Pyro',
            radius: 5, impact: 'launch',
            limit: { hits: 1, window: 0.5 },
            // Luôn hất văng ở mức cao nhất, mạnh hơn mọi đòn vũ khí; quái nặng vẫn văng ít nhất 65%.
            force: { level: 'launch', knockback: 1.25, minWeight: 0.65 },
            pairs: [{ trigger: 'Pyro', aura: 'Electro', consume: 1 }, { trigger: 'Electro', aura: 'Pyro', consume: 1 }]
        },
        electroCharged: {
            name: 'Điện Cảm', kind: 'shock', fx: 'pulse', flash: 0.04, fill: '#d6bcff', stroke: '#4338ca', mult: 0.65, damageAs: 'Electro',
            // Genshin: mỗi giây một nhịp hệ số 2, thường được 2 nhịp. Ở đây chia thành khoảng 6 nhịp nhỏ, tổng tương đương, để thành giật liên tục.
            push: false,                    // giật tại chỗ: không đẩy, cũng không làm khựng quái đang bị hất văng
            interval: 0.4, minGap: 0.3, drain: 0.1, chainAura: 'Hydro', chainRadius: 4.5, limit: { hits: 1, window: 0.3 },
            pairs: [{ trigger: 'Electro', aura: 'Hydro', coexist: true }, { trigger: 'Hydro', aura: 'Electro', coexist: true }]
        },
        swirl: {
            name: 'Khuếch Tán', kind: 'spread', fx: 'vortex', fill: '#a7f3d0', stroke: '#065f46', mult: 0.6, radius: 5, gauge: 1,
            limitPerAura: true, dryAuras: ['Hydro'],        // giới hạn tính riêng từng nguyên tố; Thủy lan ra chỉ làm ướt, không gây sát thương
            limit: { hits: 2, window: 0.5 },
            pairs: [{ trigger: 'Anemo', aura: 'Pyro', consume: 0.5, shared: true }, { trigger: 'Anemo', aura: 'Hydro', consume: 0.5, shared: true }, { trigger: 'Anemo', aura: 'Electro', consume: 0.5, shared: true }]
        }
    };

    // Số đơn vị nguyên tố của từng loại đòn. Mặc định: chém, bắn thường là vật lý; kỹ năng và Nộ mang nguyên tố của nhân vật.
    // Pháp khí thì đòn nào cũng mang nguyên tố. Nhân vật có thể khai `elementHits` trong roster để đổi riêng từng loại.
    const ELEMENT_HITS = window.ELEMENT_HITS = {
        base: { normal: 0, charged: 0, plunge: 0, skill: 1, burst: 1, burstState: 1 },
        byWeapon: { catalyst: { normal: 1, charged: 1, plunge: 1 } }
    };

    const ELEMENT_CONFIG = window.ELEMENT_CONFIG = {
        auraTax: 0.8,
        duration: g => 2.5 * g + 7,
        icd: { hits: 3, time: 2.5 },
        // Hệ số theo cấp (KQM TCL) — cấp nằm giữa hai mốc thì nội suy.
        levelTable: [[1, 17.17], [10, 34.14], [20, 80.58], [30, 136.29], [40, 207.38], [50, 323.6], [60, 492.88], [70, 765.64], [80, 1077.44], [90, 1446.85]],
        // Núm cân bằng chung cho Quá Tải, Điện Cảm, Khuếch Tán. 1 = đúng Genshin. Ở cấp 1, Genshin để một phát Quá Tải gần đủ
        // hạ một slime nhỏ; để 0,5 cho trận đấu hiện tại (máu quái giữ nguyên) không kết thúc quá nhanh.
        reactionScale: 0.5,
        throwTime: 0.65,                // s — bị Quá Tải hất thì trong lúc này đòn yếu hơn không đổi được hướng bay
        label: { gap: 0.7, above: 0.85, mergeTime: 0.35, mergeDist: 5, top: 0.34, row: 0.15 },   // top: chữ không lên cao hơn mức này trên màn hình (1 = mép trên, 0 = giữa), chỗ đó là HUD; row: hai phản ứng cùng lúc thì xếp hàng dưới nhau
        icon: { size: 0.44, above: 0.34, gap: 0.5, blinkBelow: 2, refDistance: 8, maxScale: 2.1 }
    };

    // ------------------------------------------------------------------ trạng thái trên quái
    // enemy.elementState = { auras: { [id]: { gauge, rate } }, icd: { [khóa]: { n, t } }, limit: { [id]: [giờ...] }, shock: {...}, said: {} }
    let clock = 0;
    const stateOf = e => e.elementState || (e.elementState = { auras: {}, icd: {}, limit: {}, shock: {}, said: {} });
    const takesElements = e => !!e && !e.noElements && e.alive !== false;

    function applyAura(enemy, id, gauge) {
        if (!ELEMENTS[id] || !ELEMENTS[id].sticks || !(gauge > 0)) return;
        const A = stateOf(enemy).auras, g = gauge * ELEMENT_CONFIG.auraTax, cu = A[id];
        if (cu) cu.gauge = Math.max(cu.gauge, g); else A[id] = { gauge: g, rate: g / ELEMENT_CONFIG.duration(gauge) };
    }
    function drainAura(enemy, id, g) { const A = stateOf(enemy).auras; if (!A[id]) return; A[id].gauge -= g; if (A[id].gauge <= 1e-4) delete A[id]; }
    function getAuras(enemy) { const A = enemy && enemy.elementState ? enemy.elementState.auras : {}, out = {}; Object.keys(A).forEach(k => { out[k] = A[k].gauge; }); return out; }

    // Nhịp bám: đòn thứ 1, 4, 7... hoặc đòn đầu tiên sau 2,5 giây.
    function passesIcd(enemy, ap) {
        if (!ap.tag) return true;
        const I = stateOf(enemy).icd, c = I[ap.tag];
        if (!c || clock - c.t >= ELEMENT_CONFIG.icd.time) { I[ap.tag] = { t: clock, n: 1 }; return true; }
        c.n++; return (c.n - 1) % ELEMENT_CONFIG.icd.hits === 0;
    }
    function passesLimit(enemy, id, key) {
        const L = REACTIONS[id].limit; if (!L) return true;
        const S = stateOf(enemy).limit, k = key || id, a = (S[k] || []).filter(t => clock - t < L.window - 1e-6);
        S[k] = a; if (a.length >= L.hits) return false; a.push(clock); return true;
    }

    // ------------------------------------------------------------------ đòn nào mang nguyên tố
    const rosterOf = c => { const R = window.CHARACTER_ROSTER || {}; return (c && c.id && (R[c.id] || Object.values(R).find(r => r && r.id === c.id))) || c; };
    function forHit(character, kind, override) {
        const who = rosterOf(character); if (!who || !kind) return null;
        const tag = (who.id || '?') + ':' + kind;
        if (override && ELEMENTS[override]) return { id: override, gauge: 1, tag };
        if (!ELEMENTS[who.element]) return null;
        const W = ELEMENT_HITS.byWeapon[who.weaponType || (who.weapon && who.weapon.type)] || {}, own = who.elementHits || {};
        const gauge = own[kind] !== undefined ? own[kind] : W[kind] !== undefined ? W[kind] : (ELEMENT_HITS.base[kind] || 0);
        return gauge > 0 ? { id: who.element, gauge, tag } : null;
    }

    // ------------------------------------------------------------------ sát thương phản ứng
    function levelFactor(level) {
        const T = ELEMENT_CONFIG.levelTable, l = Math.max(1, Math.min(90, level || 1));
        for (let i = 1; i < T.length; i++) if (l <= T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (l - a[0]) / (b[0] - a[0]); }
        return T[T.length - 1][1];
    }
    function ownerLevel(id) {
        const P = window.partyState || [], m = P.find(x => x && x.id === id) || (window.Party && window.Party.getBenchedMember ? window.Party.getBenchedMember(id) : null);
        return (m && m.level) || (window.player && window.player.level) || 1;
    }
    function reactionDamage(id, owner) { return Math.max(1, Math.round(levelFactor(ownerLevel(owner)) * REACTIONS[id].mult * ELEMENT_CONFIG.reactionScale)); }

    let inside = null;      // quái đang ở giữa takeDamage: nơi gọi tự lo hiệu ứng chết cho nó
    function dealReaction(target, id, owner, dir, opts) {
        opts = opts || {}; if (!target.alive || !passesLimit(target, id, opts.limitKey)) return false;
        const R = REACTIONS[id], impact = {
            type: opts.impact || 'light', reaction: id, tint: opts.tint || R.damageAs,
            source: { sourceType: 'reaction', sourceCharacterId: owner, canTriggerReactiveEffects: false }
        };
        if (R.force) { impact.forceLevel = R.force.level; impact.knockback = R.force.knockback; impact.minWeight = R.force.minWeight; }
        if (R.push === false) impact.keepPush = true;
        if (opts.element) impact.element = { id: opts.element, gauge: R.gauge || 1, tag: null };
        // Coordinated Attack và hạt năng lượng đọc hai trường này ở khung sau: giữ nguyên như chưa có gì.
        const src = target.lastDamageSource, seq = target.damageEventSeq;
        target.takeDamage(reactionDamage(id, owner), dir, false, impact);
        if (R.flash !== undefined && target.flashTimer > R.flash) target.flashTimer = R.flash;     // giật liên tục mà nháy trắng cả người thì che mất tia điện
        target.lastDamageSource = src; target.damageEventSeq = seq;
        if (!target.alive && target !== inside && window.spawnDeathParticles) window.spawnDeathParticles(target.position);
        return true;
    }
    // Chỉ để nguyên tố chạm vào quái (có thể kéo theo phản ứng khác), không có đòn đánh nào đi kèm.
    function touch(target, id, gauge, owner, dir) {
        const r = before(target, 0, dir, { element: { id, gauge, tag: null }, source: { sourceType: 'reaction', sourceCharacterId: owner } }); if (!r) return;
        r.run.forEach(f => f()); if (!target.alive) clear(target);
    }
    function around(center, radius, skip) {
        return (window.enemies || []).filter(e => e !== skip && e.alive && takesElements(e) && Math.hypot(e.position.x - center.x, e.position.z - center.z) <= radius + (e.width || 1) / 2 && Math.abs(e.position.y - center.y) < 4);
    }
    const away = (from, to, alt) => { const d = new THREE.Vector3(to.x - from.x, 0, to.z - from.z); return d.lengthSq() > 1e-4 ? d.normalize() : (alt ? alt.clone().setY(0).normalize() : new THREE.Vector3(0, 0, 1)); };
    const FX_OF_KIND = { amplify: 'steam', blast: 'plasma', shock: 'pulse', spread: 'vortex' };       // phản ứng mới quên khai fx thì lấy theo kiểu
    const draw = (R, o) => { if (window.ElementFx) window.ElementFx.play(R.fx || FX_OF_KIND[R.kind], Object.assign({ radius: R.radius, damageAs: R.damageAs }, o)); };

    // Mỗi kiểu phản ứng một hàm. before(c): trước khi trừ máu, sửa c.amount. after(c): sau khi trừ máu.
    // c = { enemy, id, R, pair, owner, dir, amount, trigger, aura }
    const REACTION_KINDS = window.REACTION_KINDS = {
        // Khuếch đại chính đòn đánh.
        amplify: {
            before(c) { c.amount *= c.pair.mult; c.amplified = true; },
            after(c) { draw(c.R, { pos: c.enemy.position, enemy: c.enemy, trigger: c.trigger, aura: c.aura, strong: c.pair.mult >= 2 }); }
        },
        // Nổ một vùng quanh quái, hất văng.
        blast: {
            after(c) {
                const p = c.enemy.position.clone();
                draw(c.R, { pos: p, enemy: c.enemy, trigger: c.trigger, aura: c.aura });
                [c.enemy].concat(around(p, c.R.radius, c.enemy)).forEach(e => {
                    const d = e === c.enemy ? away(window.player.position, p, c.dir) : away(p, e.position, c.dir);
                    dealReaction(e, c.id, c.owner, d, { impact: c.R.impact });
                });
            }
        },
        // Hai nguyên tố cùng bám, giật theo nhịp cho tới khi một bên cạn (xem tickShocks).
        shock: {
            after(c) {
                const S = stateOf(c.enemy).shock, s = S[c.id] || (S[c.id] = { next: 0, last: -9 });
                s.owner = c.owner; if (clock - s.last >= c.R.minGap) s.next = Math.min(s.next, clock);
            }
        },
        // Gây sát thương theo nguyên tố đang bám và lan nguyên tố đó sang quái xung quanh.
        spread: {
            after(c) {
                const p = c.enemy.position.clone(), gan = around(p, c.R.radius, c.enemy); draw(c.R, { pos: p, enemy: c.enemy, trigger: c.trigger, aura: c.aura, targets: gan });
                const limitKey = c.R.limitPerAura ? c.id + ':' + c.aura : null, dry = (c.R.dryAuras || []).includes(c.aura);
                dealReaction(c.enemy, c.id, c.owner, c.dir, { tint: c.aura, limitKey });
                gan.forEach(e => {
                    const d = away(p, e.position, c.dir);
                    if (dry) { touch(e, c.aura, c.R.gauge || 1, c.owner, d); return; }
                    dealReaction(e, c.id, c.owner, d, { tint: c.aura, element: c.aura, limitKey });
                });
            }
        }
    };

    function tickShocks(enemy, S) {
        Object.keys(S.shock).forEach(id => {
            const s = S.shock[id], R = REACTIONS[id], [x, y] = [R.pairs[0].trigger, R.pairs[0].aura];
            if (!S.auras[x] || !S.auras[y]) { delete S.shock[id]; return; }
            if (clock < s.next) return;
            s.next = clock + R.interval; s.last = clock;
            drainAura(enemy, x, R.drain); drainAura(enemy, y, R.drain);
            const d = away(window.player.position, enemy.position), lan = around(enemy.position, R.chainRadius, enemy).filter(e => e.elementState && e.elementState.auras[R.chainAura]);
            s.links = lan; draw(R, { pos: enemy.position, enemy, targets: lan, trigger: x, aura: y });
            [enemy].concat(lan).forEach(e => dealReaction(e, id, s.owner, d));
        });
    }

    // ------------------------------------------------------------------ một đòn trúng quái
    function before(enemy, amount, dir, impact) {
        const ap = impact && impact.element; if (!ap || !ELEMENTS[ap.id] || !takesElements(enemy) || !passesIcd(enemy, ap)) return null;
        const S = stateOf(enemy), owner = impact.source && impact.source.sourceCharacterId, run = []; let left = ap.gauge, amp = amount, stay = true, amplified = false;
        Object.keys(REACTIONS).forEach(id => REACTIONS[id].pairs.forEach(pair => {
            if (pair.trigger !== ap.id || !S.auras[pair.aura] || left <= 0 || (pair.coexist && !stay)) return;
            const R = REACTIONS[id], c = { enemy, id, R, pair, owner, dir: dir || new THREE.Vector3(0, 0, 1), amount: amp, trigger: ap.id, aura: pair.aura };
            if (!pair.coexist) { stay = false; const an = Math.min(S.auras[pair.aura].gauge, ap.gauge * pair.consume); drainAura(enemy, pair.aura, an); if (!pair.shared) left -= an / pair.consume; }
            const K = REACTION_KINDS[R.kind]; if (K.before) { K.before(c); amp = c.amount; amplified = amplified || !!c.amplified; } if (K.after) run.push(() => K.after(c));
            run.push(() => say(enemy, id));
        }));
        if (stay) applyAura(enemy, ap.id, ap.gauge);
        return { amount: amp, amplified, run };
    }
    function wrap(Cls) {
        if (!Cls || Cls.prototype.takeDamage.__elements) return; const goc = Cls.prototype.takeDamage;
        // Quái đang bay vì một đòn ép mức (Quá Tải) thì đòn yếu hơn không được ghi đè lực đẩy. Nếu không, một đòn vùng trúng cả bầy
        // sẽ làm khựng mọi con đã bị vụ nổ ở con đầu tiên hất đi.
        const danh = function (e, amount, direction, isHydro, impact) {
            const ep = !!(impact && impact.forceLevel), bay = e.thrownUntil > clock, giu = e.knockback && !ep && (bay || (impact && impact.keepPush)) ? [e.knockback.clone(), e.knockbackDecay, e.knockbackDecayRate] : null;
            const r = goc.call(e, amount, direction, isHydro, impact); if (!e.alive) return r;
            if (ep) e.thrownUntil = clock + ELEMENT_CONFIG.throwTime;
            else if (giu && ((impact && impact.keepPush) || giu[0].lengthSq() > e.knockback.lengthSq())) { e.knockback.copy(giu[0]); e.knockbackDecay = giu[1]; e.knockbackDecayRate = giu[2]; }
            return r;
        };
        const moi = function (amount, direction, isHydro, impact) {
            const r = this.alive === false ? null : before(this, amount, direction, impact); if (!r) return danh(this, amount, direction, isHydro, impact);
            const ngoai = inside; if (!inside) inside = this;
            try { danh(this, r.amount, direction, isHydro, r.amplified ? Object.assign({}, impact, { amplified: true }) : impact); r.run.forEach(f => f()); } finally { inside = ngoai; }
            if (!this.alive) clear(this);
        };
        moi.__elements = true; Cls.prototype.takeDamage = moi;
    }

    // ------------------------------------------------------------------ hiển thị: chữ phản ứng, số có màu, biểu tượng trên đầu quái
    const ST = window.DAMAGE_NUMBER_STYLES;
    if (ST) {
        Object.keys(ELEMENTS).forEach(id => { const E = ELEMENTS[id], b = { fill: E.fill, stroke: E.stroke };
            ST['el_' + id] = Object.assign({ font: 72, scale: 1, life: 0.85, rise: 1.3 }, b); ST['el_' + id + '_re'] = Object.assign({ font: 72, scale: 0.85, life: 0.85, rise: 1 }, b); ST['el_' + id + '_heavy'] = Object.assign({ font: 76, scale: 1.25, life: 0.95, rise: 2 }, b);
            ST['el_' + id + '_launch'] = Object.assign({ font: 80, scale: 1.45, life: 1.2, rise: 2.6 }, b); ST['el_' + id + '_amp'] = Object.assign({ font: 84, scale: 1.45, life: 1.1, rise: 1.3 }, b); });
        Object.keys(REACTIONS).forEach(id => { ST['re_' + id] = { fill: REACTIONS[id].fill, stroke: REACTIONS[id].stroke, font: 44, scale: 1.25, life: 1.25, rise: 0.35, order: 1002 }; });
    }
    // Dùng trong getDamageNumberStyle (vfx.js). null = đòn không nguyên tố, giữ kiểu cũ.
    function numberStyle(impact) {
        const id = impact && (impact.tint || (impact.element && impact.element.id)); if (!id || !ST || !ST['el_' + id]) return null;
        return 'el_' + id + (impact.reaction ? '_re' : impact.amplified ? '_amp' : impact.type === 'launch' ? '_launch' : impact.type === 'heavy' ? '_heavy' : '');
    }
    const headOf = e => e.position.y + (e.hpBarBg ? e.hpBarBg.position.y : e.height * 0.5 + 0.35);      // ngay trên thanh máu
    const iconScale = e => Math.min(ELEMENT_CONFIG.icon.maxScale, Math.max(1, window.camera ? window.camera.position.distanceTo(e.position) / ELEMENT_CONFIG.icon.refDistance : 1));
    const justSaid = [];    // chữ vừa hiện: một đòn vùng trúng cả bầy thì chỉ hiện tên phản ứng một lần
    function say(enemy, id) {
        const S = stateOf(enemy), L = ELEMENT_CONFIG.label; if (clock - (S.said[id] === undefined ? -9 : S.said[id]) < L.gap) return; S.said[id] = clock;
        for (let i = justSaid.length - 1; i >= 0; i--) if (clock - justSaid[i].t > L.mergeTime) justSaid.splice(i, 1);
        if (justSaid.some(j => j.id === id && Math.hypot(j.x - enemy.position.x, j.z - enemy.position.z) < L.mergeDist)) return; const hang = justSaid.filter(j => Math.hypot(j.x - enemy.position.x, j.z - enemy.position.z) < L.mergeDist).length; justSaid.push({ id, t: clock, x: enemy.position.x, z: enemy.position.z });
        if (!window.spawnDamageNumber) return; const C = ELEMENT_CONFIG.icon, f = iconScale(enemy), p = enemy.position.clone(); p.y = headOf(enemy) + (C.above + L.above) * f;
        const cam = window.camera; if (cam) { const s = p.clone().project(cam); if (s.z < 1 && (hang || s.y > L.top)) { s.y = Math.min(s.y, L.top) - hang * L.row; p.copy(s.unproject(cam)); } }
        window.spawnDamageNumber(p, REACTIONS[id].name, 're_' + id);
    }

    // Hình biểu tượng tự vẽ, tọa độ trong ô 64 x 64.
    const ICONS = {
        drop(x) { x.moveTo(32, 12); x.bezierCurveTo(40, 25, 47, 31, 47, 39); x.arc(32, 39, 15, 0, Math.PI); x.bezierCurveTo(17, 31, 24, 25, 32, 12); x.fill(); },
        flame(x) { x.moveTo(34, 10); x.bezierCurveTo(36, 22, 48, 26, 47, 39); x.bezierCurveTo(46, 49, 39, 54, 32, 54); x.bezierCurveTo(24, 54, 17, 48, 17, 39); x.bezierCurveTo(17, 32, 21, 29, 23, 23); x.bezierCurveTo(26, 26, 27, 28, 28, 31); x.bezierCurveTo(32, 25, 34, 19, 34, 10); x.fill(); },
        bolt(x) { x.moveTo(37, 9); x.lineTo(18, 35); x.lineTo(30, 35); x.lineTo(26, 55); x.lineTo(46, 28); x.lineTo(34, 28); x.closePath(); x.fill(); },
        swirl(x) { x.lineWidth = 6; x.lineCap = 'round'; for (let i = 0; i <= 40; i++) { const a = i * 0.24, r = 3 + i * 0.42; x[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.stroke(); }
    };
    const mats = {};
    function iconMaterial(id) {
        if (mats[id]) return mats[id]; const E = ELEMENTS[id], c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
        x.beginPath(); x.arc(32, 32, 30, 0, 6.2832); x.fillStyle = 'rgba(16,20,32,.82)'; x.fill(); x.lineWidth = 3; x.strokeStyle = E.glow; x.stroke();
        x.beginPath(); x.fillStyle = x.strokeStyle = E.glow; (ICONS[E.icon] || ICONS.drop)(x);
        return (mats[id] = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, fog: false }));
    }
    const pool = [];        // sprite dùng lại, số lượng bằng số biểu tượng nhiều nhất từng hiện cùng lúc
    function drawIcons() {
        const C = ELEMENT_CONFIG.icon, cam = window.camera, sc = window.scene; if (!cam || !sc) return; let k = 0;
        const phai = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
        (window.enemies || []).forEach(e => {
            const A = e.alive && e.elementState ? e.elementState.auras : null, ids = A ? Object.keys(A) : []; if (!ids.length || (e.mesh && !e.mesh.visible)) return;
            const f = iconScale(e), y = headOf(e) + C.above * f;
            ids.forEach((id, i) => {
                let s = pool[k]; if (!s) { s = new THREE.Sprite(iconMaterial(id)); s.name = 'element_icon'; s.renderOrder = 1000; s.raycast = function () {}; pool.push(s); sc.add(s); } k++;
                const con = A[id].gauge / A[id].rate; s.material = iconMaterial(id); s.visible = con > C.blinkBelow || Math.sin(clock * 16) > -0.3; s.userData.element = id; s.userData.on = true;
                const o = (i - (ids.length - 1) / 2) * C.gap * f; s.position.set(e.position.x + phai.x * o, y, e.position.z + phai.z * o); s.scale.setScalar(C.size * f);
            });
        });
        for (; k < pool.length; k++) { pool[k].visible = false; pool[k].userData.on = false; }
    }

    // ------------------------------------------------------------------ mỗi khung (file 08, cạnh updateDamageNumbers)
    function clear(enemy) { if (enemy) enemy.elementState = null; }
    function update(dt) {
        clock += dt; const L = window.enemies || [];
        for (let i = 0; i < L.length; i++) {
            const e = L[i], S = e.elementState; if (!S) continue; if (!e.alive) { clear(e); continue; }
            tickShocks(e, S); if (!e.alive) { clear(e); continue; }
            Object.keys(S.auras).forEach(id => drainAura(e, id, S.auras[id].rate * dt));
        }
        drawIcons();
    }

    wrap(window.Enemy); wrap(window.Slime); wrap(window.FieldEnemy);
    window.Elements = { forHit, applyAura, getAuras, clear, update, numberStyle, reactionDamage, levelFactor, now: () => clock };
})();

// ============================================================
// MỞ ĐẦU / MÀN TIÊU ĐỀ — Vòng 3 viết lại
// ============================================================
// Cảnh 3D nằm ở opening-scene.js, hình thức ở style/mo-dau.css, khung HTML là #opening-root (index.html).
//
//   Mở trang -> runOpeningFlow()
//     save bật "Bỏ qua mở đầu" -> vào game luôn
//     còn lại: màn chữ giới thiệu -> cảnh Cổng Gió -> (người mới: nhập tên) -> chạm một lần -> bay qua cổng -> nạp game
//   Thoát về màn hình chính -> returnToTitle() -> cảnh Cổng Gió -> chạm -> bay qua cổng -> chơi tiếp, KHÔNG dựng lại game
//
// Ràng buộc giữ từ bản trước:
//   - Nạp SAU 06 (loadGameData) và 02 (setCharacterName). window.startGameplay() chỉ được gọi đúng 1 lần mỗi lần mở trang.
//   - window.isOpeningActive = true chặn điều khiển và autosave (07, 06); chỉ file này được đổi cờ.
//   - Người đã có save không bao giờ thấy ô nhập tên, và không gì ở màn tiêu đề được gọi requestSave() khi đã có save:
//     lúc này player còn ở trạng thái mặc định, ghi xuống là mất tiến trình.
//   - Toàn màn hình phải gọi ngay trong cú chạm của người chơi.
(function () {
    'use strict';
    const CFG = {
        introMin: 1.9,            // s — màn chữ giới thiệu (chạm để bỏ qua)
        uiDelay: 1.5,             // s — chờ máy quay hạ gần xong rồi mới hiện chữ
        loadingMin: 1.7,          // s — đủ đọc mẹo
        framesBeforeShow: 5,      // số khung game phải vẽ xong trước khi bỏ màn nạp
        music: 'assets/opening/title/background.mp3'   // không có file thì dùng nhạc tổng hợp bên dưới
    };
    const TIPS = [
        'Thêm game vào Màn hình chính và xoay ngang máy để xem được trọn màn hình.',
        'Bấm Đánh đúng nhịp để nối chuỗi, giữ nút để ra trọng kích.',
        'Đang lượn mà bấm Đánh thì nhân vật đâm thẳng xuống.',
        'Nhảy trong cột gió rồi bấm Nhảy lần nữa để mở cánh lượn.',
        'Mỗi nhân vật có một Kỹ năng và một Nộ riêng. Xem trong trang Nhân vật, thẻ Kỹ năng.',
        'Vọng Phong nằm phía sau Tháp Canh Cổ. Tìm cột gió để lên các đảo bay.',
        'Để ý vòng thể lực khi bơi: cạn thể lực giữa hồ là chết đuối.'
    ];
    const $ = id => document.getElementById(id), root = $('opening-root');
    let state = 'off';                 // off | intro | name | title | flying | loading
    let entered = false;               // đã từng vào game trong lần mở trang này chưa
    let tip = 0;
    const wait = s => new Promise(ok => setTimeout(ok, s * 1000)), nextFrame = () => new Promise(ok => requestAnimationFrame(ok));

    // ---------------------------------------------------------------- âm thanh
    // Nhạc nền tổng hợp: đàn gảy ngũ cung chậm, lớp đệm và tiếng gió. Trình duyệt chỉ cho phát sau cú chạm đầu tiên.
    const sound = {
        ctx: null, out: null, muted: false, playing: false, timer: 0, step: 0, next: 0, file: null,
        CHORDS: [[146.83, 220, 293.66], [123.47, 185, 293.66], [98, 196, 246.94], [110, 164.81, 246.94]], SCALE: [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99],
        MELODY: [0, -1, 3, -1, 4, 3, -1, 1, 2, -1, 4, -1, 5, -1, 4, 2, 1, -1, 3, 4, -1, 6, 5, -1, 4, -1, 2, -1, 1, 3, -1, -1],
        unlock() {
            try {
                if (!this.ctx) {
                    this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : 0.5;
                    const d = this.ctx.createDelay(1), f = this.ctx.createGain(), w = this.ctx.createGain(); d.delayTime.value = 0.42; f.gain.value = 0.38; w.gain.value = 0.35; this.out.connect(this.ctx.destination); this.out.connect(d); d.connect(f); f.connect(d); d.connect(w); w.connect(this.ctx.destination);
                }
                if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
            } catch (e) { this.ctx = null; }
            return !!this.ctx;
        },
        tone(hz, t, len, vol, type, attack) {
            const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type || 'sine'; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.012)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + 0.05);
        },
        noise(len, from, to, vol, t) {
            const n = Math.floor(this.ctx.sampleRate * len), b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
            const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.55); g.gain.linearRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(this.out); s.start(t);
        },
        start() {
            if (this.playing || !this.ctx) return; this.playing = true;
            this.file = new Audio(CFG.music); this.file.loop = true; this.file.muted = this.muted; this.file.volume = 0.7;
            this.file.play().catch(() => { if (!this.playing) return; this.file = null; this.step = 0; this.next = this.ctx.currentTime + 0.1; this.timer = setInterval(() => this.schedule(), 150); });
        },
        schedule() {
            const beat = 0.44; while (this.ctx && this.next < this.ctx.currentTime + 0.5) {
                const i = this.step % 32, t = this.next, bar = this.CHORDS[Math.floor(i / 8)], m = this.MELODY[i];
                if (i % 8 === 0) { bar.forEach((f, k) => this.tone(f, t, beat * 9, 0.045 - k * 0.008, 'sine', 1.1)); this.noise(beat * 8, 260, 520 + Math.random() * 300, 0.035, t); }
                if (m >= 0) { const f = this.SCALE[m]; this.tone(f, t, 1.7, 0.085, 'triangle'); this.tone(f * 2, t, 0.7, 0.02); }
                this.step++; this.next += beat;
            }
        },
        click() { if (!this.unlock()) return; const t = this.ctx.currentTime; this.tone(587.33, t, 0.35, 0.12, 'triangle'); this.tone(880, t + 0.06, 0.4, 0.07); },
        gate() { if (!this.unlock()) return; const t = this.ctx.currentTime; this.noise(4.4, 160, 1700, 0.34, t); [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => this.tone(this.SCALE[i], t + 0.5 + i * 0.16, 1.9, 0.07, 'triangle')); this.tone(73.4, t + 0.6, 3.6, 0.2, 'sine', 1.4); },
        stop(fade) {
            clearInterval(this.timer); this.playing = false; const c = this.ctx, f = this.file; this.ctx = null; this.file = null;
            if (f) { let v = f.volume; const q = setInterval(() => { v -= 0.07; if (v <= 0) { clearInterval(q); f.pause(); } else f.volume = v; }, fade * 100); }
            if (c) { try { this.out.gain.setTargetAtTime(0, c.currentTime, fade / 3); } catch (e) { /* đã đóng */ } setTimeout(() => c.close().catch(() => {}), fade * 1000 + 300); }
        },
        mute(on) { this.muted = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 0.5, this.ctx.currentTime, 0.08); if (this.file) this.file.muted = on; }
    };
    document.addEventListener('visibilitychange', () => { if (!sound.ctx) return; if (document.hidden) { sound.ctx.suspend(); if (sound.file) sound.file.pause(); } else { sound.ctx.resume(); if (sound.file) sound.file.play().catch(() => {}); } });
    // Cú chạm đầu tiên ở bất kỳ đâu trên màn mở đầu: cho phép phát tiếng.
    ['pointerup', 'keydown'].forEach(t => root.addEventListener(t, () => { if ((state === 'name' || state === 'title') && sound.unlock()) sound.start(); }, true));

    // ---------------------------------------------------------------- toàn màn hình
    function savedSettings() { const d = window.loadGameData ? window.loadGameData() : null; return (d && d.settings) || null; }
    // Chạm Bắt đầu thì tự bật toàn màn hình và xoay ngang, trừ khi người chơi đã tắt trong Cài đặt. Không được thì thôi.
    function requestImmersiveMode() {
        try {
            const s = savedSettings(); if (s && s.fullscreenEnabled === false) return;
            const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen; if (!f || document.fullscreenElement) return;
            const p = f.call(el); if (p && p.then) p.then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => {});
        } catch (e) { /* chỉ là tiện ích */ }
    }

    // ---------------------------------------------------------------- các màn
    function setState(s) { state = s; root.dataset.man = s; }
    let skipIntro = null;
    async function runIntro() {
        setState('intro'); $('opening-intro').classList.add('show');
        await nextFrame(); await nextFrame();          // cho màn chữ kịp hiện trước khi dựng cảnh (dựng cảnh chiếm luồng chính chừng nửa giây)
        const t0 = performance.now(); openScene();
        await Promise.race([wait(Math.max(0.3, CFG.introMin - (performance.now() - t0) / 1000)), new Promise(ok => { skipIntro = ok; })]);
        $('opening-intro').classList.remove('show'); showTitle();
    }
    function openScene() { const ok = window.OpeningScene && window.OpeningScene.open($('opening-stage')); root.classList.toggle('khong-3d', !ok); requestAnimationFrame(() => $('opening-stage').classList.add('show')); }
    function showTitle() {
        const d = window.loadGameData ? window.loadGameData() : null; setState(d ? 'title' : 'name'); const cho = state;
        if (sound.ctx) sound.start();
        setTimeout(() => {
            if (state !== cho) return;
            if (d) showStart(d.player && d.player.characterName); else { $('popup-character-name').classList.add('show'); if (!window.isMobile) $('input-char-name').focus(); }
        }, CFG.uiDelay * 1000);
    }
    function showStart(name) { setState('title'); $('opening-player').textContent = name ? 'Chào ' + name : ''; $('start-overlay').classList.add('show'); }

    function confirmName() {
        if (state !== 'name' || !$('popup-character-name').classList.contains('show')) return;      // KI-340: popup đã đóng thì nút không còn tác dụng
        const o = $('input-char-name'), ten = o.value.trim().slice(0, 16) || 'Traveler'; o.blur(); $('btn-confirm-name').blur(); sound.click();
        if (window.setCharacterName) window.setCharacterName(ten); if (window.requestSave) window.requestSave();
        $('popup-character-name').classList.remove('show'); setState('title'); setTimeout(() => showStart(ten), 450);
    }
    function start() {
        if (state !== 'title' || !$('start-overlay').classList.contains('show')) return;
        setState('flying'); requestImmersiveMode(); sound.gate(); $('start-overlay').classList.remove('show'); closeModals();
        if (window.OpeningScene && window.OpeningScene.isOpen) window.OpeningScene.fly(runLoading); else runLoading();
    }

    // ---------------------------------------------------------------- nạp game
    const ICONS = () => [...document.querySelectorAll('#loading-overlay .element-icon')];
    function progress(k) { const n = ICONS(); n.forEach((e, i) => e.classList.toggle('active', (i + 0.5) / n.length <= k)); $('loading-overlay').dataset.tien = Math.round(k * 100); }
    async function runLoading() {
        if (state !== 'flying') return; setState('loading'); const t0 = performance.now(); sound.stop(1.2);
        progress(0); $('loading-tip-text').textContent = TIPS[tip++ % TIPS.length]; $('loading-overlay').classList.add('show');
        await wait(0.45); $('opening-stage').classList.remove('show'); if (window.OpeningScene) window.OpeningScene.close();      // trả ngữ cảnh WebGL trước khi game tạo cái của nó
        progress(0.3); await nextFrame(); await wait(0.1);
        try { enterGame(); } catch (e) { $('loading-tip-text').textContent = 'Không vào được game. Hãy tải lại trang.'; throw e; }
        progress(0.7); for (let i = 0; i < CFG.framesBeforeShow; i++) { await nextFrame(); progress(0.7 + 0.3 * (i + 1) / CFG.framesBeforeShow); }
        window.isGamePaused = true;                    // đã vẽ xong vài khung: đứng yên chờ màn nạp mở ra
        await wait(Math.max(0.15, CFG.loadingMin - (performance.now() - t0) / 1000)); hideRoot();
    }
    function hideRoot() { setState('off'); release(); root.style.opacity = '0'; setTimeout(() => { if (state !== 'off') return; root.style.display = 'none'; $('loading-overlay').classList.remove('show'); }, 700); }
    // Lần đầu: dựng toàn bộ game. Các lần sau (Thoát về màn hình chính rồi chơi lại): game vẫn còn nguyên trong bộ nhớ, chỉ hiện lại.
    function enterGame() {
        if (!entered) { entered = true; if (window.startGameplay) window.startGameplay(); } else { showGameLayers(true); if (window.renderer) window.renderer.render(window.scene, window.camera); }
    }
    // Mở khóa điều khiển. Chỉ gọi khi người chơi bắt đầu nhìn thấy game: trước đó mà chạy thì nhân vật đi mù sau màn nạp.
    function release() { window.isOpeningActive = false; window.isGamePaused = false; }
    function showGameLayers(on) { $('canvas-container').classList.toggle('hidden', !on); const e = $(window.isMobile ? 'mobile-controls' : 'desktop-hud'); if (e) e.classList.toggle('hidden', !on); }

    // ---------------------------------------------------------------- điểm vào
    window.runOpeningFlow = function () {
        const s = savedSettings();
        if (s && s.skipOpening === true) { root.style.display = 'none'; enterGame(); release(); return; }
        runIntro();
    };
    window.returnToTitle = async function () {
        window.isGamePaused = true; window.isOpeningActive = true; if (window.music) window.music.stopAll();
        if (document.pointerLockElement) document.exitPointerLock();
        setState('title'); ['opening-intro', 'loading-overlay', 'start-overlay', 'popup-character-name'].forEach(i => $(i).classList.remove('show'));
        root.style.display = ''; root.style.opacity = '0'; void root.offsetWidth; root.style.opacity = '1';
        await wait(0.65); showGameLayers(false); openScene(); showTitle();
    };

    // Đóng menu để thoát thì togglePauseMenu(false) xin khóa chuột, và khóa chỉ tới SAU đó: phải nhả ngay lúc nó tới, không thì ở tiêu đề
    // chuột vô hình, không bấm được gì.
    document.addEventListener('pointerlockchange', () => { if (window.isOpeningActive && document.pointerLockElement) document.exitPointerLock(); });

    // ---------------------------------------------------------------- nút bấm
    $('btn-start-game').addEventListener('click', start);
    $('btn-confirm-name').addEventListener('click', confirmName);
    $('input-char-name').addEventListener('input', e => { $('char-count').textContent = e.target.value.length; });
    window.addEventListener('keydown', e => {
        if (state === 'off' || e.repeat) return;
        if (e.key === 'Escape') { closeModals(); return; }
        if (e.key !== 'Enter' || $('news-modal').classList.contains('show')) return;
        const phu = document.activeElement && document.activeElement.closest('.opening-tools'); if (phu) return;      // đang chọn nút phụ bằng bàn phím
        e.preventDefault(); if (state === 'intro' && skipIntro) skipIntro(); else if (state === 'name') confirmName(); else if (state === 'title') start(); else if (state === 'flying') window.OpeningScene.hurry();
    });
    root.addEventListener('pointerdown', () => { if (state === 'intro' && skipIntro) skipIntro(); else if (state === 'flying' && window.OpeningScene) window.OpeningScene.hurry(); });
    function closeModals() { document.querySelectorAll('#opening-root .opening-modal.show').forEach(m => m.classList.remove('show')); }
    $('btn-news').addEventListener('click', () => { sound.click(); $('news-modal').classList.add('show'); });
    $('news-modal').addEventListener('click', e => { if (e.target === $('news-modal') || e.target.closest('.opening-close')) closeModals(); });
    $('audio-toggle-btn').addEventListener('click', () => { sound.mute(!sound.muted); $('audio-icon').className = 'fa-solid ' + (sound.muted ? 'fa-volume-xmark' : 'fa-volume-high'); $('audio-toggle-btn').setAttribute('aria-pressed', String(sound.muted)); });
    const fs = $('btn-opening-fullscreen'); if (!document.documentElement.requestFullscreen) fs.remove(); else { fs.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else requestFullscreenOnly(); }); document.addEventListener('fullscreenchange', () => { fs.firstElementChild.className = 'fa-solid ' + (document.fullscreenElement ? 'fa-compress' : 'fa-expand'); }); }
    function requestFullscreenOnly() { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => {}); }
})();

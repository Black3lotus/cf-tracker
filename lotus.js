// Black Lotus: "The One Above" opening scene, and the shadow that stays behind the app.
(() => {
    const TAU = Math.PI * 2;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };

    function glow(x, cx, cy, r, color) {
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    /* ----- the opening ----- */
    function puff(color) { // one soft cloud, drawn once and reused
        const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
        glow(c.getContext('2d'), 128, 128, 128, color);
        return c;
    }
    function clouds(x, sprite, w, y, t, speed, seed, size) {
        for (let i = 0; i < 22; i++) {
            const px = ((i * 173 + seed * 97 + t * speed) % (w + size * 2) + w + size * 2) % (w + size * 2) - size;
            const s = size * (.7 + (i * 37 % 10) / 14);
            x.drawImage(sprite, px - s, y + Math.sin(i * 2.3 + seed) * size * .22 - s * .4, s * 2, s * .8);
        }
    }
    function wings(x, cx, cy, R, t, open) {
        for (const side of [-1, 1]) for (let i = 13; i >= 0; i--) {
            const a = side * (.18 + i * .15 * open) + side * Math.sin(t * 1.1 + i * .5) * .025;
            const len = R * (5.4 - i * .2) * (.35 + .65 * open);
            x.save(); x.translate(cx + side * R * .8, cy + R * 1.5); x.rotate(a);
            x.beginPath(); x.moveTo(0, 0);
            x.quadraticCurveTo(-side * R * .5, -len * .55, side * R * .2, -len);
            x.quadraticCurveTo(side * R * .65, -len * .5, 0, 0);
            x.fillStyle = 'rgba(5,1,3,.93)'; x.fill();
            x.strokeStyle = `rgba(215,32,52,${.5 - i * .022})`; x.lineWidth = 1.3; x.stroke();
            x.restore();
        }
    }
    function halo(x, cx, cy, R, t, draw) {
        [[1.9, 3, .12, 5], [2.35, 7, -.08, 1.5], [3.1, 2, .05, .8]].forEach(([r, parts, speed, width], n) => {
            x.lineWidth = width; x.strokeStyle = `rgba(255,92,92,${.75 - n * .18})`;
            for (let i = 0; i < parts; i++) {
                const a = i / parts * TAU + t * speed * 3;
                x.beginPath(); x.arc(cx, cy, R * r, a, a + TAU / parts * .72 * draw); x.stroke();
            }
        });
        x.lineWidth = 1; x.strokeStyle = 'rgba(255,120,110,.4)';
        for (let i = 0; i < 72 * draw; i++) {
            const a = i / 72 * TAU - t * .12, out = i % 6 ? 2.55 : 2.85;
            x.beginPath(); x.moveTo(cx + Math.cos(a) * R * 2.42, cy + Math.sin(a) * R * 2.42); x.lineTo(cx + Math.cos(a) * R * out, cy + Math.sin(a) * R * out); x.stroke();
        }
    }
    function figure(x, cx, cy, R, t, eyes) {
        x.save();
        x.lineCap = 'round';
        for (let i = 0; i < 18; i++) { // smoke flowing off the hood
            const side = i % 2 ? 1 : -1, k = Math.floor(i / 2);
            x.beginPath(); x.moveTo(cx + side * R * .6, cy - R * .5 + k * R * .15);
            x.bezierCurveTo(cx + side * R * (1.7 + k * .12), cy - R * .6 + Math.sin(t * 1.6 + i) * R * .5, cx + side * R * (1.6 + k * .25), cy + R * (1 + k * .2), cx + side * R * (2.6 + k * .3), cy + R * (.4 + k * .35) + Math.cos(t * 1.3 + i) * R * .4);
            x.strokeStyle = 'rgba(8,1,4,.85)'; x.lineWidth = R * (.2 - k * .017); x.stroke();
        }
        x.beginPath(); // hood and shoulders
        x.moveTo(cx - R * 3.4, cy + R * 6);
        x.bezierCurveTo(cx - R * 3, cy + R * 2, cx - R * 1.9, cy + R * 1.5, cx - R * .95, cy + R * .95);
        x.bezierCurveTo(cx - R * 1.35, cy - R * .5, cx - R * .7, cy - R * 1.45, cx, cy - R * 1.6);
        x.bezierCurveTo(cx + R * .7, cy - R * 1.45, cx + R * 1.35, cy - R * .5, cx + R * .95, cy + R * .95);
        x.bezierCurveTo(cx + R * 1.9, cy + R * 1.5, cx + R * 3, cy + R * 2, cx + R * 3.4, cy + R * 6);
        x.shadowColor = '#e0203a'; x.shadowBlur = 30; x.fillStyle = '#050103'; x.fill();
        x.strokeStyle = 'rgba(235,55,70,.85)'; x.lineWidth = 2; x.stroke();
        x.shadowBlur = 0;
        x.beginPath(); x.ellipse(cx, cy + R * .05, R * .66, R * .95, 0, 0, TAU); x.fillStyle = '#000'; x.fill();
        if (eyes) for (const side of [-1, 1]) {
            const ex = cx + side * R * .3, ey = cy - R * .08;
            glow(x, ex, ey, R * .55 * eyes, `rgba(255,30,45,${.7 * eyes})`);
            x.beginPath(); x.moveTo(ex - side * R * .2, ey + R * .04);
            x.quadraticCurveTo(ex, ey - R * .13 * eyes, ex + side * R * .23, ey - R * .07);
            x.quadraticCurveTo(ex, ey + R * .09 * eyes, ex - side * R * .2, ey + R * .04);
            x.fillStyle = '#fff0ee'; x.shadowColor = '#ff2438'; x.shadowBlur = 24; x.fill(); x.shadowBlur = 0;
        }
        x.restore();
    }

    function playIntro(force) {
        let seen = false;
        try { seen = sessionStorage.getItem('intro2'); sessionStorage.setItem('intro2', '1'); } catch { }
        if (!force && (seen || still.matches)) return;
        if (document.getElementById('intro')) return;
        const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'intro' }));
        box.innerHTML = '<canvas aria-hidden="true"></canvas><button>Skip</button>';
        let music = false;
        try { music = localStorage.getItem('introMusic') === '1'; } catch { }
        const c = box.firstChild, x = c.getContext('2d');
        const far = puff('rgba(130,18,34,.42)'), near = puff('rgba(16,3,8,.96)');
        const embers = Array.from({ length: 110 }, () => [Math.random(), Math.random(), Math.random()]);
        let start, done = false, timer;
        const end = () => { if (done) return; done = true; window.introMusic?.stop(); clearTimeout(timer); box.classList.add('gone'); setTimeout(() => box.remove(), 900); };
        box.lastChild.onclick = end;
        addEventListener('keydown', e => e.key === 'Escape' && end(), { once: true });
        const frame = ms => {
            start ??= ms;
            const t = (ms - start) / 1000, w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5);
            if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = w * d; c.height = h * d; }
            x.setTransform(d, 0, 0, d, 0, 0);
            const dawn = ease(t / 1.6), rise = ease((t - .9) / 2.4), open = ease((t - 2.2) / 2), eyes = ease((t - 4.3) / .25), dive = ease((t - 5.8) / 1.4);
            const R = Math.min(w / 8.5, h / 8), cx = w / 2, cy = h * .4 + (1 - rise) * h * .75;
            const sky = x.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0, '#020102'); sky.addColorStop(.6, `rgb(${50 * dawn},2,${9 * dawn})`); sky.addColorStop(.82, `rgb(${120 * dawn},${10 * dawn},${22 * dawn})`); sky.addColorStop(1, '#050103');
            x.fillStyle = sky; x.fillRect(0, 0, w, h);
            x.save();
            // camera: slow push, a jolt as the eyes open, then a dive between them
            const shake = t > 4.3 && t < 4.9 ? (4.9 - t) * 14 : 0, z = 1 + t * .012 + dive ** 3 * 9, fy = cy - R * .08;
            x.translate(cx + (Math.random() - .5) * shake, fy + (Math.random() - .5) * shake); x.scale(z, z); x.translate(-cx, -fy);
            x.save(); x.translate(cx, cy);
            for (let i = 0; i < 28; i++) { // god rays
                x.rotate(TAU / 28);
                x.fillStyle = `rgba(255,50,60,${(.025 + .045 * eyes) * open * (i % 2 ? 1 : .5)})`;
                x.beginPath(); x.moveTo(0, 0); x.lineTo(-R * .5, -Math.max(w, h)); x.lineTo(R * .5, -Math.max(w, h)); x.fill();
            }
            x.restore();
            glow(x, cx, cy, R * 4.5, `rgba(200,22,42,${.6 * rise})`);
            clouds(x, far, w, h * .72, t, 18, 1, R * 1.8);
            halo(x, cx, cy - R * .2, R, t, ease((t - 2) / 1.8));
            wings(x, cx, cy, R, t, open);
            figure(x, cx, cy, R, t, eyes);
            clouds(x, near, w, h * .86, t, -34, 2, R * 2.2);
            clouds(x, near, w, h * 1.02, t, 60, 3, R * 2.8);
            x.restore();
            embers.forEach(([a, b, s]) => {
                const y = h - ((b * h + t * (30 + s * 90)) % h);
                x.fillStyle = `rgba(255,${70 + s * 90},70,${(.2 + s * .6) * dawn})`;
                x.fillRect(a * w + Math.sin(t * 1.5 + b * 9) * 18, y, 1 + s * 1.8, 1 + s * 3);
            });
            if (eyes && t < 6) { // lens flare
                const a = eyes * (1 - ease((t - 4.7) / 1.2));
                for (const side of [-1, 1]) {
                    const g = x.createLinearGradient(0, 0, w, 0);
                    g.addColorStop(0, 'transparent'); g.addColorStop(.5, `rgba(255,150,150,${a})`); g.addColorStop(1, 'transparent');
                    x.fillStyle = g; x.fillRect(side * R * .3, cy - R * .12, w, 2);
                }
            }
            for (let i = 0; dive && i < 60; i++) { // speed lines
                const a = i * 2.4, r = ((i * 97 + t * 1500) % 700) + 90;
                x.strokeStyle = `rgba(255,190,185,${dive * .55})`; x.beginPath();
                x.moveTo(cx + Math.cos(a) * r, fy + Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * (r + 140 * dive), fy + Math.sin(a) * (r + 140 * dive)); x.stroke();
            }
            const title = ease((t - 4.7) / .7) * (1 - ease((t - 5.7) / .4));
            if (title) {
                x.fillStyle = `rgba(245,232,228,${title})`; x.textAlign = 'center';
                x.font = `300 ${Math.min(56, w / 15)}px Newsreader, Georgia, serif`;
                x.fillText('B L A C K   L O T U S', cx, h * .83);
            }
            const bar = h * .09 * (1 - dive); x.fillStyle = '#000'; x.fillRect(0, 0, w, bar); x.fillRect(0, h - bar, w, bar);
            const flash = ease((t - 6.6) / .6);
            if (flash) { x.fillStyle = `rgba(255,225,220,${flash * .9})`; x.fillRect(0, 0, w, h); }
            if (t > 7.2) end();
            if (!done) requestAnimationFrame(frame);
        };
        const begin = () => { timer = setTimeout(end, 8200); requestAnimationFrame(frame); };
        if (!music) return begin();
        // browsers only allow sound after a click, so wait for one
        const enter = box.appendChild(Object.assign(document.createElement('button'), { textContent: 'Enter', className: 'enter' }));
        enter.onclick = () => { enter.remove(); window.introMusic?.play(); begin(); };
    }

    /* ----- the shadow behind the app ----- */
    function background() {
        const c = document.getElementById('shade'), x = c.getContext('2d');
        let mx = 0, my = 0, px = 0, py = 0, last = 0, hot = 0;
        window.shade = { flare: v => hot = v };
        addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
        function draw(ms) {
            const t = still.matches ? 9 : ms / 1000;
            px += (mx - px) * .05; py += (my - py) * .05;
            x.clearRect(0, 0, c.width, c.height);
            const rise = .5 + .5 * Math.sin(t / 5);
            const bx = c.width - 190 + px * 140 + (1 - rise) * 80, by = c.height * .6 + py * 90;
            glow(x, bx, by - 40, 430, `rgba(165,20,40,${.2 + rise * .14})`);
            x.lineCap = 'round';
            hot *= .985;
            if (hot > .05) { x.globalAlpha = hot; wings(x, bx, by - 100, 46, t, hot); x.globalAlpha = 1; glow(x, bx, by - 105, 190, `rgba(255,25,50,${hot * .5})`); }
            halo(x, bx + px * 10, by - 105, 52, t * (.5 + hot), .9);
            for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,80,70,${.15 + i % 5 * .09})`; x.fillRect((i * 211 + t * 9) % c.width, c.height - (i * 137 + t * (18 + i % 7 * 6)) % c.height, 1.6, 2.6); }
            for (let i = 0; i < 14; i++) {
                const a = i / 14 * TAU + Math.sin(t / 6 + i) * .4, len = 190 + Math.sin(t / 2 + i * 1.7) * 70;
                x.strokeStyle = 'rgba(190,40,58,.15)'; x.lineWidth = 3 + i % 4 * 3;
                x.beginPath(); x.moveTo(bx, by);
                x.quadraticCurveTo(bx + Math.cos(a + Math.sin(t / 3 + i) * .9) * len * .7, by + Math.sin(a) * len * .7, bx + Math.cos(a) * len, by + Math.sin(a) * len);
                x.stroke();
            }
            for (let i = 0; i < 8; i++) glow(x, bx + Math.sin(t / 2.5 + i * 2.1) * 34, by - 110 + i * 34, 62 + i * 9, 'rgba(0,0,0,.88)');
            if (t % 6 > .25) for (const dx of [-22, 22]) {
                glow(x, bx + dx + px * 22, by - 105 + py * 14, 18, `rgba(255,50,65,${.4 + rise * .45})`);
                glow(x, bx + dx + px * 22, by - 105 + py * 14, 5, '#fff0ee');
            }
        }
        const size = () => { c.width = innerWidth; c.height = innerHeight; draw(performance.now()); };
        const loop = ms => { if (ms - last > 40 && !still.matches) { draw(ms); last = ms; } requestAnimationFrame(loop); };
        addEventListener('resize', size); size(); requestAnimationFrame(loop);
    }

    window.playIntro = playIntro;
    window.lotusArt = { glow, halo, wings, figure };
    background();
    playIntro();
})();

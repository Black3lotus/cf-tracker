// Sensei: the figure's voice, villain mode, the duel and the site's dramatics.
(() => {
    const $ = s => document.querySelector(s);
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const get = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
    const set = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
    const level = () => get('drama', 'full');
    const loud = () => level() === 'full' && !still.matches;
    const make = (tag, props) => document.body.appendChild(Object.assign(document.createElement(tag), props));

    const LINES = {
        'Dashboard': ['Stop admiring the graph. It will not climb by itself.', 'That number again. I am tired of seeing it.', 'You opened the dashboard. Did you open a problem?', 'I have watched glaciers move faster than that rating.'],
        'Problems': ['Choose one that frightens you. The easy ones are for hiding.', 'Scrolling is not solving.', 'Thousands of problems, and you hunt for the comfortable one.', 'Pick. Now. Indecision is another way to fail.'],
        'Gold Problems': ['You call them gold. Can you still solve them?', 'A star is not mastery. Open one and prove it.', 'Collecting problems. How very safe.'],
        'Solutions': ['Read your old code. Suffer a little.', 'Accepted does not mean good.', 'You wrote that. Live with it.'],
        'Practice Sets': ['A long list and a short effort. Familiar.', 'Every unsolved line here is a promise you broke.', 'Stop adding. Start finishing.'],
        'Peers': ['Your friends are working while you watch them work.', 'You copy their questions. Can you copy their discipline?', 'So you have friends who train. How irritating. Do they have a sensei too?'],
        'Compare': ['Go on. Find out how far behind you are.', 'Comparison. The one test you cannot retake.', 'Choose a strong opponent. Beating the weak insults me.'],
        'Contests': ['A contest skipped is a defeat you chose.', 'The clock will not care how you feel.', 'Be there. I will be.'],
        'Analytics': ['Numbers do not lie. That is why you dislike them.', 'Look at your weakest topic. Look longer.', 'Your gaps are very well organised.'],
        'Goals': ['That target is small. Were you afraid to write a real one?', 'A goal without today’s work is decoration.', 'Raise it. You know you should.'],
        'Settings': ['Changing settings will not change your rating.', 'Trying to silence me? Coward.', 'Tidying. Another excellent way to avoid a problem.'],
        todayZero: ['Nothing solved today. Explain yourself to the keyboard.', 'Zero today. Your rivals send their thanks.', 'The day is moving. You are not.'],
        todayDone: ['{n} today. You call that training?', 'Only {n}? I expected little, and you delivered less.', '{n} today. Do it again. All of it.', 'You solved {n} and already want rest.'],
        solved: ['{n} solved. Do not expect applause.', '{n} down. The next one will not be so kind.', 'Hm. {n}. I have seen beginners do that before breakfast.', 'You solved {n}. Who showed you? Not me. That annoys me.'],
        ratingUp: ['Your rating rose. Do not mistake a step for a mountain.', 'Higher. Not high.', 'You climbed. Late, as usual.'],
        ratingDown: ['You fell. Get up before I lose interest.', 'Down again. Explain it to the problems, not to me.', 'That drop was earned.'],
        gold: ['Marked gold. Now master it, or it is only paint.', 'Another one you could not crush the first time.', 'Remember it. I will.'],
        revised: ['Revised. We will see if it stayed.', 'Once is not memory.', 'You will forget it by Friday.'],
        overdue: ['{n} revisions overdue. You called them important.', '{n} problems are waiting for you. So am I.', 'You abandoned {n} of your own stars.'],
        away: ['{n} days. I thought you had surrendered.', 'You vanished for {n} days. Your rivals did not.', '{n} days of silence. Now work twice as hard.'],
        idle: ['Still here? Then why is nothing moving?', 'I can see you staring.', 'Sleeping in front of me. Bold.', 'The problem will not solve itself while you dream.'],
        crush: ['You beat {name}. Every round. Do not smile. Find someone stronger.', 'You passed {name}. So they were weak. You prove nothing.', '{name} has fallen. You still would not last a minute against me.'],
        narrow: ['You are just a little better than {name}. A little. One lazy week and it is gone.', 'Three rounds. You barely crawled past {name}.', 'That is not victory. {name} simply blinked.'],
        draw: ['Level with {name}. Neither of you impresses me.', 'A draw. The most forgettable result there is.'],
        lose: ['{name} is ahead of you. Were you training or resting?', 'Beaten by {name}. Look at every round and remember it.', '{name} did the work. You watched.'],
        villain: ['Kneel. {name} climbed while you made excuses. Come back when you are worth watching.', 'This is not a gap. It is a canyon, and you dug it one skipped day at a time.', 'I offered you the summit. {name} took it. Now crawl.']
    };
    const recent = [];
    function line(key, data = {}) {
        const all = LINES[key] || [], fresh = all.filter(l => !recent.includes(l)), pool = fresh.length ? fresh : all;
        const l = pool[Math.floor(Math.random() * pool.length)] || '';
        recent.push(l); if (recent.length > 12) recent.shift();
        return l.replace(/\{(\w+)\}/g, (_, k) => data[k]);
    }

    /* ----- speech ----- */
    const box = make('div', { id: 'speech', hidden: true });
    box.innerHTML = '<b>Sensei</b><p></p>';
    box.onclick = () => box.hidden = true;
    let typing, hide;
    function type(el, text, done) {
        clearInterval(typing); let i = 0; el.textContent = '';
        typing = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) { clearInterval(typing); done?.(); } }, 28);
    }
    function speak(text) {
        if (level() === 'off' || !text) return;
        if ($('#intro') || $('#stage')) return void setTimeout(() => speak(text), 1500);
        clearTimeout(hide); box.hidden = false; box.classList.remove('in'); box.offsetWidth; box.classList.add('in');
        window.shade?.flare(1);
        type(box.lastChild, text, () => hide = setTimeout(() => box.hidden = true, 6000));
    }
    const say = (key, data) => speak(line(key, data));

    /* ----- music: victory and defeat (6 s) and the opening ----- */
    const songs = {};
    let audio = null, timers = [];
    const ready = () => Promise.all(['song', 'defeatSong', 'introSong'].map(k => db(k).then(b => songs[k] = b || null).catch(() => { })));
    const loaded = ready();
    function stopSong() {
        timers.forEach(clearTimeout); clearInterval(timers.fade); timers = [];
        if (audio) { audio.pause(); URL.revokeObjectURL(audio.src); audio = null; }
        $('#stop')?.remove();
    }
    function playSong(key, ms = 6000) {
        stopSong();
        if (!songs[key]) return;
        audio = new Audio(URL.createObjectURL(songs[key]));
        make('button', { id: 'stop', textContent: 'Stop music', onclick: stopSong });
        audio.play().catch(() => { const b = $('#stop'); if (b) { b.textContent = 'Play music'; b.onclick = () => playSong(key, ms); } });
        timers.push(setTimeout(() => timers.fade = setInterval(() => audio && (audio.volume = Math.max(0, audio.volume - .1)), 90), ms - 1000), setTimeout(stopSong, ms));
    }
    window.introMusic = { play: () => loaded.then(() => playSong('introSong', 7600)), stop: stopSong };

    /* ----- full screen stage: villain mode and duel ----- */
    function stage(kind, html, mood, ms) {
        $('#stage')?.remove();
        const s = make('div', { id: 'stage', className: kind });
        s.innerHTML = `<canvas aria-hidden="true"></canvas><div class="words">${html}</div><button>Close</button>`;
        const c = s.firstChild, x = c.getContext('2d'), art = window.lotusArt, begin = performance.now();
        s.lastChild.onclick = () => s.remove();
        const frame = now => {
            if (!s.isConnected) return;
            const t = (now - begin) / 1000, w = c.width = innerWidth, h = c.height = innerHeight, R = Math.min(w / 11, h / 10), grow = Math.min(1, t / 1.2);
            x.globalAlpha = grow;
            art.glow(x, w / 2, h * .35, R * 6, mood === 'win' ? 'rgba(255,190,150,.45)' : 'rgba(210,10,35,.55)');
            art.halo(x, w / 2, h * .3, R, t, grow);
            art.wings(x, w / 2, h * .32, R, t, mood === 'win' ? grow : grow * .55);
            art.figure(x, w / 2, h * .32 + (1 - grow) * 90, R * (1 + t * .012), t, Math.min(1, Math.max(0, t - .6) * 3));
            requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        setTimeout(() => s.remove(), ms);
        return s;
    }
    function villain(data) {
        const s = stage('villain shake', '<p class="shout"></p>', 'dark', 9000);
        type(s.querySelector('.shout'), line('villain', data));
    }
    function duel(d) {
        if (!d || level() === 'off') return;
        const won = d.rounds.filter(r => r[2] > r[1]).length, lost = d.rounds.filter(r => r[1] > r[2]).length;
        const key = won >= 3 ? (won >= 4 ? 'crush' : 'narrow') : lost >= 3 ? 'lose' : 'draw';
        const finish = () => {
            if (won >= 3) playSong('song'); else if (lost >= 3) playSong('defeatSong');
            if (lost >= 4 && loud()) villain({ name: d.name }); else speak(line(key, { name: d.name }));
        };
        if (!loud()) return finish();
        const name = d.name.replace(/[<>&]/g, '');
        const rows = d.rounds.map(([label, t, m], i) => `<li style="animation-delay:${1 + i * .65}s" class="${m > t ? 'mine' : t > m ? 'theirs' : ''}"><span>${t}</span><em>${label}</em><span>${m}</span></li>`).join('');
        const s = stage('duel', `<h2><span>${name}</span><i>VS</i><span>You</span></h2><ul>${rows}</ul><p class="verdict">${won >= 3 ? 'VICTORY' : lost >= 3 ? 'DEFEAT' : 'DRAW'} ${won} : ${lost}</p>`, won >= 3 ? 'win' : 'dark', 6200);
        let ended = false;
        const end = () => { if (ended) return; ended = true; s.remove(); finish(); };
        s.lastChild.onclick = end;
        setTimeout(() => s.classList.add(won >= 3 ? 'won' : 'shake'), 4400);
        setTimeout(end, 6000);
    }

    /* ----- page changes, events from the app ----- */
    let page = '', spoke = 0;
    function moment(title) {
        if (!loud()) return;
        const m = make('div', { className: 'moment', textContent: title });
        setTimeout(() => m.remove(), 2200);
    }
    function countUp(el) {
        const end = +el.textContent; if (!end) return;
        const t0 = performance.now();
        const step = now => { const k = Math.min(1, (now - t0) / 900); el.textContent = Math.round(end * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
        requestAnimationFrame(step);
    }
    function settings() {
        const view = $('#view');
        if (view.querySelector('#drama')) return;
        const row = (key, label) => `<div class="filters"><label>${label} <input type="file" data-song="${key}" accept="audio/*"></label><button data-try="${key}">Test</button></div>`;
        view.insertAdjacentHTML('afterbegin', `<section><h2>Sensei and music</h2><div class="filters"><label>Drama <select id="drama">${['full', 'calm', 'off'].map(v => `<option ${v === level() ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label><input type="checkbox" id="introon" ${get('introMusic') === '1' ? 'checked' : ''}> Play music with the opening</label></div>${row('introSong', 'Opening music')}${row('song', 'Victory music')}${row('defeatSong', 'Defeat music')}</section>`);
    }
    window.sensei = {
        page(name) {
            if (name === 'Settings') settings();
            if (name === page) return;
            page = name; if (!$('#intro')) stopSong(); $('#stage')?.remove();
            if (loud()) {
                const cut = make('div', { className: 'slash' }); setTimeout(() => cut.remove(), 600);
                const v = $('#view'); v.classList.remove('reveal'); v.offsetWidth; v.classList.add('reveal');
                v.querySelectorAll('.big').forEach(countUp);
                v.querySelectorAll('polyline').forEach(p => p.setAttribute('pathLength', 1));
            }
            if (Date.now() - spoke > 9000) { spoke = Date.now(); setTimeout(() => say(name === 'Dashboard' && window.cpStats ? (window.cpStats.today ? 'todayDone' : 'todayZero') : name, { n: window.cpStats?.today }), 500); }
        },
        say, duel,
        mine({ handle, solved, rating }) {
            const old = JSON.parse(get('seen:' + handle, 'null'));
            set('seen:' + handle, JSON.stringify({ solved, rating }));
            if (!old) return;
            if (rating > old.rating) { moment('RATING UP'); say('ratingUp'); }
            else if (rating < old.rating) say('ratingDown');
            else if (solved > old.solved) { moment('PROBLEM DOWN'); say('solved', { n: solved - old.solved }); }
        },
        greet(overdue) {
            const days = Math.floor((Date.now() - +get('lastVisit', Date.now())) / 864e5);
            set('lastVisit', Date.now());
            if (days >= 2) say('away', { n: days }); else if (overdue) say('overdue', { n: overdue });
        }
    };

    document.addEventListener('change', async e => {
        if (e.target.id === 'drama') { set('drama', e.target.value); if (e.target.value === 'off') { box.hidden = true; stopSong(); } }
        if (e.target.id === 'introon') set('introMusic', e.target.checked ? '1' : '0');
        const key = e.target.dataset.song;
        if (key && e.target.files[0]) {
            try {
                await db(key, e.target.files[0]); await ready();
                if (key === 'introSong') { set('introMusic', '1'); $('#introon').checked = true; }
                speak('Saved. Music will not make you stronger.');
            } catch { speak('Your browser could not keep that file.'); }
        }
    });
    document.addEventListener('click', e => { const key = e.target.dataset.try; if (key) songs[key] ? playSong(key) : speak('No file chosen.'); });
    addEventListener('hashchange', stopSong);
    let idle;
    const rest = () => { clearTimeout(idle); idle = setTimeout(() => { if (!document.hidden) say('idle'); rest(); }, 90000); };
    ['pointermove', 'keydown', 'scroll'].forEach(ev => addEventListener(ev, rest, { passive: true }));
    rest();
})();

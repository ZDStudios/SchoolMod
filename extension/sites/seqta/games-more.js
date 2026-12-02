/*
 * SchoolMod Games, part two: eight more games for the arcade.
 *
 * Same contract as games.js: each game is { id, name, blurb, icon, controls,
 * lowerIsBetter?, create(stage, io) } and create() returns { destroy() }.
 * io.score(n) updates the live score, io.over(score, message) ends the round,
 * io.onKey(fn, wantsKeyUp) receives keys (return true if the key was used).
 * Every timer and listener a game starts is undone in destroy().
 *
 * All original takes on classic genres (stacking, memory, dodging...), drawn
 * in the current theme's colours.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const { h } = SM.dom;
  const { canvas, palette, loop, rrect, rand, clamp } = SM.games.kit;
  const GAMES = SM.games.list;

  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /** A seconds counter for "fastest time" games. Starts on the first move. */
  function stopwatch(io) {
    let start = 0;
    let id = 0;
    return {
      begin() {
        if (start) return;
        start = performance.now();
        id = setInterval(() => io.score(this.secs()), 250);
      },
      secs: () => (start ? Math.round((performance.now() - start) / 100) / 10 : 0),
      stop() { clearInterval(id); },
    };
  }

  /* Stack ------------------------------------------------------------ */
  GAMES.push({
    id: 'stack',
    name: 'Stack',
    blurb: 'Drop each sliding block on the tower. Overhangs get trimmed off.',
    icon: '🧱',
    controls: 'Space or click to drop',
    create(stage, io) {
      const W = 360;
      const H = 480;
      const BH = 24;
      const { c, ctx } = canvas(W, H);
      stage.append(c);
      const P = palette(stage);
      const layers = [{ x: 80, w: 200 }];
      let cur = { x: 0, w: 200, dir: 1, speed: 150 };
      let score = 0;
      let cam = 0;
      let done = false;
      let flash = 0;

      function drop() {
        if (done) return;
        const top = layers[layers.length - 1];
        // Within a few pixels counts as perfect: snap, and keep the full width.
        if (Math.abs(cur.x - top.x) < 4) {
          cur.x = top.x;
          flash = 0.35;
        }
        const left = Math.max(cur.x, top.x);
        const right = Math.min(cur.x + cur.w, top.x + top.w);
        if (right - left < 1) {
          done = true;
          return io.over(score, 'Missed the tower!');
        }
        layers.push({ x: left, w: right - left });
        score++;
        io.score(score);
        const w = right - left;
        const fromLeft = score % 2 === 0;
        cur = { x: fromLeft ? 0 : W - w, w, dir: fromLeft ? 1 : -1, speed: Math.min(420, 150 + score * 9) };
      }
      c.addEventListener('pointerdown', drop);
      io.onKey((k) => {
        if (k === ' ' || k === 'Enter' || k === 'ArrowDown') { drop(); return true; }
        return false;
      });

      const stop = loop((dt) => {
        if (!done) {
          cur.x += cur.dir * cur.speed * dt;
          if (cur.x < 0) { cur.x = 0; cur.dir = 1; }
          if (cur.x + cur.w > W) { cur.x = W - cur.w; cur.dir = -1; }
        }
        // The camera follows the tower up once it's tall.
        const want = Math.max(0, (layers.length - 13) * BH);
        cam += (want - cam) * Math.min(1, dt * 6);
        flash = Math.max(0, flash - dt);

        ctx.fillStyle = P.bg;
        ctx.fillRect(0, 0, W, H);
        const yOf = (i) => H - 30 - (i + 1) * BH + cam;
        layers.forEach((l, i) => {
          ctx.fillStyle = P.hues[i % P.hues.length];
          rrect(ctx, l.x, yOf(i), l.w, BH - 3, 6);
        });
        if (!done) {
          ctx.fillStyle = P.hues[layers.length % P.hues.length];
          rrect(ctx, cur.x, yOf(layers.length), cur.w, BH - 3, 6);
        }
        if (flash > 0) {
          ctx.fillStyle = `rgba(255,255,255,${flash})`;
          ctx.fillRect(0, 0, W, H);
        }
      });
      return { destroy: () => { stop(); c.removeEventListener('pointerdown', drop); } };
    },
  });

  /* Pairs (memory) --------------------------------------------------- */
  GAMES.push({
    id: 'pairs',
    name: 'Pairs',
    blurb: 'Flip two cards at a time and find all eight matching pairs.',
    icon: '🃏',
    controls: 'Click the cards',
    lowerIsBetter: true,
    create(stage, io) {
      const faces = shuffle(['🍎', '🚀', '🎧', '📚', '⚽', '🎨', '🧪', '🌙'].flatMap((f) => [f, f]));
      const watch = stopwatch(io);
      let open = [];
      let found = 0;
      let lock = false;
      let timer = 0;
      const grid = h('div', { class: 'sm-pairs' });
      const cards = faces.map((face, i) => {
        const b = h('button', { class: 'sm-pair', type: 'button', 'aria-label': 'Hidden card' }, h('span', {}, face));
        b.addEventListener('click', () => flip(i));
        return b;
      });
      grid.append(...cards);
      stage.append(grid);

      function flip(i) {
        const b = cards[i];
        if (lock || b.classList.contains('open') || b.classList.contains('done')) return;
        watch.begin();
        b.classList.add('open');
        b.setAttribute('aria-label', faces[i]);
        open.push(i);
        if (open.length < 2) return;
        const [a, z] = open;
        open = [];
        if (faces[a] === faces[z]) {
          cards[a].classList.add('done');
          cards[z].classList.add('done');
          found++;
          if (found === faces.length / 2) {
            watch.stop();
            const t = watch.secs();
            io.score(t);
            io.over(t, 'All pairs found!');
          }
        } else {
          lock = true;
          timer = setTimeout(() => {
            for (const j of [a, z]) {
              cards[j].classList.remove('open');
              cards[j].setAttribute('aria-label', 'Hidden card');
            }
            lock = false;
          }, 750);
        }
      }
      return { destroy: () => { watch.stop(); clearTimeout(timer); } };
    },
  });

  /* Echo (repeat the pattern) ---------------------------------------- */
  GAMES.push({
    id: 'echo',
    name: 'Echo',
    blurb: 'Watch the pads light up, then repeat the pattern. It grows every round.',
    icon: '🔁',
    controls: 'Click the pads, or keys 1 to 4',
    create(stage, io) {
      const P = palette(stage);
      const colours = [P.hues[0], P.hues[3], P.hues[5], P.hues[2]];
      const seq = [];
      let pos = 0;
      let listening = false;
      let score = 0;
      let dead = false;
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };

      const status = h('p', { class: 'sm-game-status' }, 'Watch…');
      const pads = colours.map((col, i) => {
        const b = h('button', { class: 'sm-echo-pad', type: 'button', style: { '--c': col }, 'aria-label': `Pad ${i + 1}` }, String(i + 1));
        b.addEventListener('click', () => press(i));
        return b;
      });
      stage.append(h('div', { class: 'sm-echo-wrap' }, h('div', { class: 'sm-echo' }, pads), status));

      const light = (i, ms) => {
        pads[i].classList.add('lit');
        later(() => pads[i].classList.remove('lit'), ms);
      };
      function playSeq() {
        listening = false;
        status.textContent = 'Watch…';
        const on = Math.max(220, 480 - seq.length * 18);
        seq.forEach((p, k) => later(() => light(p, on), 500 + k * (on + 160)));
        later(() => { listening = true; pos = 0; status.textContent = 'Your turn'; }, 500 + seq.length * (on + 160));
      }
      function nextRound() {
        seq.push(rand(4));
        playSeq();
      }
      function press(i) {
        if (!listening || dead) return;
        light(i, 200);
        if (i !== seq[pos]) {
          dead = true;
          listening = false;
          status.textContent = 'Not quite!';
          return io.over(score, `You remembered ${score} in a row`);
        }
        pos++;
        if (pos === seq.length) {
          score = seq.length;
          io.score(score);
          listening = false;
          status.textContent = 'Nice!';
          later(nextRound, 700);
        }
      }
      io.onKey((k) => {
        const n = '1234'.indexOf(k);
        if (n < 0) return false;
        press(n);
        return true;
      });
      later(nextRound, 300);
      return { destroy: () => { for (const t of timers) clearTimeout(t); } };
    },
  });

  /* Dodge ------------------------------------------------------------ */
  GAMES.push({
    id: 'dodge',
    name: 'Dodge',
    blurb: 'Rocks are falling. Slide left and right and stay out of the way.',
    icon: '☄️',
    controls: '← → or A D, or move the mouse',
    create(stage, io) {
      const W = 380;
      const H = 480;
      const { c, ctx } = canvas(W, H);
      stage.append(c);
      const P = palette(stage);
      const me = { x: W / 2, w: 34, h: 16 };
      let rocks = [];
      let spawn = 0;
      let t = 0;
      let score = 0;
      let dead = false;
      let left = false;
      let right = false;
      let mouseX = null;

      io.onKey((k, down) => {
        if (k === 'ArrowLeft' || k === 'a') { left = down; mouseX = null; return true; }
        if (k === 'ArrowRight' || k === 'd') { right = down; mouseX = null; return true; }
        return false;
      }, true);
      const onMove = (e) => {
        const r = c.getBoundingClientRect();
        mouseX = ((e.clientX - r.left) / r.width) * W;
      };
      c.addEventListener('pointermove', onMove);

      const stop = loop((dt) => {
        if (!dead) {
          t += dt;
          const speed = 300;
          if (mouseX != null) me.x += clamp(mouseX - me.x, -speed * dt * 1.6, speed * dt * 1.6);
          else me.x += ((right ? 1 : 0) - (left ? 1 : 0)) * speed * dt;
          me.x = clamp(me.x, me.w / 2, W - me.w / 2);

          spawn -= dt;
          if (spawn <= 0) {
            spawn = Math.max(0.16, 0.7 - t * 0.012);
            const s = 14 + rand(22);
            rocks.push({ x: rand(W - s), y: -s, s, vy: 150 + rand(90) + t * 6 });
          }
          for (const r of rocks) r.y += r.vy * dt;
          const before = rocks.length;
          rocks = rocks.filter((r) => r.y < H);
          if (rocks.length < before) {
            score += before - rocks.length;
            io.score(score);
          }
          const py = H - 36;
          if (rocks.some((r) => r.x < me.x + me.w / 2 && r.x + r.s > me.x - me.w / 2 && r.y < py + me.h && r.y + r.s > py)) {
            dead = true;
            io.over(score, 'Hit by a rock!');
          }
        }
        ctx.fillStyle = P.bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = P.line;
        ctx.fillRect(0, H - 18, W, 2);
        ctx.fillStyle = P.bad;
        for (const r of rocks) rrect(ctx, r.x, r.y, r.s, r.s, 5);
        ctx.fillStyle = P.accent;
        rrect(ctx, me.x - me.w / 2, H - 36, me.w, me.h, 6);
      });
      return { destroy: () => { stop(); c.removeEventListener('pointermove', onMove); } };
    },
  });

  /* Climb ------------------------------------------------------------ */
  GAMES.push({
    id: 'climb',
    name: 'Climb',
    blurb: 'Bounce from ledge to ledge and see how high you can get.',
    icon: '🧗',
    controls: '← → or A D (you can wrap round the sides)',
    create(stage, io) {
      const W = 360;
      const H = 520;
      const { c, ctx } = canvas(W, H);
      stage.append(c);
      const P = palette(stage);
      const PW = 74;
      const me = { x: W / 2, y: H - 80, vy: -700, r: 12 };
      let plats = [];
      for (let y = H - 30; y > -40; y -= 64) plats.push({ x: rand(W - PW), y, vx: 0 });
      plats[0].x = W / 2 - PW / 2;
      let height = 0;
      let score = 0;
      let dead = false;
      let left = false;
      let right = false;

      io.onKey((k, down) => {
        if (k === 'ArrowLeft' || k === 'a') { left = down; return true; }
        if (k === 'ArrowRight' || k === 'd') { right = down; return true; }
        return false;
      }, true);

      const stop = loop((dt) => {
        if (!dead) {
          me.x += ((right ? 1 : 0) - (left ? 1 : 0)) * 320 * dt;
          if (me.x < -me.r) me.x = W + me.r;
          if (me.x > W + me.r) me.x = -me.r;
          const prevY = me.y;
          me.vy += 1500 * dt;
          me.y += me.vy * dt;
          // Land only while falling, from above the ledge.
          if (me.vy > 0) {
            for (const p of plats) {
              if (prevY + me.r <= p.y && me.y + me.r >= p.y && me.x > p.x - 6 && me.x < p.x + PW + 6) {
                me.y = p.y - me.r;
                me.vy = -720;
                break;
              }
            }
          }
          for (const p of plats) {
            if (!p.vx) continue;
            p.x += p.vx * dt;
            if (p.x < 0 || p.x + PW > W) p.vx = -p.vx;
          }
          // Scroll the world down as you climb.
          const line = H * 0.4;
          if (me.y < line) {
            const d = line - me.y;
            me.y = line;
            height += d;
            for (const p of plats) p.y += d;
            score = Math.floor(height / 10);
            io.score(score);
          }
          plats = plats.filter((p) => p.y < H + 10);
          let top = Math.min(...plats.map((p) => p.y));
          while (top > -40) {
            top -= 58 + rand(Math.min(60, 20 + score / 20));
            const moving = score > 150 && Math.random() < Math.min(0.45, score / 1500);
            plats.push({ x: rand(W - PW), y: top, vx: moving ? (Math.random() < 0.5 ? -1 : 1) * (60 + rand(60)) : 0 });
          }
          if (me.y - me.r > H) {
            dead = true;
            io.over(score, 'You fell!');
          }
        }
        ctx.fillStyle = P.bg;
        ctx.fillRect(0, 0, W, H);
        for (const p of plats) {
          ctx.fillStyle = p.vx ? P.warn : P.good;
          rrect(ctx, p.x, p.y, PW, 10, 5);
        }
        ctx.fillStyle = P.accent;
        ctx.beginPath();
        ctx.arc(me.x, me.y, me.r, 0, Math.PI * 2);
        ctx.fill();
      });
      return { destroy: stop };
    },
  });

  /* Switch (toggle puzzle) -------------------------------------------- */
  GAMES.push({
    id: 'switch',
    name: 'Switch',
    blurb: 'Each tap flips a light and its neighbours. Turn every light off.',
    icon: '💡',
    controls: 'Click the lights',
    lowerIsBetter: true,
    create(stage, io) {
      const N = 5;
      const on = new Array(N * N).fill(false);
      const watch = stopwatch(io);
      let moves = 0;
      const toggle = (i) => {
        const x = i % N;
        const y = Math.floor(i / N);
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < N && ny < N) on[ny * N + nx] = !on[ny * N + nx];
        }
      };
      // Scramble with random taps from the solved board, so it's always solvable.
      do {
        for (let k = 0; k < 9 + rand(6); k++) toggle(rand(N * N));
      } while (!on.some(Boolean));

      const status = h('p', { class: 'sm-game-status' }, 'Moves: 0');
      const cells = on.map((_, i) => {
        const b = h('button', { class: 'sm-switch-cell', type: 'button', 'aria-label': `Light ${i + 1}` });
        b.addEventListener('click', () => {
          watch.begin();
          toggle(i);
          moves++;
          status.textContent = `Moves: ${moves}`;
          paint();
          if (!on.some(Boolean)) {
            watch.stop();
            const t = watch.secs();
            io.score(t);
            io.over(t, `All dark in ${moves} moves!`);
          }
        });
        return b;
      });
      const paint = () => cells.forEach((b, i) => {
        b.classList.toggle('on', on[i]);
        b.setAttribute('aria-pressed', String(on[i]));
      });
      paint();
      stage.append(h('div', { class: 'sm-echo-wrap' }, h('div', { class: 'sm-switch' }, cells), status));
      return { destroy: () => watch.stop() };
    },
  });

  /* Type Rain -------------------------------------------------------- */
  const WORDS = ('pencil ruler paper essay atom cell graph poem verse chapter planet orbit energy ' +
    'fraction decimal angle volume source quote theme debate canvas sketch rhythm tempo ' +
    'lens prism magnet circuit fossil climate river delta valley summit island harbour ' +
    'library locker recess lunch bell timetable homework project notes revise quiz exam ' +
    'garden rocket comet galaxy pixel binary robot sensor bridge tower castle legend').split(' ');

  GAMES.push({
    id: 'typerain',
    name: 'Type Rain',
    blurb: 'Words are falling. Type each one before it lands. Three misses and it’s over.',
    icon: '⌨️',
    controls: 'Just type · Backspace to fix',
    create(stage, io) {
      const W = 520;
      const H = 440;
      const { c, ctx } = canvas(W, H);
      stage.append(c);
      const P = palette(stage);
      let drops = [];
      let typed = '';
      let spawn = 0.4;
      let t = 0;
      let score = 0;
      let lives = 3;
      let dead = false;
      let shake = 0;
      ctx.font = '600 18px system-ui, sans-serif';

      io.onKey((k) => {
        if (dead) return false;
        if (k === 'Backspace') { typed = typed.slice(0, -1); return true; }
        if (k === 'Enter' || k === 'Escape') { typed = ''; return k === 'Enter'; }
        if (!/^[a-z]$/.test(k)) return false;
        const attempt = typed + k;
        if (drops.some((d) => d.word.startsWith(attempt))) typed = attempt;
        else if (drops.some((d) => d.word.startsWith(k))) typed = k; // start a new word instead
        else { shake = 0.2; return true; }
        const hit = drops.find((d) => d.word === typed);
        if (hit) {
          drops = drops.filter((d) => d !== hit);
          typed = '';
          score++;
          io.score(score);
        }
        return true;
      });

      const stop = loop((dt) => {
        if (!dead) {
          t += dt;
          spawn -= dt;
          if (spawn <= 0) {
            spawn = Math.max(0.9, 2.3 - t * 0.02);
            const word = WORDS[rand(WORDS.length)];
            const w = ctx.measureText(word).width;
            drops.push({ word, x: 10 + rand(Math.max(1, W - w - 20)), y: 0, vy: 34 + t * 0.9 + rand(14) });
          }
          for (const d of drops) d.y += d.vy * dt;
          const landed = drops.filter((d) => d.y > H - 40);
          if (landed.length) {
            drops = drops.filter((d) => !landed.includes(d));
            if (landed.some((d) => d.word.startsWith(typed))) typed = '';
            lives -= landed.length;
            if (lives <= 0) {
              dead = true;
              io.over(score, `Rained out! ${score} words`);
            }
          }
          shake = Math.max(0, shake - dt);
        }
        ctx.fillStyle = P.bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = P.line;
        ctx.fillRect(0, H - 40, W, 2);
        ctx.textBaseline = 'top';
        for (const d of drops) {
          const match = typed && d.word.startsWith(typed);
          ctx.fillStyle = P.text;
          ctx.fillText(d.word, d.x, d.y);
          if (match) {
            ctx.fillStyle = P.accent;
            ctx.fillText(typed, d.x, d.y);
          }
        }
        const jx = shake > 0 ? Math.sin(shake * 80) * 4 : 0;
        ctx.fillStyle = P.accent;
        ctx.fillText(typed ? `› ${typed}` : '› type a word', 14 + jx, H - 30);
        ctx.fillStyle = P.bad;
        ctx.textAlign = 'right';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 14, H - 30);
        ctx.textAlign = 'left';
      });
      return { destroy: stop };
    },
  });

  /* Sprint (mental maths) -------------------------------------------- */
  GAMES.push({
    id: 'sprint',
    name: 'Sprint',
    blurb: 'Sixty seconds of quick maths. How many can you get right?',
    icon: '➗',
    controls: 'Type the answer, then Enter',
    create(stage, io) {
      const LEN = 60;
      let left = LEN;
      let score = 0;
      let answer = 0;
      let started = false;
      let done = false;
      let tick = 0;

      const q = h('div', { class: 'sm-sprint-q' }, '');
      const input = h('input', { class: 'sm-sprint-in', type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Your answer', placeholder: '?' });
      const bar = h('i', {});
      const clock = h('span', {}, `${LEN}s`);
      stage.append(h('div', { class: 'sm-sprint' },
        h('div', { class: 'sm-sprint-bar' }, bar),
        h('p', { class: 'sm-game-status' }, clock, ' left'),
        q, input,
        h('p', { class: 'sm-sprint-hint' }, 'The clock starts with your first answer.')));

      function newQuestion() {
        // Harder numbers as your score climbs.
        const lvl = Math.min(4, Math.floor(score / 6));
        const op = rand(lvl >= 1 ? 4 : 2);
        let a, b, text;
        if (op === 0) { a = 2 + rand(10 + lvl * 15); b = 2 + rand(10 + lvl * 15); answer = a + b; text = `${a} + ${b}`; }
        else if (op === 1) { a = 5 + rand(15 + lvl * 15); b = 1 + rand(a); answer = a - b; text = `${a} − ${b}`; }
        else if (op === 2) { a = 2 + rand(8 + lvl); b = 2 + rand(8 + lvl); answer = a * b; text = `${a} × ${b}`; }
        else { b = 2 + rand(8 + lvl); answer = 2 + rand(9 + lvl); a = b * answer; text = `${a} ÷ ${b}`; }
        q.textContent = text;
      }
      function start() {
        started = true;
        tick = setInterval(() => {
          left--;
          clock.textContent = `${left}s`;
          bar.style.width = `${(left / LEN) * 100}%`;
          if (left <= 0) {
            clearInterval(tick);
            done = true;
            input.disabled = true;
            io.over(score, `Time! ${score} right`);
          }
        }, 1000);
      }
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || done) return;
        const v = input.value.trim();
        if (!v) return;
        if (!started) start();
        const ok = Number(v) === answer;
        if (ok) { score++; io.score(score); }
        input.classList.remove('good', 'bad');
        void input.offsetWidth; // restart the flash
        input.classList.add(ok ? 'good' : 'bad');
        input.value = '';
        newQuestion();
      });
      newQuestion();
      setTimeout(() => input.focus(), 50);
      return { destroy: () => clearInterval(tick) };
    },
  });
})();

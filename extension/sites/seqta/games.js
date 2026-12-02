/*
 * SchoolMod Games: a small arcade inside SEQTA, at #?page=/schoolmod-games.
 *
 * Six original games in classic genres, drawn in the current theme's colours.
 * High scores are kept on this device (chrome.storage.local). Leaving the page
 * stops every timer and key listener, so nothing runs in the background.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const { h, svg } = SM.dom;
  const ROUTE = '/schoolmod-games';
  const BEST_KEY = 'smGamesBest';

  /* ---------- shared bits ---------- */
  const rand = (n) => Math.floor(Math.random() * n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /** Theme colours as plain strings, read once per game from the page. */
  function palette(el) {
    const cs = getComputedStyle(el);
    const parts = (v, fb) => (cs.getPropertyValue(v).trim() || fb);
    const rgb = (v, fb) => `rgb(${parts(v, fb)})`;
    return {
      bg: rgb('--sm-crust', '238,240,244'),
      panel: rgb('--sm-mantle', '255,255,255'),
      line: `rgba(${parts('--sm-text', '30,30,46')}, 0.08)`,
      text: rgb('--sm-text', '30,30,46'),
      sub: rgb('--sm-sub', '108,111,133'),
      accent: cs.getPropertyValue('--sm-accent').trim() || '#1e66f5',
      good: '#a6e3a1',
      warn: '#f9e2af',
      bad: '#f38ba8',
      hues: ['#f38ba8', '#fab387', '#f9e2af', '#a6e3a1', '#94e2d5', '#89b4fa', '#b4befe', '#cba6f7'],
    };
  }

  /** A crisp canvas at the screen's pixel density, drawn in CSS pixels. */
  function canvas(w, hgt) {
    const c = h('canvas', { class: 'sm-game-canvas', width: w, height: hgt });
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = w * dpr;
    c.height = hgt * dpr;
    c.style.width = w + 'px';
    c.style.aspectRatio = `${w} / ${hgt}`;
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    return { c, ctx, w, h: hgt };
  }

  /** requestAnimationFrame loop with a seconds delta, capped so a stalled tab doesn't teleport things. */
  function loop(step) {
    let last = performance.now();
    let id = 0;
    let alive = true;
    const frame = (t) => {
      if (!alive) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      step(dt);
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(id); };
  }

  const rrect = (ctx, x, y, w, hh, r) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, hh, r);
    ctx.fill();
  };

  /* ---------- the games ----------
   * Each: { id, name, blurb, icon, controls, lowerIsBetter?, create(stage, io) }
   * create() returns { destroy() }. io.score(n) shows the live score,
   * io.over(finalScore, message) ends the round. Key events arrive via
   * io.onKey(fn) so the arcade can remove every listener on exit. */
  const GAMES = [];

  /* Snake ------------------------------------------------------------ */
  GAMES.push({
    id: 'snake',
    name: 'Snake',
    blurb: 'Eat, grow longer, and keep clear of your own tail.',
    icon: '🐍',
    controls: 'Arrow keys or WASD',
    create(stage, io) {
      const N = 20;
      const S = 22;
      const { c, ctx } = canvas(N * S, N * S);
      stage.append(c);
      const P = palette(stage);
      let snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
      let dir = { x: 1, y: 0 };
      let next = dir;
      let food = place();
      let acc = 0;
      let score = 0;
      let dead = false;

      function place() {
        for (;;) {
          const f = { x: rand(N), y: rand(N) };
          if (!snake.some((s) => s.x === f.x && s.y === f.y)) return f;
        }
      }
      io.onKey((k) => {
        const map = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
        const m = map[k.length === 1 ? k.toLowerCase() : k];
        if (m && !(m[0] === -dir.x && m[1] === -dir.y)) next = { x: m[0], y: m[1] };
        return !!m;
      });
      const stop = loop((dt) => {
        if (dead) return;
        acc += dt;
        const speed = Math.max(0.06, 0.12 - score * 0.002); // a little faster with every apple
        while (acc >= speed) {
          acc -= speed;
          dir = next;
          const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
          if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || snake.some((s) => s.x === head.x && s.y === head.y)) {
            dead = true;
            return io.over(score, 'Crashed!');
          }
          snake.unshift(head);
          if (head.x === food.x && head.y === food.y) {
            score++;
            io.score(score);
            food = place();
          } else snake.pop();
        }
        ctx.fillStyle = P.bg;
        ctx.fillRect(0, 0, N * S, N * S);
        ctx.fillStyle = P.line;
        for (let i = 0; i < N; i++) for (let j = (i % 2); j < N; j += 2) ctx.fillRect(i * S, j * S, S, S);
        ctx.fillStyle = P.bad;
        ctx.beginPath();
        ctx.arc(food.x * S + S / 2, food.y * S + S / 2, S * 0.38, 0, Math.PI * 2);
        ctx.fill();
        snake.forEach((s, i) => {
          ctx.fillStyle = i === 0 ? P.accent : P.good;
          rrect(ctx, s.x * S + 2, s.y * S + 2, S - 4, S - 4, 6);
        });
      });
      return { destroy: stop };
    },
  });

  /* Merge (slide and combine tiles) ---------------------------------- */
  GAMES.push({
    id: 'merge',
    name: 'Merge',
    blurb: 'Slide the tiles. Equal numbers join. Can you reach 2048?',
    icon: '🔢',
    controls: 'Arrow keys or WASD',
    create(stage, io) {
      const grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
      let score = 0;
      const board = h('div', { class: 'sm-merge' });
      stage.append(board);

      const empty = () => grid.flatMap((r, y) => r.map((v, x) => (v ? null : [x, y]))).filter(Boolean);
      const spawn = () => {
        const e = empty();
        if (!e.length) return;
        const [x, y] = e[rand(e.length)];
        grid[y][x] = Math.random() < 0.9 ? 2 : 4;
      };
      // Slide one line toward index 0, merging each pair once.
      const slide = (line) => {
        const vals = line.filter(Boolean);
        const out = [];
        for (let i = 0; i < vals.length; i++) {
          if (vals[i] === vals[i + 1]) {
            out.push(vals[i] * 2);
            score += vals[i] * 2;
            i++;
          } else out.push(vals[i]);
        }
        while (out.length < 4) out.push(0);
        return out;
      };
      const canMove = () =>
        empty().length > 0 ||
        grid.some((r, y) => r.some((v, x) => (x < 3 && v === r[x + 1]) || (y < 3 && v === grid[y + 1][x])));

      function move(dx, dy) {
        const before = JSON.stringify(grid);
        for (let i = 0; i < 4; i++) {
          // Read each row/column in the direction of travel, slide, write back.
          const idx = [0, 1, 2, 3].map((j) => (dx ? [dx > 0 ? 3 - j : j, i] : [i, dy > 0 ? 3 - j : j]));
          const merged = slide(idx.map(([x, y]) => grid[y][x]));
          idx.forEach(([x, y], j) => (grid[y][x] = merged[j]));
        }
        if (JSON.stringify(grid) === before) return;
        spawn();
        io.score(score);
        draw();
        if (!canMove()) io.over(score, grid.flat().some((v) => v >= 2048) ? 'You made 2048!' : 'No moves left');
      }
      function draw() {
        board.replaceChildren(...grid.flat().map((v) =>
          h('div', { class: 'sm-merge-tile' + (v ? '' : ' empty'), style: v ? { '--t': Math.log2(v) } : null }, v ? String(v) : '')));
      }
      io.onKey((k) => {
        const m = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[k.length === 1 ? k.toLowerCase() : k];
        if (m) move(m[0], m[1]);
        return !!m;
      });
      spawn();
      spawn();
      draw();
      return { destroy() {} };
    },
  });

  /* Bricks ------------------------------------------------------------ */
  GAMES.push({
    id: 'bricks',
    name: 'Bricks',
    blurb: 'Bounce the ball and break every brick. Three lives.',
    icon: '🧱',
    controls: 'Mouse or ← →  ·  Space to launch',
    create(stage, io) {
      const W = 480;
      const H = 380;
      const { c, ctx } = canvas(W, H);
      stage.append(c);
      const P = palette(stage);
      const COLS = 8;
      const ROWS = 5;
      const BW = (W - 20) / COLS;
      const pad = { w: 84, x: W / 2 - 42, y: H - 22 };
      let ball;
      let bricks;
      let lives = 3;
      let score = 0;
      let level = 1;
      let held = { left: false, right: false };
      let done = false;

      const build = () => {
        bricks = [];
        for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) bricks.push({ x: 10 + col * BW, y: 40 + r * 20, alive: true, hue: P.hues[r % P.hues.length] });
      };
      const reset = () => { ball = { x: pad.x + pad.w / 2, y: pad.y - 8, vx: 0, vy: 0, stuck: true }; };
      const launch = () => {
        if (!ball.stuck) return;
        const sp = 280 + level * 25;
        ball.vx = sp * 0.55 * (Math.random() < 0.5 ? -1 : 1);
        ball.vy = -sp;
        ball.stuck = false;
      };
      build();
      reset();

      const onMouse = (e) => {
        const r = c.getBoundingClientRect();
        pad.x = clamp(((e.clientX - r.left) / r.width) * W - pad.w / 2, 0, W - pad.w);
      };
      c.addEventListener('mousemove', onMouse);
      c.addEventListener('click', launch);
      io.onKey((k, down) => {
        if (k === 'ArrowLeft' || k === 'a') held.left = down;
        else if (k === 'ArrowRight' || k === 'd') held.right = down;
        else if (k === ' ' && down) launch();
        else return false;
        return true;
      }, true);

      const stop = loop((dt) => {
        if (done) return;
        pad.x = clamp(pad.x + ((held.right ? 1 : 0) - (held.left ? 1 : 0)) * 420 * dt, 0, W - pad.w);
        if (ball.stuck) {
          ball.x = pad.x + pad.w / 2;
        } else {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          if (ball.x < 6 || ball.x > W - 6) { ball.vx *= -1; ball.x = clamp(ball.x, 6, W - 6); }
          if (ball.y < 6) { ball.vy = Math.abs(ball.vy); }
          // Paddle: the further from centre you hit, the steeper the bounce.
          if (ball.vy > 0 && ball.y > pad.y - 6 && ball.y < pad.y + 8 && ball.x > pad.x - 4 && ball.x < pad.x + pad.w + 4) {
            const t = (ball.x - (pad.x + pad.w / 2)) / (pad.w / 2);
            const sp = Math.hypot(ball.vx, ball.vy);
            ball.vx = sp * 0.8 * t;
            ball.vy = -Math.sqrt(Math.max(1, sp * sp - ball.vx * ball.vx));
          }
          for (const b of bricks) {
            if (!b.alive || ball.x < b.x - 6 || ball.x > b.x + BW - 4 + 6 || ball.y < b.y - 6 || ball.y > b.y + 16 + 6) continue;
            b.alive = false;
            score += 10;
            io.score(score);
            // Bounce off whichever side was hit: the smaller overlap.
            const ox = Math.min(Math.abs(ball.x - b.x), Math.abs(ball.x - (b.x + BW - 4)));
            const oy = Math.min(Math.abs(ball.y - b.y), Math.abs(ball.y - (b.y + 16)));
            if (ox < oy) ball.vx *= -1; else ball.vy *= -1;
            break;
          }
          if (bricks.every((b) => !b.alive)) { level++; build(); reset(); }
          if (ball.y > H + 10) {
            lives--;
            if (lives <= 0) { done = true; return io.over(score, 'Out of balls'); }
            reset();
          }
        }
        ctx.fillStyle = P.bg;
        ctx.fillRect(0, 0, W, H);
        for (const b of bricks) if (b.alive) { ctx.fillStyle = b.hue; rrect(ctx, b.x, b.y, BW - 4, 16, 4); }
        ctx.fillStyle = P.accent;
        rrect(ctx, pad.x, pad.y, pad.w, 10, 5);
        ctx.fillStyle = P.text;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = P.sub;
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`Lives ${'●'.repeat(lives)}   Level ${level}`, 10, 22);
        if (ball.stuck) { ctx.textAlign = 'center'; ctx.fillText('Click or press Space to launch', W / 2, H / 2 + 40); ctx.textAlign = 'left'; }
      });
      return { destroy() { stop(); c.removeEventListener('mousemove', onMouse); c.removeEventListener('click', launch); } };
    },
  });

  /* Rally (paddle duel) --------------------------------------------- */
  GAMES.push({
    id: 'rally',
    name: 'Rally',
    blurb: 'Paddle duel against the computer. First to 7 wins.',
    icon: '🏓',
    controls: 'Mouse or ↑ ↓ (W S)',
    create(stage, io) {
      const W = 520;
      const H = 320;
      const { c, ctx } = canvas(W, H);
      stage.append(c);
      const P = palette(stage);
      const PH = 64;
      const you = { y: H / 2 - PH / 2 };
      const cpu = { y: H / 2 - PH / 2 };
      let pts = { you: 0, cpu: 0 };
      let ball;
      let held = { up: false, down: false };
      let pause = 0.8;
      let done = false;

      const serve = (toward) => {
        const ang = (Math.random() - 0.5) * 0.8;
        ball = { x: W / 2, y: H / 2, vx: Math.cos(ang) * 260 * toward, vy: Math.sin(ang) * 260 };
        pause = 0.8;
      };
      serve(Math.random() < 0.5 ? -1 : 1);
      const onMouse = (e) => {
        const r = c.getBoundingClientRect();
        you.y = clamp(((e.clientY - r.top) / r.height) * H - PH / 2, 0, H - PH);
      };
      c.addEventListener('mousemove', onMouse);
      io.onKey((k, down) => {
        if (k === 'ArrowUp' || k === 'w') held.up = down;
        else if (k === 'ArrowDown' || k === 's') held.down = down;
        else return false;
        return true;
      }, true);

      const hit = (p, x, dir) => {
        if (ball.y < p.y - 6 || ball.y > p.y + PH + 6) return;
        const t = (ball.y - (p.y + PH / 2)) / (PH / 2);
        const sp = Math.min(620, Math.hypot(ball.vx, ball.vy) * 1.06); // every hit a bit faster
        ball.vx = Math.cos(t * 0.9) * sp * dir;
        ball.vy = Math.sin(t * 0.9) * sp;
        ball.x = x;
      };
      const stop = loop((dt) => {
        if (done) return;
        you.y = clamp(you.y + ((held.down ? 1 : 0) - (held.up ? 1 : 0)) * 360 * dt, 0, H - PH);
        // The CPU is good but slow to react, so it's beatable.
        const target = ball.y - PH / 2;
        cpu.y = clamp(cpu.y + clamp(target - cpu.y, -230 * dt, 230 * dt), 0, H - PH);
        if (pause > 0) pause -= dt;
        else {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          if (ball.y < 6 || ball.y > H - 6) { ball.vy *= -1; ball.y = clamp(ball.y, 6, H - 6); }
          // Wide catch zones: at top speed a slow frame can carry the ball
          // ~30px, which would tunnel straight through a narrow one.
          if (ball.vx < 0 && ball.x < 30 && ball.x > 0) hit(you, 30, 1);
          if (ball.vx > 0 && ball.x > W - 30 && ball.x < W) hit(cpu, W - 30, -1);
          if (ball.x < -10 || ball.x > W + 10) {
            const youScored = ball.x > W;
            pts[youScored ? 'you' : 'cpu']++;
            io.score(pts.you);
            if (pts.you >= 7 || pts.cpu >= 7) { done = true; return io.over(pts.you, pts.you >= 7 ? `You win ${pts.you}–${pts.cpu}!` : `CPU wins ${pts.cpu}–${pts.you}`); }
            serve(youScored ? 1 : -1);
          }
        }
        ctx.fillStyle = P.bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = P.line;
        for (let y = 8; y < H; y += 22) ctx.fillRect(W / 2 - 2, y, 4, 12);
        ctx.fillStyle = P.sub;
        ctx.font = '800 44px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pts.you, W / 2 - 60, 56);
        ctx.fillText(pts.cpu, W / 2 + 60, 56);
        ctx.textAlign = 'left';
        ctx.fillStyle = P.accent;
        rrect(ctx, 16, you.y, 10, PH, 5);
        ctx.fillStyle = P.bad;
        rrect(ctx, W - 26, cpu.y, 10, PH, 5);
        ctx.fillStyle = P.text;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2);
        ctx.fill();
      });
      return { destroy() { stop(); c.removeEventListener('mousemove', onMouse); } };
    },
  });

  /* Mines ------------------------------------------------------------- */
  GAMES.push({
    id: 'mines',
    name: 'Mines',
    blurb: 'Clear the field without hitting a mine. Numbers count the mines next door.',
    icon: '💣',
    controls: 'Click to dig · Right-click to flag',
    lowerIsBetter: true, // best = fastest time
    create(stage, io) {
      const N = 9;
      const MINES = 10;
      const cells = Array.from({ length: N * N }, () => ({ mine: false, open: false, flag: false, n: 0 }));
      let started = 0;
      let timer = 0;
      let over = false;
      const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? null : cells[y * N + x]);
      const around = (i) => {
        const x = i % N;
        const y = Math.floor(i / N);
        const out = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) { const c = at(x + dx, y + dy); if (c) out.push((y + dy) * N + x + dx); }
        return out;
      };
      // Mines are laid after the first click, never on or next to it.
      function lay(first) {
        const safe = new Set([first, ...around(first)]);
        let laid = 0;
        while (laid < MINES) {
          const i = rand(N * N);
          if (safe.has(i) || cells[i].mine) continue;
          cells[i].mine = true;
          laid++;
        }
        cells.forEach((c, i) => (c.n = around(i).filter((j) => cells[j].mine).length));
      }
      const board = h('div', { class: 'sm-mines', style: { '--n': N } });
      stage.append(board);
      const secs = () => (started ? Math.floor((performance.now() - started) / 1000) : 0);

      function open(i) {
        const c = cells[i];
        if (c.open || c.flag) return;
        c.open = true;
        if (c.n === 0 && !c.mine) around(i).forEach(open); // flood-fill empty areas
      }
      function click(i, flag) {
        if (over) return;
        if (!started) {
          if (flag) return;
          lay(i);
          started = performance.now();
          timer = setInterval(() => io.score(secs()), 500);
        }
        const c = cells[i];
        if (flag) { if (!c.open) c.flag = !c.flag; }
        else if (c.mine && !c.flag) {
          over = true;
          cells.forEach((x) => { if (x.mine) x.open = true; });
          clearInterval(timer);
          draw(i);
          return io.over(null, 'Boom! Try again');
        } else open(i);
        draw();
        if (cells.every((x) => x.mine || x.open)) {
          over = true;
          clearInterval(timer);
          io.over(secs(), `Cleared in ${secs()}s!`);
        }
      }
      function draw(boom) {
        board.replaceChildren(...cells.map((c, i) =>
          h('button', {
            class: 'sm-mine' + (c.open ? ' open' : '') + (c.open && c.mine ? ' mine' : '') + (i === boom ? ' boom' : ''),
            'data-n': c.open && !c.mine && c.n ? c.n : null,
            'aria-label': c.open ? (c.mine ? 'mine' : String(c.n)) : c.flag ? 'flagged' : 'hidden',
            onclick: () => click(i, false),
            oncontextmenu: (e) => { e.preventDefault(); click(i, true); },
          }, c.open ? (c.mine ? '✹' : c.n || '') : c.flag ? '⚑' : '')));
      }
      draw();
      io.score(0);
      return { destroy() { clearInterval(timer); } };
    },
  });

  /* Glide (fly through the gates) ------------------------------------ */
  GAMES.push({
    id: 'glide',
    name: 'Glide',
    blurb: 'Keep your paper plane in the air and slip through the gates.',
    icon: '✈️',
    controls: 'Space, ↑ or click to lift',
    create(stage, io) {
      const W = 380;
      const H = 480;
      const { c, ctx } = canvas(W, H);
      stage.append(c);
      const P = palette(stage);
      const plane = { x: 90, y: H / 2, vy: 0 };
      let gates = [];
      let spawn = 0;
      let score = 0;
      let begun = false;
      let done = false;
      const GAP = 150;
      const GW = 54;

      const lift = () => {
        if (done) return;
        begun = true;
        plane.vy = -380;
      };
      c.addEventListener('mousedown', lift);
      io.onKey((k, down) => {
        if (k !== ' ' && k !== 'ArrowUp' && k !== 'w') return false;
        if (down) lift();
        return true;
      }, true);

      const stop = loop((dt) => {
        if (done) return;
        if (begun) {
          plane.vy += 1250 * dt;
          plane.y += plane.vy * dt;
          spawn -= dt;
          if (spawn <= 0) {
            spawn = 1.45;
            gates.push({ x: W + 10, top: 60 + rand(H - 120 - GAP), passed: false });
          }
          for (const g of gates) {
            g.x -= 150 * dt;
            if (!g.passed && g.x + GW < plane.x) { g.passed = true; score++; io.score(score); }
            const inX = plane.x + 14 > g.x && plane.x - 14 < g.x + GW;
            if (inX && (plane.y - 9 < g.top || plane.y + 9 > g.top + GAP)) { done = true; return io.over(score, 'Clipped a gate'); }
          }
          gates = gates.filter((g) => g.x > -GW - 10);
          if (plane.y > H - 10 || plane.y < 0) { done = true; return io.over(score, plane.y < 0 ? 'Too high!' : 'Touched down'); }
        } else {
          plane.y = H / 2 + Math.sin(performance.now() / 300) * 6; // bob gently until the first lift
        }
        ctx.fillStyle = P.bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = P.good;
        for (const g of gates) {
          rrect(ctx, g.x, -10, GW, g.top + 10, 8);
          rrect(ctx, g.x, g.top + GAP, GW, H - g.top - GAP + 10, 8);
        }
        // The plane: a folded-paper dart, tilted with its speed.
        ctx.save();
        ctx.translate(plane.x, plane.y);
        ctx.rotate(clamp(plane.vy / 900, -0.5, 0.8));
        ctx.fillStyle = P.text;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-14, -11);
        ctx.lineTo(-7, 0);
        ctx.lineTo(-14, 11);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = P.accent;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-7, 0);
        ctx.lineTo(-14, 11);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (!begun) {
          ctx.fillStyle = P.sub;
          ctx.font = '600 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Press Space or click to start', W / 2, H / 2 + 60);
          ctx.textAlign = 'left';
        }
      });
      return { destroy() { stop(); c.removeEventListener('mousedown', lift); } };
    },
  });

  /* ---------- arcade page ---------- */
  async function loadBest() {
    try { return (await chrome.storage.local.get(BEST_KEY))[BEST_KEY] || {}; } catch { return {}; }
  }
  async function saveBest(id, score, lower) {
    const best = await loadBest();
    const old = best[id];
    const better = old == null || (lower ? score < old : score > old);
    if (better) {
      best[id] = score;
      try { await chrome.storage.local.set({ [BEST_KEY]: best }); } catch { /* storage unavailable: just don't save */ }
    }
    return { best: better ? score : old, isNew: better && old != null };
  }
  const fmtBest = (g, v) => (v == null ? 'No score yet' : g.lowerIsBetter ? `Best ${v}s` : `Best ${v}`);

  function render(container) {
    let active = null; // { game, destroy, keys }
    const keyHandlers = new Set();

    const onKey = (down) => (e) => {
      if (!active) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (down && e.key === 'Escape') { e.preventDefault(); return showArcade(); }
      let used = false;
      for (const fn of keyHandlers) if (fn.up || down) used = fn(k, down) || used;
      // Stop arrows and space scrolling SEQTA while you play.
      if (used || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    };
    const kd = onKey(true);
    const ku = onKey(false);
    addEventListener('keydown', kd, true);
    addEventListener('keyup', ku, true);

    function endGame() {
      active?.destroy?.();
      active = null;
      keyHandlers.clear();
    }

    async function showArcade() {
      endGame();
      const best = await loadBest();
      container.replaceChildren(
        h('div', { id: 'sm-games' },
          h('header', { class: 'sm-games-head' },
            h('h1', {}, 'Arcade'),
            h('p', {}, 'Quick games for a break. High scores stay on this device.')),
          h('div', { class: 'sm-games-grid' }, GAMES.map((g, i) =>
            h('button', { class: 'sm-game-card', style: { '--i': i }, onclick: () => play(g) },
              h('span', { class: 'sm-game-icon', 'aria-hidden': 'true' }, g.icon),
              h('b', {}, g.name),
              h('span', { class: 'sm-game-blurb' }, g.blurb),
              h('span', { class: 'sm-game-best' }, fmtBest(g, best[g.id])))))));
    }

    async function play(g) {
      endGame();
      const best = await loadBest();
      const scoreEl = h('b', {}, g.lowerIsBetter ? '0s' : '0');
      const stage = h('div', { class: 'sm-game-stage' });
      const overlay = h('div', { class: 'sm-game-over', hidden: true });
      container.replaceChildren(
        h('div', { id: 'sm-games' },
          h('header', { class: 'sm-game-bar' },
            h('button', { class: 'sm-btn', onclick: showArcade }, '‹ Arcade'),
            h('h1', {}, g.icon + ' ' + g.name),
            h('div', { class: 'sm-game-scores' },
              h('span', {}, g.lowerIsBetter ? 'Time ' : 'Score ', scoreEl),
              h('span', { class: 'sm-game-best' }, fmtBest(g, best[g.id]))),
            h('button', { class: 'sm-btn', onclick: () => play(g) }, 'Restart')),
          h('div', { class: 'sm-game-wrap' }, stage, overlay),
          h('p', { class: 'sm-game-help' }, g.controls, ' · Esc to leave')));

      const io = {
        score: (n) => { scoreEl.textContent = g.lowerIsBetter ? `${n}s` : String(n); },
        onKey: (fn, wantsKeyUp) => { fn.up = !!wantsKeyUp; keyHandlers.add(fn); },
        over: async (finalScore, message) => {
          const res = finalScore == null ? { best: (await loadBest())[g.id], isNew: false } : await saveBest(g.id, finalScore, g.lowerIsBetter);
          overlay.replaceChildren(
            h('div', { class: 'sm-game-over-box' },
              h('h2', {}, message),
              finalScore != null ? h('p', {}, g.lowerIsBetter ? `Time ${finalScore}s` : `Score ${finalScore}`) : null,
              res.isNew ? h('p', { class: 'sm-new-best' }, 'New best!') : h('p', { class: 'sm-game-best' }, fmtBest(g, res.best)),
              h('div', { class: 'sm-game-over-actions' },
                h('button', { class: 'sm-btn primary', onclick: () => play(g) }, 'Play again'),
                h('button', { class: 'sm-btn', onclick: showArcade }, 'Arcade'))));
          overlay.hidden = false;
          overlay.querySelector('.primary')?.focus();
        },
      };
      active = { game: g, ...g.create(stage, io) };
      stage.querySelector('canvas')?.focus?.();
    }

    showArcade();
    return () => {
      endGame();
      removeEventListener('keydown', kd, true);
      removeEventListener('keyup', ku, true);
    };
  }

  SM.pages.register(ROUTE, {
    id: 'games',
    title: 'Games',
    icon: '<svg width="24" height="24" viewBox="0 0 24 24"><g style="fill: currentcolor;"><path d="M7 7h10a5 5 0 0 1 0 10c-1.6 0-2.4-.8-3.2-1.6-.5-.5-.9-.9-1.8-.9s-1.3.4-1.8.9C9.4 16.2 8.6 17 7 17A5 5 0 0 1 7 7zm0 3v1.5H5.5v1H7V14h1v-1.5h1.5v-1H8V10H7zm9.5.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm2 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/></g></svg>',
    enabled: (s) => !!s.games,
    remountOnSettings: false, // don't restart a game because a setting changed
    render,
  });

  // The kit lets games-more.js add games with the same helpers.
  SM.games = { list: GAMES, kit: { canvas, palette, loop, rrect, rand, clamp } };
})();

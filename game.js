/* ————— Block Party! — a gentle Tetris for little hands ————— */
(() => {
  "use strict";

  // Board is 8 wide (easier for small kids to place pieces) and 13 tall.
  const COLS = 8;
  const ROWS = 13;
  const DROP_MS = 1000;      // slow, steady, never speeds up
  const CLEAR_MS = 380;      // flash duration when a line clears

  const COLORS = {
    I: "#35d0ba", O: "#ffd93d", T: "#9b5de5",
    S: "#6bcb77", Z: "#ff5d5d", J: "#4d96ff", L: "#ffa83b",
  };
  const SHAPES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]],
    J: [[1,0,0],[1,1,1],[0,0,0]],
    L: [[0,0,1],[1,1,1],[0,0,0]],
  };

  const boardCv = document.getElementById("board");
  const bctx = boardCv.getContext("2d");
  const nextCv = document.getElementById("next");
  const nctx = nextCv.getContext("2d");
  const scoreEl = document.getElementById("score");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayMsg = document.getElementById("overlayMsg");
  const playBtn = document.getElementById("playBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const frame = document.querySelector(".board-frame");

  // ————— state —————
  let grid, cur, nextKey, bag = [];
  let stars = 0;
  let phase = "start";       // start | playing | clearing | paused | over
  let dropAcc = 0, lastT = 0;
  let clearRows = [], clearAcc = 0;
  let confetti = [];
  let cell = 30, dpr = 1;
  let isVisible = false;

  // ————— audio (tiny happy bloops) —————
  let actx = null;

  function beep(freq, dur = 0.09, type = "sine", gain = 0.16, when = 0) {
    if (!window.KidHub || !KidHub.soundOn) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      const t = actx.currentTime + when;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(actx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (_) { /* audio is a bonus */ }
  }
  const sMove   = () => beep(220, 0.05, "triangle", 0.08);
  const sRotate = () => beep(440, 0.07, "triangle");
  const sLand   = () => { beep(160, 0.1, "sine", 0.18); beep(120, 0.12, "sine", 0.12, 0.03); };
  const sClear  = () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.14, "triangle", 0.16, i * 0.09));
  const sOver   = () => [392, 330, 262].forEach((f, i) => beep(f, 0.2, "sine", 0.14, i * 0.16));

  // ————— helpers —————
  const emptyGrid = () => Array.from({ length: ROWS }, () => Array(COLS).fill(null));

  function drawKey() {           // 7-bag so pieces feel fair
    if (!bag.length) bag = Object.keys(SHAPES).sort(() => Math.random() - 0.5);
    return bag.pop();
  }

  function spawn(key) {
    const mat = SHAPES[key].map(r => [...r]);
    cur = { key, mat, x: ((COLS - mat.length) / 2) | 0, y: -topPad(mat) };
  }
  const topPad = m => m.findIndex(r => r.some(Boolean));

  function collides(mat, px, py) {
    for (let y = 0; y < mat.length; y++)
      for (let x = 0; x < mat[y].length; x++) {
        if (!mat[y][x]) continue;
        const gx = px + x, gy = py + y;
        if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
        if (gy >= 0 && grid[gy][gx]) return true;
      }
    return false;
  }

  function rotated(mat) {        // clockwise
    const n = mat.length;
    return mat.map((row, y) => row.map((_, x) => mat[n - 1 - x][y]));
  }

  function tryRotate() {
    if (phase !== "playing" || !cur) return;
    const r = rotated(cur.mat);
    // forgiving nudges so pieces slip into place instead of bouncing off walls
    for (const dx of [0, -1, 1, -2, 2]) {
      if (!collides(r, cur.x + dx, cur.y)) {
        cur.mat = r; cur.x += dx;
        sRotate();
        return;
      }
    }
  }

  function move(dx) {
    if (phase !== "playing" || !cur) return;
    if (!collides(cur.mat, cur.x + dx, cur.y)) { cur.x += dx; sMove(); }
  }

  function softDrop() {
    if (phase !== "playing" || !cur) return;
    if (!collides(cur.mat, cur.x, cur.y + 1)) { cur.y++; dropAcc = 0; }
    else lockPiece();
  }

  function ghostY() {
    let y = cur.y;
    while (!collides(cur.mat, cur.x, y + 1)) y++;
    return y;
  }

  function lockPiece() {
    for (let y = 0; y < cur.mat.length; y++)
      for (let x = 0; x < cur.mat[y].length; x++)
        if (cur.mat[y][x]) {
          const gy = cur.y + y, gx = cur.x + x;
          if (gy >= 0) grid[gy][gx] = cur.key;
        }
    sLand();
    frame.classList.remove("bump");
    void frame.offsetWidth;      // restart the bump animation
    frame.classList.add("bump");

    handleLines(checkLines());
  }

  function checkLines() {
    const full = [];
    for (let y = 0; y < ROWS; y++) if (grid[y].every(Boolean)) full.push(y);
    return full;
  }

  function handleLines(full) {
    if (!full.length) { nextPiece(); return; }
    phase = "clearing";
    clearRows = full;
    clearAcc = 0;
    stars += full.length;
    scoreEl.textContent = stars;
    KidHub.syncStars(stars);
    sClear();
    KidHub.say(KidHub.praise());
    burstConfetti(full);
  }

  function finishClear() {
    const cleared = new Set(clearRows);
    grid = grid.filter((_, y) => !cleared.has(y));
    while (grid.length < ROWS) grid.unshift(Array(COLS).fill(null));
    clearRows = [];
    dropAcc = 0;
    phase = "playing";          // resume gravity after the celebration
    nextPiece();
  }

  function nextPiece() {
    spawn(nextKey || drawKey());
    nextKey = drawKey();
    drawNext();
    if (collides(cur.mat, cur.x, cur.y)) gameOver();
  }

  function gameOver() {
    phase = "over";
    sOver();
    KidHub.say("Great try! Play again?");
    showOverlay(
      titleSpans("Great Job!"),
      `You made ${stars} star${stars === 1 ? "" : "s"}! ⭐`
    );
  }

  function startGame() {
    grid = emptyGrid();
    bag = [];
    nextKey = null;
    stars = (KidHub.current() && KidHub.current().stars) || 0;   // lifetime jar keeps filling
    scoreEl.textContent = String(stars);
    confetti = [];
    nextPiece();
    phase = "playing";
    hideOverlay();
  }

  function togglePause() {
    if (phase === "playing" || phase === "clearing") {
      phase = "paused";
      showOverlay(titleSpans("Pause"), "Tap play to keep going!");
    } else if (phase === "paused") {
      resumeGame();
    }
  }

  function resumeGame() {
    phase = clearRows.length ? "clearing" : "playing";
    hideOverlay();
  }

  // ————— overlays —————
  function titleSpans(text) {
    return [...text].map((ch, i) =>
      ch === " " ? " " : `<span style="animation-delay:${i * 0.09}s">${ch}</span>`
    ).join("");
  }
  function showOverlay(titleHTML, msg) {
    overlayTitle.innerHTML = titleHTML;
    overlayMsg.textContent = msg;
    playBtn.textContent = phase === "start" ? "Play!" : "Play";
    overlay.classList.remove("hidden");
    if (isVisible) requestAnimationFrame(() => playBtn.focus());
  }
  function hideOverlay() {
    const hadFocus = overlay.contains(document.activeElement);
    overlay.classList.add("hidden");
    if (hadFocus) pauseBtn.focus();
  }

  // ————— confetti —————
  function burstConfetti(rows) {
    for (const row of rows)
      for (let i = 0; i < 36; i++)
        confetti.push({
          x: Math.random() * COLS * cell,
          y: (row + 0.5) * cell,
          vx: (Math.random() - 0.5) * 260,
          vy: -120 - Math.random() * 200,
          size: 4 + Math.random() * 6,
          color: Object.values(COLORS)[(Math.random() * 7) | 0],
          life: 1,
          spin: Math.random() * Math.PI,
        });
  }

  function updateConfetti(dt) {
    for (const p of confetti) {
      p.vy += 700 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.spin += dt * 8;
      p.life -= dt * 0.9;
    }
    confetti = confetti.filter(p => p.life > 0);
  }

  // ————— drawing —————
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // one glossy toy brick with a stud on top — the signature look
  function drawBrick(c, px, py, size, color, alpha = 1) {
    const pad = Math.max(1, size * 0.06);
    const w = size - pad * 2;
    const x = px + pad, y = py + pad, r = size * 0.22;

    c.globalAlpha = alpha;
    // base
    c.fillStyle = color;
    roundRect(c, x, y, w, w, r);
    c.fill();
    // bottom shade
    c.fillStyle = "rgba(0,0,0,0.14)";
    roundRect(c, x, y + w * 0.62, w, w * 0.38, r);
    c.fill();
    // glossy top highlight
    c.fillStyle = "rgba(255,255,255,0.45)";
    roundRect(c, x + w * 0.12, y + w * 0.08, w * 0.76, w * 0.3, r * 0.7);
    c.fill();
    // the stud!
    const sr = w * 0.17;
    c.beginPath();
    c.arc(x + w / 2, y + w / 2, sr, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,0.55)";
    c.fill();
    c.globalAlpha = 1;
  }

  function drawGridDots() {
    bctx.fillStyle = "rgba(58,46,57,0.07)";
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        bctx.beginPath();
        bctx.arc((x + 0.5) * cell, (y + 0.5) * cell, cell * 0.06, 0, Math.PI * 2);
        bctx.fill();
      }
  }

  function drawBoard() {
    bctx.clearRect(0, 0, boardCv.width, boardCv.height);
    drawGridDots();

    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++)
        if (grid[y][x]) {
          const flashing = clearRows.includes(y);
          const blink = flashing && Math.floor(clearAcc / 90) % 2 === 0;
          drawBrick(bctx, x * cell, y * cell, cell, COLORS[grid[y][x]], blink ? 1 : 0.35);
        }

    if (cur && (phase === "playing" || phase === "paused")) {
      const gy = ghostY();
      if (gy !== cur.y)
        for (let y = 0; y < cur.mat.length; y++)
          for (let x = 0; x < cur.mat[y].length; x++)
            if (cur.mat[y][x] && gy + y >= 0) {
              // soft landing hint: dotted outline
              bctx.strokeStyle = "rgba(58,46,57,0.25)";
              bctx.lineWidth = 2;
              bctx.setLineDash([4, 4]);
              roundRect(bctx, (cur.x + x) * cell + 4, (gy + y) * cell + 4, cell - 8, cell - 8, cell * 0.2);
              bctx.stroke();
              bctx.setLineDash([]);
            }

      for (let y = 0; y < cur.mat.length; y++)
        for (let x = 0; x < cur.mat[y].length; x++)
          if (cur.mat[y][x] && cur.y + y >= 0)
            drawBrick(bctx, (cur.x + x) * cell, (cur.y + y) * cell, cell, COLORS[cur.key]);
    }

    for (const p of confetti) {
      bctx.save();
      bctx.translate(p.x, p.y);
      bctx.rotate(p.spin);
      bctx.globalAlpha = Math.max(0, p.life);
      bctx.fillStyle = p.color;
      bctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      bctx.restore();
    }
    bctx.globalAlpha = 1;
  }

  function drawNext() {
    nctx.clearRect(0, 0, nextCv.width, nextCv.height);
    if (!nextKey) return;
    const m = SHAPES[nextKey];
    const cells = [];
    m.forEach((row, y) => row.forEach((v, x) => v && cells.push([x, y])));
    const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
    const bw = Math.max(...xs) - Math.min(...xs) + 1;
    const bh = Math.max(...ys) - Math.min(...ys) + 1;
    // drawing happens in a logical 120x80 space (scaled up by resize)
    const s = 22;
    const ox = (120 - bw * s) / 2 - Math.min(...xs) * s;
    const oy = (80 - bh * s) / 2 - Math.min(...ys) * s;
    for (const [x, y] of cells) drawBrick(nctx, ox + x * s, oy + y * s, s, COLORS[nextKey]);
  }

  // ————— sizing —————
  function resize() {
    dpr = window.devicePixelRatio || 1;
    const wrap = document.querySelector(".board-wrap");
    const availW = wrap.clientWidth - 20;
    const availH = wrap.clientHeight - 24;
    cell = Math.floor(Math.min(availW / COLS, availH / ROWS));
    cell = Math.max(cell, 14);
    boardCv.style.width = COLS * cell + "px";
    boardCv.style.height = ROWS * cell + "px";
    boardCv.width = COLS * cell * dpr;
    boardCv.height = ROWS * cell * dpr;
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // logical 120x80 space, supersampled for crisp bricks
    const ns = 2 * dpr;
    nextCv.width = 120 * ns;
    nextCv.height = 80 * ns;
    nctx.setTransform(ns, 0, 0, ns, 0, 0);
    drawNext();
  }

  // ————— main loop —————
  function tick(t) {
    if (!isVisible) return;
    const dt = Math.min((t - lastT) / 1000, 0.1);
    lastT = t;

    if (phase === "playing") {
      dropAcc += dt * 1000;
      if (dropAcc >= DROP_MS) {
        dropAcc = 0;
        if (!collides(cur.mat, cur.x, cur.y + 1)) cur.y++;
        else lockPiece();
      }
    } else if (phase === "clearing") {
      clearAcc += dt * 1000;
      if (clearAcc >= CLEAR_MS) finishClear();
    }

    if (phase === "playing" || phase === "clearing") updateConfetti(dt);
    drawBoard();
    requestAnimationFrame(tick);
  }

  // ————— input —————
  const holdTimers = new Map();

  function press(act) {
    if (act === "left") move(-1);
    else if (act === "right") move(1);
    else if (act === "down") softDrop();
    else if (act === "rotate") tryRotate();
  }

  document.querySelectorAll(".ctl").forEach(btn => {
    const act = btn.dataset.act;
    btn.addEventListener("pointerdown", e => {
      e.preventDefault();
      if (actx?.state === "suspended") actx.resume();
      btn.classList.add("pressed");
      press(act);
      if (act === "left" || act === "right" || act === "down") {
        const iv = setInterval(() => press(act), 240);     // gentle hold-repeat
        holdTimers.set(btn, iv);
      }
    });
    const release = () => {
      btn.classList.remove("pressed");
      clearInterval(holdTimers.get(btn));
      holdTimers.delete(btn);
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("pointerleave", release);
  });

  playBtn.addEventListener("click", () => {
    if (phase === "paused") resumeGame();
    else startGame();
  });
  pauseBtn.addEventListener("click", togglePause);

  document.addEventListener("contextmenu", e => e.preventDefault());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && (phase === "playing" || phase === "clearing")) togglePause();
  });

  // desktop testing convenience
  document.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") move(-1);
    else if (e.key === "ArrowRight") move(1);
    else if (e.key === "ArrowDown") softDrop();
    else if (e.key === "ArrowUp") tryRotate();
    else if (e.key === " ") togglePause();
    else if (e.key === "Enter" && (phase === "start" || phase === "over")) startGame();
  });

  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => setTimeout(resize, 150));

  // ————— boot —————
  grid = emptyGrid();
  resize();
  showOverlay(titleSpans("Block Party!"), "Let's build with blocks!");
  window.__bp = {                                   // grown-ups' test hook
    simulateLineClear(rows = 1) {
      const count = Math.max(1, Math.min(4, rows | 0));
      for (let y = ROWS - count; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) grid[y][x] = "T";
      handleLines(checkLines());
    },
    snapshot() { return { grid: grid.map(row => [...row]), phase, stars }; },
  };
  // hooks for the hub (router pauses/reshapes the board)
  window.Blocks = {
    pauseIfPlaying() {
      isVisible = false;
      if (phase === "playing" || phase === "clearing") togglePause();
    },
    onShow() {
      const shouldStartLoop = !isVisible;
      isVisible = true;
      lastT = performance.now();
      resize();
      drawBoard();
      if (shouldStartLoop) requestAnimationFrame(tick);
    },        // board is hidden at boot — measure when shown
  };
})();

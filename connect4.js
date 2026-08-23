/* ————— Drop Four — tap a column, plop! ————— */
(() => {
  "use strict";

  const COLS = 7, ROWS = 6;
  const boardEl = document.getElementById("c4Board");
  const turnEl = document.getElementById("c4Turn");
  const resetBtn = document.getElementById("c4Reset");
  const modeBtn = document.getElementById("c4Mode");

  let grid, over, vsRobot = true, turn;   // grid[row][col], row 0 = top

  function banner(text) { turnEl.textContent = text; }

  function build() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    over = false;
    turn = "red";
    boardEl.textContent = "";
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const h = document.createElement("button");
        h.className = "c4-hole";
        h.dataset.col = c;
        h.setAttribute("aria-label", "Column " + (c + 1));
        h.addEventListener("click", () => tapColumn(c));
        boardEl.appendChild(h);
      }
    nextUp();
  }

  function holes() { return [...boardEl.children]; }
  const at = (r, c) => holes()[r * COLS + c];
  function lowestEmpty(c) {
    for (let r = ROWS - 1; r >= 0; r--) if (!grid[r][c]) return r;
    return -1;
  }

  function nextUp() {
    if (vsRobot && turn === "yellow") {
      banner("Robot 🤖 is thinking…");
      setTimeout(() => {
        if (!over) {
          const c = pickColumn();
          if (c !== -1) dropAt(lowestEmpty(c), c);
        }
      }, 650);
    } else {
      banner(vsRobot || turn === "red"
        ? "Your turn — tap a column!"
        : "Player 2's turn!");
    }
  }

  function tapColumn(c) {
    if (over || (vsRobot && turn === "yellow")) return;
    const r = lowestEmpty(c);
    if (r !== -1) dropAt(r, c);
  }

  function dropAt(r, c) {
    const mark = turn;
    grid[r][c] = mark;
    const d = document.createElement("span");
    d.className = "c4-disc " + mark;
    at(r, c).appendChild(d);

    if (checkWin(r, c, mark)) return;
    if (grid.every(row => row.every(Boolean))) {
      over = true;
      KidHub.say("Board is full!");
      banner("Nobody wins — play again!");
      return;
    }
    turn = mark === "red" ? "yellow" : "red";
    nextUp();
  }

  function lineAt(r, c, dr, dc, mk) {
    const cells = [];
    for (let i = 0; i < 4; i++) {
      const y = r + dr * i, x = c + dc * i;
      if (y < 0 || y >= ROWS || x < 0 || x >= COLS || grid[y][x] !== mk) return null;
      cells.push(at(y, x));
    }
    return cells;
  }

  function findLine(r, c, mk) {
    const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (const [dr, dc] of DIRS) {
      const line = lineAt(r, c, dr, dc, mk) || lineAt(r, c, -dr, -dc, mk);
      if (line) return line;
    }
    return null;
  }

  // pretend-drop to test if a column wins right now
  function wouldWin(c, mk) {
    const r = lowestEmpty(c);
    if (r === -1) return false;
    grid[r][c] = mk;
    const won = !!findLine(r, c, mk);
    grid[r][c] = null;
    return won;
  }

  function pickColumn() {
    for (const mk of ["yellow", "red"])
      for (let c = 0; c < COLS; c++)
        if (wouldWin(c, mk)) return c;
    const prefs = [3, 2, 4, 1, 5, 0, 6].filter(c => lowestEmpty(c) !== -1);
    return prefs.length ? prefs[(Math.random() * Math.min(3, prefs.length)) | 0] : -1;
  }

  function checkWin(r, c, mk) {
    const line = findLine(r, c, mk);
    if (!line) return false;
    over = true;
    line.forEach(h => h.firstChild.classList.add("winring"));
    if (mk === "red") {
      KidHub.earnStar();
      KidHub.say(KidHub.praise());
      banner("⭐ Four in a row — you win! ⭐");
    } else {
      KidHub.say("Good game!");
      banner(vsRobot ? "Robot got four! Try again?" : "Player 2 wins! ⭐");
    }
    return true;
  }

  modeBtn.addEventListener("click", () => {
    vsRobot = !vsRobot;
    modeBtn.textContent = vsRobot ? "🤖 Robot" : "👥 2 players";
    build();
  });
  resetBtn.addEventListener("click", () => { build(); KidHub.say("New game!"); });

  build();
})();

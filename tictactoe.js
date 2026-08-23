/* ————— Noughts & Crosses — big taps, beatable robot, sibling mode ————— */
(() => {
  "use strict";

  const boardEl = document.getElementById("tttBoard");
  const turnEl = document.getElementById("tttTurn");
  const resetBtn = document.getElementById("tttReset");
  const modeBtn = document.getElementById("tttMode");

  const WINS = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let board, over, vsRobot = true;

  function me() { return (window.KidHub && KidHub.current()) || null; }
  const nameOf = mark => mark === "x" ? (me() ? me().name + " " : "You ") : (vsRobot ? "Robot 🤖" : "Player 2");

  function banner(text) { turnEl.textContent = text; }

  function build() {
    boardEl.textContent = "";
    board = Array(9).fill("");
    over = false;
    for (let i = 0; i < 9; i++) {
      const c = document.createElement("button");
      c.className = "ttt-cell";
      c.addEventListener("click", () => play(i));
      boardEl.appendChild(c);
    }
    banner(`${nameOf("x")} is ❌ — your go!`);
  }

  function cells() { return [...boardEl.children]; }

  function play(i) {
    if (over || board[i]) return;
    place(i, "x");
    if (finishCheck("x")) return;
    banner(`Robot 🤖 is thinking…`);
    if (vsRobot) setTimeout(() => { if (!over) { place(robotPick(), "o"); finishCheck("o"); } }, 650);
    else if (!over) banner(`${nameOf("o")} is ⭕️ — your go!`);
  }

  function place(i, mark) {
    board[i] = mark;
    const c = cells()[i];
    c.textContent = mark === "x" ? "✖️" : "⭕️";
    c.classList.add(mark);
  }

  function winner(mk) {
    return WINS.find(l => l.every(i => board[i] === mk)) || null;
  }

  function finishCheck(mk) {
    const line = winner(mk);
    if (line) {
      over = true;
      line.forEach(i => cells()[i].classList.add("win"));
      if (mk === "x") {
        KidHub.earnStar();
        KidHub.say(KidHub.praise());
        banner("⭐ You win! ⭐");
      } else {
        KidHub.say("Good game!");
        banner(vsRobot ? "Robot wins this one!" : `${nameOf("o")} wins! ⭐`);
      }
      return true;
    }
    if (board.every(Boolean)) {
      over = true;
      KidHub.say("So close!");
      banner("Nobody wins — try again!");
      return true;
    }
    return false;
  }

  // robot: win if it can, block if it must, then centre → corner → anywhere
  function robotPick() {
    for (const mk of ["o", "x"])
      for (let i = 0; i < 9; i++)
        if (!board[i] && WINS.some(l => l.every(j => j === i || board[j] === mk))) return i;
    if (!board[4]) return 4;
    const corners = [0, 2, 6, 8].filter(i => !board[i]);
    if (corners.length) return corners[(Math.random() * corners.length) | 0];
    const open = board.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    return open[(Math.random() * open.length) | 0];
  }

  modeBtn.addEventListener("click", () => {
    vsRobot = !vsRobot;
    modeBtn.textContent = vsRobot ? "🤖 Robot" : "👥 2 players";
    build();
  });
  resetBtn.addEventListener("click", () => { build(); KidHub.say("New game!"); });

  build();
})();

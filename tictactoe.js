/* ————— Noughts & Crosses — big taps, beatable robot, sibling mode ————— */
(() => {
  "use strict";

  const boardEl = document.getElementById("tttBoard");
  const turnEl = document.getElementById("tttTurn");
  const resetBtn = document.getElementById("tttReset");
  const modeBtn = document.getElementById("tttMode");

  const WINS = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let board, over, turn, robotTimer;
  let vsRobot = true;

  function me() { return (window.KidHub && KidHub.current()) || null; }
  const nameOf = mark => mark === "x"
    ? (me() ? me().name : "Player 1")
    : (vsRobot ? "Robot 🤖" : "Player 2");

  function banner(text) { turnEl.textContent = text; }
  function cells() { return [...boardEl.children]; }

  function setThinking(thinking) {
    cells().forEach((cell, i) => { cell.disabled = thinking || over || !!board[i]; });

  }

  function announceTurn() {
    const symbol = turn === "x" ? "❌" : "⭕️";
    banner(`${nameOf(turn)} is ${symbol} — your go!`);
  }

  function build() {
    clearTimeout(robotTimer);
    boardEl.textContent = "";
    board = Array(9).fill("");
    over = false;
    turn = "x";
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement("button");
      cell.className = "ttt-cell";
      cell.setAttribute("aria-label", `Square ${i + 1}, empty`);
      cell.addEventListener("click", () => play(i));
      boardEl.appendChild(cell);
    }
    announceTurn();
  }

  function play(i) {
    if (over || board[i] || (vsRobot && turn === "o")) return;
    const mark = turn;
    place(i, mark);
    if (finishCheck(mark)) return;

    turn = mark === "x" ? "o" : "x";
    if (vsRobot) scheduleRobot();
    else announceTurn();
  }

  function place(i, mark) {
    board[i] = mark;
    const cell = cells()[i];
    cell.textContent = mark === "x" ? "✖️" : "⭕️";
    cell.classList.add(mark);
    cell.disabled = true;
    cell.setAttribute("aria-label", `Square ${i + 1}, ${mark === "x" ? "cross" : "nought"}`);
  }

  function scheduleRobot() {
    banner("Robot 🤖 is thinking…");
    setThinking(true);
    clearTimeout(robotTimer);
    robotTimer = setTimeout(() => {
      if (over || turn !== "o") return;
      place(robotPick(), "o");
      if (finishCheck("o")) return;
      turn = "x";
      setThinking(false);
      announceTurn();
    }, 500);
  }

  function winner(mark) {
    return WINS.find(line => line.every(i => board[i] === mark)) || null;
  }

  function finishCheck(mark) {
    const line = winner(mark);
    if (line) {
      over = true;
      line.forEach(i => cells()[i].classList.add("win"));
      setThinking(false);
      if (mark === "x") {
        KidHub.earnStar();
        KidHub.say(KidHub.praise());
        banner(`⭐ ${nameOf(mark)} wins! ⭐`);
      } else {
        KidHub.say("Good game!");
        banner(vsRobot ? "Robot wins this one!" : `⭐ ${nameOf(mark)} wins! ⭐`);
      }
      return true;
    }
    if (board.every(Boolean)) {
      over = true;
      setThinking(false);
      KidHub.say("So close!");
      banner("Nobody wins — try again!");
      return true;
    }
    return false;
  }

  // Robot: win if it can, block if it must, then centre → corner → anywhere.
  function robotPick() {
    for (const mark of ["o", "x"])
      for (let i = 0; i < 9; i++)
        if (!board[i] && WINS.some(line => line.every(j => j === i || board[j] === mark))) return i;
    if (!board[4]) return 4;
    const corners = [0, 2, 6, 8].filter(i => !board[i]);
    if (corners.length) return corners[(Math.random() * corners.length) | 0];
    const open = board.map((value, i) => value ? -1 : i).filter(i => i >= 0);
    return open[(Math.random() * open.length) | 0];
  }

  modeBtn.addEventListener("click", () => {
    vsRobot = !vsRobot;
    modeBtn.textContent = vsRobot ? "🤖 Robot" : "👥 2 players";
    build();
  });
  resetBtn.addEventListener("click", () => { build(); KidHub.say("New game!"); });

  window.addEventListener("kidHub:screenchange", event => {
    if (event.detail.id !== "ttt") clearTimeout(robotTimer);
    else if (!over && vsRobot && turn === "o") scheduleRobot();
  });

  build();
})();

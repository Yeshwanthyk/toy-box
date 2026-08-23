/* ————— Toy Box hub: profiles, navigation, sound, voice ————— */
(() => {
  "use strict";

  const ANIMALS = ["🦊", "🐼", "🐸", "🦁", "🐵", "🐨", "🐷", "🐰", "🐯", "🐙"];
  const PRAISE = ["Great job!", "Awesome!", "You did it!", "Wow, amazing!", "Superstar!"];

  const scoreEl = document.getElementById("score");
  const homeBtn = document.getElementById("homeBtn");
  const nameBtn = document.getElementById("nameBtn");
  const nameAvatar = document.getElementById("nameAvatar");
  const nameLabel = document.getElementById("nameLabel");
  const playersRow = document.getElementById("playersRow");
  const playerForm = document.getElementById("playerForm");
  const nameInput = document.getElementById("nameInput");
  const soundBtn = document.getElementById("soundBtn");
  const homeFace = document.getElementById("homeFace");

  // ————— sound preference + voice —————
  let soundOn = localStorage.getItem("bp-sound") !== "off";

  function renderSoundState() {
    soundBtn.classList.toggle("muted", !soundOn);
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    soundBtn.setAttribute("aria-label", soundOn ? "Turn sound off" : "Turn sound on");
  }

  renderSoundState();

  function say(text) {
    if (!soundOn || !("speechSynthesis" in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      u.pitch = 1.25;
      u.volume = 1;
      speechSynthesis.speak(u);
    } catch (_) { /* voices are a bonus */ }
  }

  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    renderSoundState();
    localStorage.setItem("bp-sound", soundOn ? "on" : "off");
    if (soundOn) say("Hi!");
  });

  // ————— player profiles —————
  let players = [];
  let curIdx = 0;
  try {
    const saved = JSON.parse(localStorage.getItem("bp-players") || "[]");
    if (Array.isArray(saved)) players = saved.filter(p => p && typeof p.name === "string");
  } catch (_) { /* first run */ }
  curIdx = Math.min(parseInt(localStorage.getItem("bp-cur") || "0", 10) || 0, Math.max(players.length - 1, 0));

  function save() {
    localStorage.setItem("bp-players", JSON.stringify(players));
    localStorage.setItem("bp-cur", String(curIdx));
  }

  function renderChip() {
    const p = players[curIdx];
    nameAvatar.textContent = ANIMALS[curIdx % ANIMALS.length];
    nameLabel.textContent = p ? p.name : "Add name";
    scoreEl.textContent = String(p ? p.stars : 0);
  }

  function renderPlayers() {
    playersRow.textContent = "";
    players.forEach((p, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "player-chip" + (i === curIdx ? " active" : "");
      const av = document.createElement("span");
      av.className = "avatar";
      av.textContent = ANIMALS[i % ANIMALS.length];
      const nm = document.createElement("span");
      nm.textContent = p.name;
      b.append(av, nm);
      b.addEventListener("click", () => { selectPlayer(i); say(`Hello ${p.name}!`); });
      playersRow.appendChild(b);
    });
  }

  function selectPlayer(i) {
    curIdx = i;
    save();
    renderChip();
    renderPlayers();
  }

  playerForm.addEventListener("submit", e => {
    e.preventDefault();
    const name = nameInput.value.trim().slice(0, 14);
    if (!name || players.length >= ANIMALS.length) return;
    players.push({ name, stars: 0 });
    nameInput.value = "";
    nameInput.blur();
    selectPlayer(players.length - 1);
    say(`Hello ${name}!`);
  });

  nameBtn.addEventListener("click", () => {
    showScreen("home");
    requestAnimationFrame(() => nameInput.focus());
  });

  // ————— navigation —————
  function showScreen(id) {
    document.querySelectorAll(".screen").forEach(s =>
      s.classList.toggle("hidden", s.id !== "screen-" + id));
    homeBtn.classList.toggle("hidden", id === "home");
    if (id === "blocks" && window.Blocks) window.Blocks.onShow();
    else if (id !== "blocks" && window.Blocks) window.Blocks.pauseIfPlaying();
    if (id === "home") renderPlayers();
    window.dispatchEvent(new CustomEvent("kidHub:screenchange", { detail: { id } }));
    requestAnimationFrame(() => {
      const dialogAction = document.querySelector(`#screen-${id} .overlay:not(.hidden) button`);
      (id === "home" ? nameBtn : dialogAction || homeBtn).focus();
    });
  }

  document.querySelectorAll("[data-go]").forEach(el =>
    el.addEventListener("click", () => showScreen(el.dataset.go)));
  homeBtn.addEventListener("click", () => showScreen("home"));

  function titleSpans(text) {
    return [...text].map((ch, i) =>
      ch === " " ? " " : `<span style="animation-delay:${(i % 8) * 0.09}s">${ch}</span>`
    ).join("");
  }
  document.querySelector(".home-title").innerHTML = titleSpans("Toy Box!");
  const FACES = ["😊", "😄", "🥳", "😎", "🤖", "🐸"];
  setInterval(() => { homeFace.textContent = FACES[(Math.random() * FACES.length) | 0]; }, 4000);

  // ————— public API for the games —————
  window.KidHub = {
    get soundOn() { return soundOn; },
    say,
    praise: () => PRAISE[(Math.random() * PRAISE.length) | 0],
    current: () => players[curIdx] || null,
    syncStars(n) {           // persist the running star jar
      scoreEl.textContent = String(n);
      if (players[curIdx]) { players[curIdx].stars = n; save(); }
    },
    earnStar() {             // +1 celebration for wins
      const p = players[curIdx];
      const n = (p ? p.stars : parseInt(scoreEl.textContent, 10) || 0) + 1;
      this.syncStars(n);
      return n;
    },
    showScreen,
    titleSpans,
  };

  renderChip();
  renderPlayers();
})();

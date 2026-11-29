(() => {
  "use strict";

  const STORAGE_KEY = "kmeGameWorldStateV2";
  const DEFAULT_STATE = {
    name: "",
    points: 0,
    played: 0,
    tried: [],
    achievements: [],
    bests: {},
    difficulty: "medium",
    sound: true
  };

  let state = loadState();
  const $ = id => document.getElementById(id);
  const panel = $("gamePanel");
  let audioContext;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return {
        ...DEFAULT_STATE,
        ...(saved || {}),
        tried: Array.isArray(saved?.tried) ? saved.tried : [],
        achievements: Array.isArray(saved?.achievements) ? saved.achievements : [],
        bests: saved?.bests && typeof saved.bests === "object" ? saved.bests : {}
      };
    } catch {
      return { ...DEFAULT_STATE, tried: [], achievements: [], bests: {} };
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[char]);
  }

  function toast(message) {
    const element = $("toast");
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove("show"), 2400);
  }

  function playTone(type = "success") {
    if (!state.sound) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = type === "success" ? 620 : type === "wrong" ? 180 : 420;
      gain.gain.setValueAtTime(0.035, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.16);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.16);
    } catch {
      // Sound is optional; gameplay remains available.
    }
  }

  const achievementLabels = {
    first: "First Victory",
    explorer: "Curious Explorer",
    collector: "Point Collector",
    number: "Number Ace",
    memory: "Memory Master",
    word: "Word Sprinter",
    visual: "Visual Vision",
    logic: "Logic Architect",
    space: "Space Voyager",
    pattern: "Pattern Master",
    allGames: "Galaxy Complete"
  };

  function unlockAchievements() {
    const next = new Set(state.achievements);
    if (state.played >= 1) next.add("first");
    if (state.tried.length >= 7) next.add("explorer");
    if (state.points >= 100) next.add("collector");
    if ((state.bests.number || 0) >= 3) next.add("number");
    if ((state.bests.memory || 0) >= 1) next.add("memory");
    if ((state.bests.word || 0) >= 5) next.add("word");
    if ((state.bests.visual || 0) >= 1) next.add("visual");
    if ((state.bests.logic || 0) >= 3) next.add("logic");
    if ((state.bests.space || 0) >= 1) next.add("space");
    if ((state.bests.pattern || 0) >= 3) next.add("pattern");
    if (state.tried.length >= 7) next.add("allGames");

    const newlyUnlocked = [...next].filter(id => !state.achievements.includes(id));
    state.achievements = [...next];
    newlyUnlocked.forEach(id => {
      playTone("success");
      toast(`Achievement unlocked: ${achievementLabels[id]}`);
    });
  }

  function completeGame(gameId, earned, bestValue) {
    state.played += 1;
    state.points += earned;
    if (!state.tried.includes(gameId)) state.tried.push(gameId);
    if (typeof bestValue === "number") {
      state.bests[gameId] = Math.max(state.bests[gameId] || 0, bestValue);
    }
    unlockAchievements();
    save();
    render();
  }

  function render() {
    const displayName = state.name || "Player";
    $("playerName").value = state.name;
    $("profileName").textContent = displayName;
    $("avatar").textContent = displayName.charAt(0).toUpperCase();
    $("points").textContent = state.points;
    $("gamesPlayed").textContent = state.played;
    $("gamesTried").textContent = `${state.tried.length}/7`;
    $("heroPoints").textContent = state.points;
    $("heroPlayed").textContent = state.played;
    $("heroAchievements").textContent = state.achievements.length;
    $("difficulty").value = state.difficulty;
    $("soundToggle").setAttribute("aria-pressed", String(state.sound));
    $("soundToggle").innerHTML = `<span aria-hidden="true">♪</span> Sound ${state.sound ? "on" : "off"}`;

    const level = state.points >= 500 ? "Level 5 · Legend"
      : state.points >= 300 ? "Level 4 · Champion"
      : state.points >= 150 ? "Level 3 · Pathfinder"
      : state.points >= 50 ? "Level 2 · Challenger"
      : "Level 1 · Rookie";
    $("levelLabel").textContent = level;

    renderChallenge("first", state.played >= 1 ? 1 : 0, 1);
    renderChallenge("explorer", state.tried.length, 7);
    renderChallenge("collector", Math.min(state.points, 100), 100);

    const badgeLabels = Object.entries(achievementLabels).map(([id, label]) => [id, label]);
    $("achievementRow").innerHTML = badgeLabels.map(([id, label]) =>
      `<span class="achievement-badge ${state.achievements.includes(id) ? "unlocked" : ""}">${state.achievements.includes(id) ? "✓ " : "· "}${label}</span>`
    ).join("");
  }

  function renderChallenge(id, progress, target) {
    const card = $(`challenge-${id}`);
    if (!card) return;
    const unlocked = progress >= target;
    card.classList.toggle("unlocked", unlocked);
    card.querySelector(".challenge-status").textContent = unlocked ? "Unlocked" : `${progress}/${target}`;
    card.querySelector(".progress-track span").style.width = `${Math.min(100, progress / target * 100)}%`;
  }

  function showStage(title, content) {
    panel.innerHTML = `<div class="game-stage">${content}</div>`;
  }

  function stageHeader(title, statLabel) {
    return `<div class="stage-header"><div><p class="eyebrow">ACTIVE CHALLENGE</p><h3>${escapeHtml(title)}</h3></div><span class="stage-stat">${statLabel}</span></div>`;
  }

  function difficultyConfig() {
    if (state.difficulty === "hard") return { rounds: 7, time: 18, grid: 16 };
    if (state.difficulty === "easy") return { rounds: 3, time: 35, grid: 9 };
    return { rounds: 5, time: 26, grid: 12 };
  }

  function resultScreen(title, message, earned, replayId, replayFunction) {
    showStage(title, `<div class="stage-result"><p class="eyebrow" style="justify-content:center">CHALLENGE COMPLETE</p><h3>${escapeHtml(title)}</h3><p>${escapeHtml(message)}</p><strong style="color:#d4af37">+${earned} demo points</strong><div style="margin-top:16px"><button class="button primary" id="${replayId}">Play again</button><button class="button ghost" id="closeGame">Close console</button></div></div>`);
    $(replayId).onclick = replayFunction;
    $("closeGame").onclick = closeConsole;
  }

  function closeConsole() {
    panel.innerHTML = `<div class="console-empty"><span class="console-mark">GW</span><div><p class="eyebrow">GAME CONSOLE</p><h3>Select a game to begin</h3></div></div>`;
  }

  function startNumberQuest() {
    let round = 1;
    let score = 0;
    const config = difficultyConfig();
    const roundCount = config.rounds;

    function nextRound() {
      if (round > roundCount) {
        const earned = 15 + score * 5;
        completeGame("number", earned, score);
        resultScreen("Number Quest", `You solved ${score} of ${roundCount} number challenges.`, earned, "replayNumber", startNumberQuest);
        return;
      }
      const range = state.difficulty === "hard" ? 99 : state.difficulty === "easy" ? 9 : 49;
      const answer = Math.floor(Math.random() * range) + 1;
      showStage("Number Quest", `${stageHeader("Number Quest", `Round ${round}/${roundCount}`)}
        <div class="number-round"><p>Guess the hidden number from 1 to ${range}</p></div>
        <div class="number-options" id="numberOptions"></div><p id="numberFeedback" style="text-align:center;color:#aaa"></p>`);
      const options = $("numberOptions");
      const choices = new Set([answer]);
      while (choices.size < (state.difficulty === "hard" ? 12 : 9)) {
        const delta = Math.floor(Math.random() * Math.min(range, 12)) - 6;
        const choice = Math.max(1, Math.min(range, answer + delta));
        choices.add(choice);
      }
      [...choices].sort(() => Math.random() - 0.5).forEach(number => {
        const button = document.createElement("button");
        button.className = "button";
        button.textContent = number;
        button.onclick = () => {
          [...options.children].forEach(child => child.disabled = true);
          if (number === answer) {
            score += 1;
            playTone("success");
            $("numberFeedback").textContent = `Correct — ${answer} was the hidden number.`;
          } else {
            playTone("wrong");
            $("numberFeedback").textContent = `The hidden number was ${answer}.`;
          }
          round += 1;
          setTimeout(nextRound, 650);
        };
        options.appendChild(button);
      });
    }
    nextRound();
  }

  function startMemoryMatch() {
    const pairCount = state.difficulty === "hard" ? 8 : state.difficulty === "easy" ? 4 : 6;
    const symbols = ["◆", "●", "▲", "★", "✦", "⬟", "■", "⬢"].slice(0, pairCount);
    const cards = [...symbols, ...symbols].sort(() => Math.random() - 0.5);
    let open = [];
    let matched = 0;
    let moves = 0;
    let locked = false;
    showStage("Memory Match", `${stageHeader("Memory Match", "Moves: <b id=\"memoryMoves\">0</b>")}
      <div class="memory-grid" id="memoryGrid"></div><p id="memoryFeedback" style="text-align:center;color:#aaa"></p>`);
    const grid = $("memoryGrid");
    grid.classList.toggle("memory-grid-large", pairCount >= 6);
    cards.forEach(symbol => {
      const card = document.createElement("button");
      card.className = "memory-card";
      card.textContent = symbol;
      card.setAttribute("aria-label", "Hidden card");
      card.dataset.symbol = symbol;
      card.onclick = () => {
        if (locked || card.classList.contains("matched") || card.classList.contains("flipped")) return;
        card.classList.add("flipped");
        open.push(card);
        if (open.length === 2) {
          moves += 1;
          $("memoryMoves").textContent = moves;
          if (open[0].dataset.symbol === open[1].dataset.symbol) {
            open.forEach(match => match.classList.add("matched"));
            open = [];
            matched += 1;
            playTone("success");
            if (matched === pairCount) {
              const earned = Math.max(20, 60 - (moves - pairCount) * 3);
              setTimeout(() => {
                completeGame("memory", earned, 1);
                resultScreen("Memory Match", `Every pair found in ${moves} moves.`, earned, "replayMemory", startMemoryMatch);
              }, 400);
            }
          } else {
            playTone("wrong");
            locked = true;
            setTimeout(() => {
              open.forEach(item => item.classList.remove("flipped"));
              open = [];
              locked = false;
            }, 650);
          }
        }
      };
      grid.appendChild(card);
    });
  }

  const wordQuestions = [
    ["Which word means “brave”?", ["Timid", "Courageous", "Silent", "Weary"], "Courageous"],
    ["Choose a synonym for “rapid”.", ["Ancient", "Swift", "Quiet", "Heavy"], "Swift"],
    ["Which word means “abundant”?", ["Scarce", "Plentiful", "Hidden", "Small"], "Plentiful"],
    ["Choose the opposite of “ancient”.", ["Old", "Modern", "Historic", "Legacy"], "Modern"],
    ["Which word means “to begin”?", ["Cease", "Commence", "Ignore", "Delay"], "Commence"],
    ["Choose a synonym for “clear”.", ["Opaque", "Vague", "Lucid", "Cloudy"], "Lucid"]
  ];

  function startWordSprint() {
    const config = difficultyConfig();
    let index = 0;
    let score = 0;
    let timeLeft = config.time;
    let timer;
    const count = state.difficulty === "easy" ? 4 : state.difficulty === "hard" ? 6 : 5;

    function renderQuestion() {
      if (index >= count || timeLeft <= 0) {
        clearInterval(timer);
        const earned = 15 + score * 5;
        completeGame("word", earned, score);
        resultScreen("Word Sprint", `You answered ${score} of ${count} questions correctly.`, earned, "replayWord", startWordSprint);
        return;
      }
      const [prompt, options, answer] = wordQuestions[index];
      showStage("Word Sprint", `${stageHeader("Word Sprint", `Time: <b id="wordTime">${timeLeft}s</b>`)}
        <div class="word-question"><p class="question-count">Question ${index + 1}/${count}</p><h4>${escapeHtml(prompt)}</h4><div class="answer-grid" id="answerGrid"></div></div>`);
      options.forEach(option => {
        const button = document.createElement("button");
        button.className = "button";
        button.textContent = option;
        button.onclick = () => {
          [...$("answerGrid").children].forEach(child => child.disabled = true);
          if (option === answer) { score += 1; playTone("success"); }
          else playTone("wrong");
          index += 1;
          setTimeout(renderQuestion, 300);
        };
        $("answerGrid").appendChild(button);
      });
    }
    renderQuestion();
    timer = setInterval(() => {
      timeLeft -= 1;
      if ($("wordTime")) $("wordTime").textContent = `${timeLeft}s`;
      if (timeLeft <= 0) renderQuestion();
    }, 1000);
  }

  function startVisualMemory() {
    const config = difficultyConfig();
    const length = state.difficulty === "hard" ? 7 : state.difficulty === "easy" ? 4 : 5;
    const sequence = Array.from({ length }, () => Math.floor(Math.random() * config.grid));
    let inputIndex = 0;
    showStage("Visual Memory", `${stageHeader("Visual Memory", `Sequence: ${length}`)}
      <div class="visual-grid" id="visualGrid"></div><p id="visualFeedback" style="text-align:center;color:#aaa">Watch the sequence</p>`);
    const grid = $("visualGrid");
    const cellCount = state.difficulty === "easy" ? 9 : 16;
    for (let i = 0; i < cellCount; i += 1) {
      const cell = document.createElement("button");
      cell.className = "visual-cell";
      cell.dataset.index = i;
      grid.appendChild(cell);
    }
    const cells = [...grid.children];
    setTimeout(() => {
      sequence.forEach((cellIndex, sequenceIndex) => {
        setTimeout(() => {
          cells[cellIndex % cellCount].classList.add("active");
          playTone("tap");
          setTimeout(() => cells[cellIndex % cellCount].classList.remove("active"), 430);
        }, sequenceIndex * 650);
      });
      setTimeout(() => {
        $("visualFeedback").textContent = "Now repeat the sequence";
        cells.forEach(cell => {
          cell.onclick = () => {
            const index = Number(cell.dataset.index);
            cell.classList.add("active");
            setTimeout(() => cell.classList.remove("active"), 180);
            if (sequence[inputIndex] % cellCount === index) {
              playTone("success");
              inputIndex += 1;
              if (inputIndex === length) {
                const earned = state.difficulty === "hard" ? 55 : state.difficulty === "easy" ? 30 : 40;
                completeGame("visual", earned, 1);
                resultScreen("Visual Memory", "Sequence recreated perfectly.", earned, "replayVisual", startVisualMemory);
              }
            } else {
              playTone("wrong");
              $("visualFeedback").textContent = "Sequence missed — study it once more.";
              inputIndex = 0;
            }
          };
        });
      }, length * 650 + 500);
    }, 500);
  }

  function startLogicQuest() {
    const puzzles = [
      { prompt: "2, 4, 6, 8, ?", options: ["9", "10", "12", "11"], answer: "10", rule: "Add 2 each time" },
      { prompt: "3, 6, 12, 24, ?", options: ["30", "36", "48", "28"], answer: "48", rule: "Double each value" },
      { prompt: "1, 4, 9, 16, ?", options: ["20", "25", "24", "36"], answer: "25", rule: "Square numbers" },
      { prompt: "21, 18, 15, 12, ?", options: ["10", "9", "11", "8"], answer: "9", rule: "Subtract 3" },
      { prompt: "1, 1, 2, 3, 5, ?", options: ["7", "8", "9", "6"], answer: "8", rule: "Add the previous two values" }
    ];
    let round = 0;
    let score = 0;
    const count = state.difficulty === "easy" ? 3 : state.difficulty === "hard" ? 5 : 4;

    function nextPuzzle() {
      if (round >= count) {
        const earned = 20 + score * 8;
        completeGame("logic", earned, score);
        resultScreen("Logic Puzzle Quest", `You solved ${score} of ${count} logic puzzles.`, earned, "replayLogic", startLogicQuest);
        return;
      }
      const puzzle = puzzles[(round + 1) % puzzles.length];
      showStage("Logic Puzzle Quest", `${stageHeader("Logic Puzzle Quest", `Puzzle ${round + 1}/${count}`)}
        <div class="logic-puzzle"><p>Choose the next number</p><h4>${puzzle.prompt}</h4><div class="answer-grid" id="logicOptions"></div><p id="logicFeedback"></p></div>`);
      puzzle.options.forEach(option => {
        const button = document.createElement("button");
        button.className = "button";
        button.textContent = option;
        button.onclick = () => {
          [...$("logicOptions").children].forEach(child => child.disabled = true);
          if (option === puzzle.answer) {
            score += 1;
            playTone("success");
            $("logicFeedback").textContent = `Correct — ${puzzle.rule}.`;
          } else {
            playTone("wrong");
            $("logicFeedback").textContent = `Not quite — ${puzzle.answer} fits this rule: ${puzzle.rule}.`;
          }
          round += 1;
          setTimeout(nextPuzzle, 850);
        };
        $("logicOptions").appendChild(button);
      });
    }
    nextPuzzle();
  }

  function startSpaceExplorer() {
    let lane = 1;
    let score = 0;
    let timeLeft = state.difficulty === "easy" ? 18 : state.difficulty === "hard" ? 14 : 16;
    let running = true;
    showStage("Space Explorer", `${stageHeader("Space Explorer", `<span id="spaceScore">0</span> energy · <b id="spaceTime">${timeLeft}s</b>`)}
      <div class="space-arena" id="spaceArena"><div class="stars"></div><div class="space-ship" id="spaceShip">▲</div></div>
      <div class="space-controls"><button class="button" id="moveLeft" type="button">← Left</button><button class="button" id="moveRight" type="button">Right →</button></div>`);
    const ship = $("spaceShip");
    const arena = $("spaceArena");

    function move() {
      ship.style.left = `${lane * 33.333 + 16.666}%`;
    }
    move();
    $("moveLeft").onclick = () => { lane = Math.max(0, lane - 1); move(); playTone("tap"); };
    $("moveRight").onclick = () => { lane = Math.min(2, lane + 1); move(); playTone("tap"); };
    document.onkeydown = event => {
      if (!running) return;
      if (event.key === "ArrowLeft") $("moveLeft").click();
      if (event.key === "ArrowRight") $("moveRight").click();
    };

    const timer = setInterval(() => {
      timeLeft -= 1;
      if ($("spaceTime")) $("spaceTime").textContent = `${timeLeft}s`;
      if (timeLeft <= 0) {
        running = false;
        clearInterval(timer);
        clearInterval(spawner);
        document.onkeydown = null;
        const earned = 20 + score * 3;
        completeGame("space", earned, score);
        resultScreen("Space Explorer", `Mission complete with ${score} energy collected.`, earned, "replaySpace", startSpaceExplorer);
      }
    }, 1000);

    const spawner = setInterval(() => {
      if (!running) return;
      const object = document.createElement("div");
      const isStar = Math.random() > (state.difficulty === "hard" ? 0.62 : 0.48);
      const objectLane = Math.floor(Math.random() * 3);
      object.className = isStar ? "space-object star" : "space-object meteor";
      object.textContent = isStar ? "✦" : "●";
      object.style.left = `${objectLane * 33.333 + 16.666}%`;
      arena.appendChild(object);
      let top = -10;
      const fall = setInterval(() => {
        top += state.difficulty === "hard" ? 7 : 5;
        object.style.top = `${top}%`;
        if (top >= 82 && top <= 92 && objectLane === lane) {
          if (isStar) {
            score += 1;
            $("spaceScore").textContent = score;
            playTone("success");
          } else {
            score = Math.max(0, score - 1);
            $("spaceScore").textContent = score;
            playTone("wrong");
            arena.classList.add("impact");
            setTimeout(() => arena.classList.remove("impact"), 220);
          }
          clearInterval(fall);
          object.remove();
        }
        if (top > 100) { clearInterval(fall); object.remove(); }
      }, 35);
    }, state.difficulty === "hard" ? 650 : state.difficulty === "easy" ? 1100 : 850);
  }

  function startPatternMaster() {
    const patterns = [
      { cells: ["●", "●", "○", "●", "●", "?"], options: ["○", "●", "◆"], answer: "○" },
      { cells: ["▲", "◆", "▲", "◆", "▲", "?"], options: ["▲", "◆", "●"], answer: "◆" },
      { cells: ["1", "2", "4", "8", "16", "?"], options: ["20", "32", "24"], answer: "32" },
      { cells: ["◇", "◇", "◆", "◇", "◇", "?"], options: ["◇", "◆", "●"], answer: "◆" }
    ];
    let round = 0;
    let score = 0;
    const count = state.difficulty === "easy" ? 3 : state.difficulty === "hard" ? 6 : 4;

    function nextPattern() {
      if (round >= count) {
        const earned = 25 + score * 7;
        completeGame("pattern", earned, score);
        resultScreen("Pattern Master", `You mastered ${score} of ${count} patterns.`, earned, "replayPattern", startPatternMaster);
        return;
      }
      const pattern = patterns[round % patterns.length];
      showStage("Pattern Master", `${stageHeader("Pattern Master", `Pattern ${round + 1}/${count}`)}
        <div class="pattern-board" id="patternBoard">${pattern.cells.map(cell => `<span>${cell}</span>`).join("")}</div>
        <div class="pattern-options" id="patternOptions"></div><p id="patternFeedback" style="text-align:center"></p>`);
      pattern.options.forEach(option => {
        const button = document.createElement("button");
        button.className = "button";
        button.textContent = option;
        button.onclick = () => {
          [...$("patternOptions").children].forEach(child => child.disabled = true);
          if (option === pattern.answer) {
            score += 1;
            playTone("success");
            $("patternFeedback").textContent = "Pattern identified.";
          } else {
            playTone("wrong");
            $("patternFeedback").textContent = `The missing symbol was ${pattern.answer}.`;
          }
          round += 1;
          setTimeout(nextPattern, 750);
        };
        $("patternOptions").appendChild(button);
      });
    }
    nextPattern();
  }

  const gameRegistry = {
    number: startNumberQuest,
    memory: startMemoryMatch,
    word: startWordSprint,
    visual: startVisualMemory,
    logic: startLogicQuest,
    space: startSpaceExplorer,
    pattern: startPatternMaster
  };

  document.querySelectorAll("[data-game]").forEach(button => {
    button.addEventListener("click", () => {
      const launcher = gameRegistry[button.dataset.game];
      if (launcher) {
        document.onkeydown = null;
        launcher();
        panel.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  });

  $("difficulty").addEventListener("change", event => {
    state.difficulty = event.target.value;
    save();
    toast(`Difficulty set to ${state.difficulty}`);
  });

  $("soundToggle").addEventListener("click", () => {
    state.sound = !state.sound;
    save();
    render();
    if (state.sound) playTone("success");
  });

  $("profileForm").addEventListener("submit", event => {
    event.preventDefault();
    state.name = $("playerName").value.trim().slice(0, 24);
    save();
    render();
    toast(state.name ? `Profile saved as ${state.name}` : "Profile name cleared");
  });

  $("resetProgress").addEventListener("click", () => {
    if (!confirm("Reset this browser's Game World progress?")) return;
    state = { ...DEFAULT_STATE, tried: [], achievements: [], bests: {}, difficulty: "medium", sound: true };
    save();
    render();
    closeConsole();
    toast("Local progress reset");
  });

  $("menuToggle").addEventListener("click", () => {
    const open = $("mainNav").classList.toggle("open");
    $("menuToggle").setAttribute("aria-expanded", String(open));
  });

  document.querySelectorAll("#mainNav a").forEach(link => {
    link.addEventListener("click", () => {
      $("mainNav").classList.remove("open");
      $("menuToggle").setAttribute("aria-expanded", "false");
    });
  });

  const observedSections = [...document.querySelectorAll("main section[id]")];
  const navLinks = [...document.querySelectorAll("#mainNav a[href^='#']")];
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.find(entry => entry.isIntersecting);
      if (!visible) return;
      navLinks.forEach(link => link.classList.toggle("active", link.getAttribute("href") === `#${visible.target.id}`));
    }, { rootMargin: "-35% 0px -55%", threshold: 0 });
    observedSections.forEach(section => observer.observe(section));
  }

  render();
})();

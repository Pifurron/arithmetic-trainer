/*******************************************
 * script.js
 * - Implements Level 3 (20 slowest ops last 10 games)
 * - Uses a real-time timer excluding paused time
 *******************************************/

// === Global Variables ===

// Basic game state
let currentMode = '';
let currentLevel = 1;
let currentAnswer = '';
let correctAnswer = 0;
let problemCount = 0;
let correctCount = 0;

// Timer & Pause Management
let timerInterval = null;
let gameStartTime = 0;     // (ms) time the current game began
let pauseStartTime = 0;    // (ms) when we last paused
let totalPaused = 0;       // total paused time (ms) so far
let isPaused = false;      // pause flag
let timeElapsed = 0;       // total active playtime in seconds (for final score)

// For each problem's solve-time
let problemStartActiveTime = 0; // "active" seconds at which the problem started

// For Level 3 logic
let gameNumber = 1;           // increments each new game
let level3Operations = [];    // top 20 slowest for L3
let problemStartTime = 0;     // real clock when each problem is displayed (used if needed)

// operationHistory tracks each solved problem
// max of 10 games * 20 problems = 200 entries
// each entry: { mode, problem, correctAnswer, solveTime, timestamp, gameNumber }
let operationHistory = JSON.parse(localStorage.getItem('operationHistory')) || [];

// High scores for each mode & level
let highScores = JSON.parse(localStorage.getItem('highScores')) || {
  'sum':            { '1': [], '2': [], '3': [] },
  'subtraction':    { '1': [], '2': [], '3': [] },
  'multiplication': { '1': [], '2': [], '3': [] },
  'division':       { '1': [], '2': [], '3': [] },
  'mixed':          { '1': [], '2': [], '3': [] }
};

// === Core Functions ===

/**
 * Select a mode (sum, subtraction, etc.). Show the Level menu.
 */
function selectLevel(mode) {
  currentMode = mode;
  document.getElementById('menu').style.display = 'none';
  document.getElementById('levels').style.display = 'block';
}

/**
 * Start a new game at the chosen level.
 * 1. Clear any old timers
 * 2. Reset relevant state
 * 3. If Level 3, build slowest-20 array
 */
function startGame(level) {
  // Stop old intervals (if any)
  clearInterval(timerInterval);

  // Ensure we are not paused
  isPaused = false;

  // Basic UI setup
  currentLevel = level;
  document.getElementById('levels').style.display = 'none';
  document.getElementById('game').style.display = 'block';

  // Reset counters
  problemCount = 0;
  correctCount = 0;
  currentAnswer = '';

  // Reset the overall timer
  timeElapsed = 0;
  gameStartTime = Date.now();
  totalPaused = 0;
  pauseStartTime = 0;

  document.getElementById('time').innerText = '0';
  document.getElementById('counter').innerText = '0/20';
  document.getElementById('answer').innerHTML = '&nbsp;';

  // Start a new "game number" for history tracking
  gameNumber++;

  // If Level 3 => gather slowest 20 ops
  if (currentLevel === 3) {
    buildLevel3Operations();
  }

  startTimer();
  generateProblem();
}

/**
 * Build array of top 20 slowest ops for the current mode
 * from the last 10 games.
 */
function buildLevel3Operations() {
  let cutoffGame = gameNumber - 10;
  if (cutoffGame < 1) cutoffGame = 1;

  // Filter relevant ops
  let filtered = operationHistory.filter(
    (op) => op.mode === currentMode && op.gameNumber >= cutoffGame
  );

  // Sort descending by solveTime (slowest first)
  filtered.sort((a, b) => b.solveTime - a.solveTime);

  // Take top 20
  let top20 = filtered.slice(0, 20);

  // Shuffle them so user doesn't see in the same order
  shuffleArray(top20);

  level3Operations = top20;
}

/** 
 * A simple Fisher-Yates shuffle in-place.
 */
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

/**
 * Start the real-time timer that excludes paused intervals.
 * Runs once per second, updates 'timeElapsed'.
 */
function startTimer() {
  timerInterval = setInterval(() => {
    if (!isPaused) {
      const now = Date.now();
      // total active ms = now - gameStartTime - totalPaused
      const activeMs = now - gameStartTime - totalPaused;
      const activeSeconds = Math.floor(activeMs / 1000);
      timeElapsed = activeSeconds;

      // Update display
      document.getElementById('time').innerText = timeElapsed;
    }
  }, 1000);
}

/**
 * Stop the timer (clear interval).
 */
function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
}

/**
 * Pause the game.
 */
function pauseGame() {
  isPaused = true;
  pauseStartTime = Date.now();
  document.getElementById('pauseMenu').style.display = 'flex';
}

/**
 * Resume the game from pause.
 */
function resumeGame() {
  if (pauseStartTime) {
    // Add how long we were paused to totalPaused
    totalPaused += (Date.now() - pauseStartTime);
  }
  isPaused = false;
  pauseStartTime = 0;
  document.getElementById('pauseMenu').style.display = 'none';
}

/**
 * Restart the current level.
 */
function restartGame() {
  isPaused = false;
  document.getElementById('pauseMenu').style.display = 'none';
  startGame(currentLevel);
}

/**
 * Quit to menu.
 */
function quitGame() {
  stopTimer();
  document.getElementById('game').style.display = 'none';
  document.getElementById('pauseMenu').style.display = 'none';
  document.getElementById('menu').style.display = 'block';
}

/**
 * Generate a new problem. If Level 3, pull from the top 20 slowest array.
 */
function generateProblem() {
  if (problemCount >= 20) {
    finishGame();
    return;
  }

  problemCount++;
  document.getElementById('counter').innerText = `${correctCount}/20`;

  // We'll track the "active time" at which we show this problem
  problemStartActiveTime = getActiveTime();

  // If Level 3 => take from level3Operations
  if (currentLevel === 3) {
    if (problemCount > level3Operations.length) {
      // Not enough problems in the array => end
      finishGame();
      return;
    }
    const opObj = level3Operations[problemCount - 1];
    document.getElementById('problem').innerText = opObj.problem;
    correctAnswer = opObj.correctAnswer;

    currentAnswer = '';
    document.getElementById('answer').innerHTML = '&nbsp;';

    return;
  }

  // Otherwise, standard random generation
  let num1, num2, num3, num4;

  switch (currentLevel) {
    case 1:
      if (currentMode === 'sum' || currentMode === 'subtraction') {
        num1 = Math.floor(Math.random() * 90 + 10);
        num2 = Math.floor(Math.random() * 90 + 10);
      } else if (currentMode === 'multiplication') {
        num1 = Math.floor(Math.random() * 90 + 10);
        num2 = Math.floor(Math.random() * 9 + 1);
      } else if (currentMode === 'division') {
        num2 = Math.floor(Math.random() * 9 + 1);
        num1 = num2 * Math.floor(Math.random() * 90 + 10);
      } else if (currentMode === 'mixed') {
        let operations = ['+', '-', '*', '/'];
        let operation = operations[Math.floor(Math.random() * operations.length)];
        num1 = Math.floor(Math.random() * 90 + 10);
        num2 = Math.floor(Math.random() * 90 + 10);

        // If division, ensure integer
        if (operation === '/') {
          num2 = Math.floor(Math.random() * 9 + 1);
          num1 = num2 * Math.floor(Math.random() * 90 + 10);
        }

        const firstResult = eval(`${num1} ${operation} ${num2}`);
        let secondOperation = operations[Math.floor(Math.random() * operations.length)];
        num3 = Math.floor(Math.random() * 90 + 10);

        // If second is '/', ensure integer
        if (secondOperation === '/' && firstResult % num3 !== 0) {
          let nonDivOps = operations.filter(op => op !== '/');
          secondOperation = nonDivOps[Math.floor(Math.random() * nonDivOps.length)];
        }

        correctAnswer = eval(`${firstResult} ${secondOperation} ${num3}`);
        document.getElementById('problem').innerText =
          `${num1} ${operation} ${num2} ${secondOperation} ${num3}`;
        currentAnswer = '';
        document.getElementById('answer').innerHTML = '&nbsp;';
        return;
      }
      break;

    case 2:
      if (currentMode === 'sum' || currentMode === 'subtraction') {
        num1 = Math.floor(Math.random() * 9000 + 1000);
        num2 = Math.floor(Math.random() * 9000 + 1000);
      } else if (currentMode === 'multiplication') {
        num1 = Math.floor(Math.random() * 900 + 100);
        num2 = Math.floor(Math.random() * 9 + 1);
      } else if (currentMode === 'division') {
        num2 = Math.floor(Math.random() * 9 + 1);
        num1 = num2 * Math.floor(Math.random() * 900 + 100);
      } else if (currentMode === 'mixed') {
        num1 = Math.floor(Math.random() * 90 + 10);
        num2 = Math.floor(Math.random() * 90 + 10);
        num3 = Math.floor(Math.random() * 90 + 10);
        num4 = Math.floor(Math.random() * 90 + 10);

        let operations = ['+', '-', '*', '/'];
        let operation1 = operations[Math.floor(Math.random() * operations.length)];
        let operation2 = operations[Math.floor(Math.random() * operations.length)];
        let operation3 = operations[Math.floor(Math.random() * operations.length)];

        // Very simplified integer check for divisions
        if (operation2 === '/' || operation3 === '/') {
          num2 = Math.floor(Math.random() * 9 + 1);
          num1 = num2 * Math.floor(Math.random() * 90 + 10);
        }

        correctAnswer = eval(
          `${num1} ${operation1} ${num2} ${operation2} ${num3} ${operation3} ${num4}`
        );
        document.getElementById('problem').innerText =
          `${num1} ${operation1} ${num2} ${operation2} ${num3} ${operation3} ${num4}`;
        currentAnswer = '';
        document.getElementById('answer').innerHTML = '&nbsp;';
        return;
      }
      break;
  }

  // Single operation (sum, subtraction, multiplication, division)
  switch (currentMode) {
    case 'sum':
      correctAnswer = num1 + num2;
      document.getElementById('problem').innerText = `${num1} + ${num2}`;
      break;
    case 'subtraction':
      correctAnswer = num1 - num2;
      document.getElementById('problem').innerText = `${num1} - ${num2}`;
      break;
    case 'multiplication':
      correctAnswer = num1 * num2;
      document.getElementById('problem').innerText = `${num1} * ${num2}`;
      break;
    case 'division':
      correctAnswer = num1 / num2;
      document.getElementById('problem').innerText = `${num1} / ${num2}`;
      break;
    case 'mixed':
      // Already handled
      break;
  }

  currentAnswer = '';
  document.getElementById('answer').innerHTML = '&nbsp;';
}

/**
 * User presses a digit or '-'.
 * Immediately check if parseInt(currentAnswer) == correctAnswer.
 */
function appendNumber(num) {
  currentAnswer += num;
  document.getElementById('answer').innerHTML = currentAnswer || '&nbsp;';

  if (parseInt(currentAnswer) === correctAnswer) {
    // Compute how long this problem took (in active seconds)
    let nowActive = getActiveTime();
    let solveTime = nowActive - problemStartActiveTime;

    recordOperationTime(solveTime);

    correctCount++;
    document.getElementById('counter').innerText = `${correctCount}/20`;
    generateProblem();
  }
}

/**
 * Clear the current answer box.
 */
function clearAnswer() {
  currentAnswer = '';
  document.getElementById('answer').innerHTML = '&nbsp;';
}

/**
 * Finish the game after 20 problems.
 */
function finishGame() {
  stopTimer();
  saveHighScore(timeElapsed);
  showHighScores(currentMode);
}

/**
 * Save a high score for the current mode/level.
 * Sort ascending by time. Then persist.
 */
function saveHighScore(score) {
  const date = new Date().toLocaleString();
  highScores[currentMode][currentLevel].push({ score, date });
  highScores[currentMode][currentLevel].sort((a, b) => a.score - b.score);
  localStorage.setItem('highScores', JSON.stringify(highScores));
}

/**
 * Show the scoreboard for currentMode + currentLevel.
 */
function showHighScores(mode) {
  document.getElementById('game').style.display = 'none';
  document.getElementById('levels').style.display = 'none';
  document.getElementById('menu').style.display = 'none';
  document.getElementById('highscores').style.display = 'block';

  document.getElementById('mode').innerText =
    `${mode.charAt(0).toUpperCase() + mode.slice(1)} Level ${currentLevel}`;

  const scoreList = document.getElementById('scoreList');
  scoreList.innerHTML = '';

  highScores[mode][currentLevel].forEach((entry, index) => {
    const li = document.createElement('li');
    li.innerText = `${index + 1}. ${entry.score}s - ${entry.date}`;
    scoreList.appendChild(li);
  });
}

/**
 * Show scoreboard for a specific level (triggered by scoreboard icon).
 */
function showModeHighScores(level) {
  currentLevel = level;
  showHighScores(currentMode);
}

/**
 * Back to the level selection screen from scoreboard.
 */
function backToLevels() {
  document.getElementById('highscores').style.display = 'none';
  document.getElementById('levels').style.display = 'block';
}

/**
 * Back to the main menu from levels or scoreboard.
 */
function backToMenu() {
  stopTimer();
  document.getElementById('pauseMenu').style.display = 'none';
  document.getElementById('highscores').style.display = 'none';
  document.getElementById('levels').style.display = 'none';
  document.getElementById('menu').style.display = 'block';
}

/**
 * Record operation solve time.
 * Keep only last 10 games’ data and up to 200 entries.
 */
function recordOperationTime(solveTime) {
  let probText = document.getElementById('problem').innerText;

  let entry = {
    mode: currentMode,
    problem: probText,
    correctAnswer: correctAnswer,
    solveTime: solveTime,
    timestamp: Date.now(),
    gameNumber: gameNumber
  };

  operationHistory.push(entry);

  // Keep only last 10 games
  let minGameToKeep = gameNumber - 10;
  if (minGameToKeep < 1) minGameToKeep = 1;

  operationHistory = operationHistory.filter(op => op.gameNumber >= minGameToKeep);

  // Also ensure we don't exceed 200 total
  if (operationHistory.length > 200) {
    // Keep the newest 200 by timestamp
    operationHistory.sort((a, b) => a.timestamp - b.timestamp);
    operationHistory = operationHistory.slice(-200);
  }

  localStorage.setItem('operationHistory', JSON.stringify(operationHistory));
}

/**
 * Returns how many "active" seconds have elapsed
 * since the game started, ignoring paused time.
 */
function getActiveTime() {
  const now = Date.now();
  const activeMs = now - gameStartTime - totalPaused;
  return activeMs / 1000; // float seconds
}

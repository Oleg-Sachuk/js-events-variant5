const STORAGE_KEY = "snake-high-score-v1";
const GRID = 20;
const CANVAS_SIZE = 600;
const CELL = CANVAS_SIZE / GRID;

const DIR = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function opposite(a, b) {
  return a.x + b.x === 0 && a.y + b.y === 0;
}

function levelFromScore(score) {
  return 1 + Math.floor(score / 5);
}

/** Let native / accordion behavior win when focus is on those controls. */
function shouldIgnoreKeyForGame(e) {
  const t = e.target;
  if (!t || typeof t.closest !== "function") return false;
  if (t.closest("[data-accordion-trigger]")) return true;
  if (t instanceof HTMLTextAreaElement) return true;
  if (t instanceof HTMLSelectElement) return true;
  if (t instanceof HTMLInputElement) {
    const ty = t.type;
    if (ty === "radio" || ty === "checkbox") {
      if (/^Arrow(?:Up|Down|Left|Right)$/.test(e.key)) return true;
      if (e.key === " " || e.key === "Enter") return true;
      return false;
    }
    if (
      ["text", "search", "email", "number", "password", "url", "tel", "date", ""].includes(ty)
    ) {
      return true;
    }
  }
  return false;
}

function tickMsForLevel(level) {
  const base = 180;
  const min = 55;
  const step = 12;
  return Math.max(min, base - (level - 1) * step);
}

export class SnakeGame {
  constructor(options) {
    this.canvas = options.canvas;
    this.ctx = this.canvas.getContext("2d");
    this.scoreEl = options.scoreEl;
    this.highEl = options.highEl;
    this.levelEl = options.levelEl;
    this.overlay = options.overlay;
    this.overlayTitle = options.overlayTitle;
    this.overlayScore = options.overlayScore;
    this.restartBtn = options.restartBtn;
    this.pauseBtn = options.pauseBtn;

    this._timer = null;
    this._raf = null;
    this._boundKey = this._onKeyDown.bind(this);

    this._pendingDir = null;
    this._lastAppliedDir = DIR.right;

    this.resetState();
    this.highScore = this._readHigh();
    this._updateHud();

    this.restartBtn?.addEventListener("click", () => this.restart());
    this.pauseBtn?.addEventListener("click", () => this.togglePause());
    window.addEventListener("keydown", this._boundKey);
  }

  destroy() {
    this._stopLoop();
    window.removeEventListener("keydown", this._boundKey);
  }

  resetState() {
    const mid = Math.floor(GRID / 2);
    this.snake = [
      { x: mid - 1, y: mid },
      { x: mid - 2, y: mid },
      { x: mid - 3, y: mid },
    ];
    this.direction = { ...DIR.right };
    this._pendingDir = null;
    this._lastAppliedDir = { ...this.direction };
    this.score = 0;
    this.gameOver = false;
    this.paused = false;
    this.food = this._spawnFood();
  }

  _readHigh() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      const n = v == null ? 0 : parseInt(v, 10);
      return Number.isFinite(n) ? n : 0;
    } catch {
      return 0;
    }
  }

  _writeHigh(n) {
    try {
      localStorage.setItem(STORAGE_KEY, String(n));
    } catch {
      /* ignore quota / private mode */
    }
  }

  _spawnFood() {
    const taken = new Set(this.snake.map((s) => `${s.x},${s.y}`));
    let x;
    let y;
    let guard = 0;
    do {
      x = Math.floor(Math.random() * GRID);
      y = Math.floor(Math.random() * GRID);
      guard += 1;
    } while (taken.has(`${x},${y}`) && guard < 500);

    if (taken.has(`${x},${y}`)) {
      return null;
    }
    return { x, y };
  }

  _cellKey(x, y) {
    return `${x},${y}`;
  }

  _queueDirection(next) {
    if (opposite(next, this._lastAppliedDir)) {
      return;
    }
    this._pendingDir = next;
  }

  _applyPendingDirection() {
    if (!this._pendingDir) return;
    if (opposite(this._pendingDir, this._lastAppliedDir)) {
      this._pendingDir = null;
      return;
    }
    this.direction = this._pendingDir;
    this._lastAppliedDir = { ...this.direction };
    this._pendingDir = null;
  }

  _tickMs() {
    return tickMsForLevel(levelFromScore(this.score));
  }

  _step() {
    if (this.gameOver || this.paused) return;

    this._applyPendingDirection();
    const head = this.snake[0];
    const nx = head.x + this.direction.x;
    const ny = head.y + this.direction.y;

    if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) {
      this._endGame();
      return;
    }

    const newHead = { x: nx, y: ny };

    const selfHit = this.snake.some((s) => s.x === nx && s.y === ny);
    if (selfHit) {
      this._endGame();
      return;
    }

    this.snake.unshift(newHead);

    if (this.food && nx === this.food.x && ny === this.food.y) {
      this.score += 1;
      if (this.score > this.highScore) {
        this.highScore = this.score;
        this._writeHigh(this.highScore);
      }
      if (this.snake.length >= GRID * GRID) {
        this.food = null;
        this._winGame();
        return;
      }
      const nextFood = this._spawnFood();
      this.food = nextFood;
      this._restartTimer();
    } else {
      this.snake.pop();
    }

    this._updateHud();
  }

  _showOverlay(scoreLine, titleText) {
    if (this.overlayTitle && titleText) {
      this.overlayTitle.textContent = titleText;
    }
    if (this.overlay) {
      this.overlay.classList.remove("is-hidden");
      this.overlay.setAttribute("aria-hidden", "false");
      if (this.overlayScore) {
        this.overlayScore.textContent = scoreLine;
      }
    }
  }

  _endGame() {
    this.gameOver = true;
    this._stopLoop();
    this._showOverlay(
      `Рахунок: ${this.score} (рекорд: ${this.highScore})`,
      "Кінець гри"
    );
    this.pauseBtn?.setAttribute("disabled", "");
  }

  _winGame() {
    this.gameOver = true;
    this._stopLoop();
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this._writeHigh(this.highScore);
    }
    this._updateHud();
    this._showOverlay(
      `Ви заповнили все поле! Рахунок: ${this.score}.`,
      "Перемога"
    );
    this.pauseBtn?.setAttribute("disabled", "");
  }

  _hideOverlay() {
    if (this.overlay) {
      this.overlay.classList.add("is-hidden");
      this.overlay.setAttribute("aria-hidden", "true");
    }
    this.pauseBtn?.removeAttribute("disabled");
  }

  _render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.fillStyle = "#12141a";
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.strokeStyle = "#2a3140";
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID; i += 1) {
      const p = i * CELL;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, CANVAS_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(CANVAS_SIZE, p);
      ctx.stroke();
    }

    ctx.fillStyle = "#3dd68c";
    this.snake.forEach((seg, i) => {
      const pad = i === 0 ? 2 : 3;
      ctx.fillRect(
        seg.x * CELL + pad,
        seg.y * CELL + pad,
        CELL - pad * 2,
        CELL - pad * 2
      );
    });

    if (this.food) {
      ctx.fillStyle = "#ff6b6b";
      const r = CELL * 0.35;
      const cx = this.food.x * CELL + CELL / 2;
      const cy = this.food.y * CELL + CELL / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.paused && !this.gameOver) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.fillStyle = "#e8eaef";
      ctx.font = "bold 28px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Пауза", CANVAS_SIZE / 2, CANVAS_SIZE / 2);
    }
  }

  _loop() {
    this._render();
    this._raf = requestAnimationFrame(() => this._loop());
  }

  _stopLoop() {
    if (this._raf != null) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    if (this._timer != null) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  _restartTimer() {
    if (this.gameOver) return;
    if (this._timer != null) {
      clearInterval(this._timer);
      this._timer = null;
    }
    this._timer = setInterval(() => {
      this._step();
    }, this._tickMs());
  }

  _updateHud() {
    if (this.scoreEl) this.scoreEl.textContent = String(this.score);
    if (this.highEl) this.highEl.textContent = String(this.highScore);
    if (this.levelEl) this.levelEl.textContent = String(levelFromScore(this.score));
  }

  start() {
    this._stopLoop();
    this._hideOverlay();
    this._updateHud();
    this._raf = requestAnimationFrame(() => this._loop());
    this._restartTimer();
  }

  restart() {
    this._stopLoop();
    this.resetState();
    this._hideOverlay();
    this._updateHud();
    this._raf = requestAnimationFrame(() => this._loop());
    this._restartTimer();
  }

  togglePause() {
    if (this.gameOver) return;
    this.paused = !this.paused;
    this.pauseBtn?.setAttribute("aria-pressed", String(this.paused));
    if (this.paused) {
      if (this._timer != null) {
        clearInterval(this._timer);
        this._timer = null;
      }
    } else {
      this._restartTimer();
    }
  }

  _onKeyDown(e) {
    if (shouldIgnoreKeyForGame(e)) {
      return;
    }

    if (e.key === "r" || e.key === "R") {
      if (!e.repeat) {
        e.preventDefault();
        this.restart();
      }
      return;
    }

    if (e.key === " " || e.code === "Space") {
      e.preventDefault();
      this.togglePause();
      return;
    }

    const keyMap = {
      ArrowUp: DIR.up,
      ArrowDown: DIR.down,
      ArrowLeft: DIR.left,
      ArrowRight: DIR.right,
      w: DIR.up,
      W: DIR.up,
      s: DIR.down,
      S: DIR.down,
      a: DIR.left,
      A: DIR.left,
      d: DIR.right,
      D: DIR.right,
    };

    const next = keyMap[e.key];
    if (!next) return;

    e.preventDefault();
    this._queueDirection(next);
  }
}

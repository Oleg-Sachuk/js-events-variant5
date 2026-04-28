import { initAccordionDelegation, setAccordionMode } from "./accordion.js";
import { SnakeGame } from "./snake.js";

initAccordionDelegation();

const outer = document.getElementById("demo-accordion");
const modeRadios = document.querySelectorAll('input[name="accordion-mode"]');

function syncModeFromUI() {
  const selected = document.querySelector('input[name="accordion-mode"]:checked');
  const mode = selected?.value === "multiple" ? "multiple" : "single";
  setAccordionMode(outer, mode);
}

modeRadios.forEach((r) => {
  r.addEventListener("change", syncModeFromUI);
});
syncModeFromUI();

const canvas = document.getElementById("snake-canvas");
const game = new SnakeGame({
  canvas,
  scoreEl: document.getElementById("snake-score"),
  highEl: document.getElementById("snake-high"),
  levelEl: document.getElementById("snake-level"),
  overlay: document.getElementById("snake-overlay"),
  overlayTitle: document.getElementById("snake-over-title"),
  overlayScore: document.getElementById("snake-over-score"),
  restartBtn: document.getElementById("snake-restart"),
  pauseBtn: document.getElementById("snake-pause"),
});

game.start();

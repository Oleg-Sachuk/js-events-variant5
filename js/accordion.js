/**
 * Accordion with document-level delegation, ARIA sync, nested accordions,
 * single vs multiple mode per [data-accordion] root.
 */

const ACC_ROOT = "[data-accordion]";
const TRIGGER = "[data-accordion-trigger]";

function getAccordionRoot(trigger) {
  return trigger.closest(ACC_ROOT);
}

function getPanel(trigger) {
  const id = trigger.getAttribute("aria-controls");
  if (!id) return null;
  return document.getElementById(id);
}

function getTriggersInRoot(root) {
  return Array.from(root.querySelectorAll(TRIGGER)).filter((el) => getAccordionRoot(el) === root);
}

function setOpen(trigger, open) {
  const panel = getPanel(trigger);
  if (!panel) return;

  trigger.setAttribute("aria-expanded", String(open));
  panel.setAttribute("aria-hidden", String(!open));
  panel.classList.toggle("is-open", open);
  if (open) {
    panel.removeAttribute("inert");
  } else {
    panel.setAttribute("inert", "");
  }
}

function closeOthersInRoot(root, exceptTrigger) {
  for (const t of getTriggersInRoot(root)) {
    if (t !== exceptTrigger) {
      setOpen(t, false);
    }
  }
}

function toggle(trigger) {
  const root = getAccordionRoot(trigger);
  if (!root) return;

  const expanded = trigger.getAttribute("aria-expanded") === "true";
  const mode = root.getAttribute("data-accordion-mode") || "single";
  const willOpen = !expanded;

  if (willOpen && mode === "single") {
    closeOthersInRoot(root, trigger);
  }

  setOpen(trigger, willOpen);
}

function focusTriggerAt(root, index) {
  const list = getTriggersInRoot(root);
  if (!list.length) return;
  const i = ((index % list.length) + list.length) % list.length;
  list[i].focus();
}

function currentTriggerIndex(root, trigger) {
  const list = getTriggersInRoot(root);
  return list.indexOf(trigger);
}

function onKeydown(e) {
  const trigger = e.target.closest(TRIGGER);
  if (!trigger || !document.contains(trigger)) return;

  const root = getAccordionRoot(trigger);
  if (!root) return;

  const keys = [
    "Enter",
    " ",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Home",
    "End",
  ];
  if (!keys.includes(e.key)) return;

  let handled = false;
  const idx = currentTriggerIndex(root, trigger);
  const list = getTriggersInRoot(root);

  switch (e.key) {
    case "Enter":
    case " ":
      e.preventDefault();
      toggle(trigger);
      handled = true;
      break;
    case "ArrowDown":
    case "ArrowRight":
      e.preventDefault();
      focusTriggerAt(root, idx + 1);
      handled = true;
      break;
    case "ArrowUp":
    case "ArrowLeft":
      e.preventDefault();
      focusTriggerAt(root, idx - 1);
      handled = true;
      break;
    case "Home":
      e.preventDefault();
      if (list[0]) list[0].focus();
      handled = true;
      break;
    case "End":
      e.preventDefault();
      if (list.length) list[list.length - 1].focus();
      handled = true;
      break;
    default:
      break;
  }

  if (handled) {
    e.stopPropagation();
  }
}

function onClick(e) {
  const trigger = e.target.closest(TRIGGER);
  if (!trigger || !document.contains(trigger)) return;
  if (e.button !== 0) return;

  e.preventDefault();
  toggle(trigger);
}

let bound = false;

export function initAccordionDelegation() {
  if (bound) return;
  bound = true;
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKeydown, true);
}

export function setAccordionMode(outerRoot, mode) {
  if (!outerRoot) return;
  const m = mode === "multiple" ? "multiple" : "single";
  outerRoot.setAttribute("data-accordion-mode", m);
}

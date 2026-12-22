import { locale } from "./i18n.js";

export function setupCalendar(trigger, selectedDate, openDay) {
  const panel = document.querySelector("#journal-calendar");
  const month = panel.querySelector("#calendar-month");
  const year = panel.querySelector("#calendar-year");
  const previous = panel.querySelector("#month-prev");
  const next = panel.querySelector("#month-next");
  const week = panel.querySelector(".calendar-week");
  const days = panel.querySelector(".calendar-days");
  let cursor;

  function close(restoreFocus) {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus();
  }

  function render() {
    const first = new Date(cursor);
    first.setDate(1);
    const last = new Date(first);
    last.setMonth(last.getMonth() + 1, 0);
    month.value = String(cursor.getMonth());
    year.value = cursor.getFullYear();
    previous.disabled = year.value === "1" && month.value === "0";
    next.disabled = year.value === "9999" && month.value === "11";
    days.replaceChildren();
    const today = new Date().toDateString();
    const selected = selectedDate().toDateString();
    for (let n = 1; n <= last.getDate(); n++) {
      const date = new Date(first);
      date.setDate(n);
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = n;
      button.tabIndex = n === cursor.getDate() ? 0 : -1;
      button.setAttribute("aria-label", date.toLocaleDateString(locale(), { dateStyle: "full" }));
      button.setAttribute("aria-pressed", date.toDateString() === selected);
      if (date.toDateString() === today) button.setAttribute("aria-current", "date");
      if (n === 1) button.style.gridColumnStart = first.getDay() + 1;
      button.onclick = () => { close(true); openDay(date); };
      days.append(button);
    }
  }

  function moveMonth(y, m) {
    const last = new Date(cursor);
    last.setFullYear(y, m + 1, 0);
    cursor.setFullYear(y, m, Math.min(cursor.getDate(), last.getDate()));
    render();
  }

  previous.onclick = () => moveMonth(cursor.getFullYear(), cursor.getMonth() - 1);
  next.onclick = () => moveMonth(cursor.getFullYear(), cursor.getMonth() + 1);
  month.onchange = () => moveMonth(cursor.getFullYear(), Number(month.value));
  year.onchange = () => {
    if (year.value && year.validity.valid) moveMonth(year.valueAsNumber, cursor.getMonth());
    else year.value = cursor.getFullYear();
  };

  trigger.onclick = () => {
    if (!panel.hidden) return close(true);
    cursor = new Date(selectedDate());
    month.replaceChildren();
    week.replaceChildren();
    for (let i = 0; i < 12; i++) {
      const label = new Date(2024, i, 1).toLocaleDateString(locale(), { month: "long" });
      month.add(new Option(label, i));
    }
    for (let i = 0; i < 7; i++) {
      const label = document.createElement("span");
      label.textContent = new Date(2024, 0, 7 + i).toLocaleDateString(locale(), { weekday: locale() === "he-IL" ? "narrow" : "short" });
      week.append(label);
    }
    render();
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    days.children[cursor.getDate() - 1].focus();
  };

  panel.onkeydown = event => {
    if (event.key === "Escape") { event.preventDefault(); close(true); return; }
    if (!days.contains(event.target)) return;
    const forward = document.documentElement.dir === "rtl" ? -1 : 1;
    const offset = { ArrowRight: forward, ArrowLeft: -forward, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!offset) return;
    event.preventDefault();
    const target = new Date(cursor);
    target.setDate(Number(event.target.textContent) + offset);
    if (target.getFullYear() < 1 || target.getFullYear() > 9999) return;
    cursor = target;
    render();
    days.children[cursor.getDate() - 1].focus();
  };

  function dismissOutside(event) {
    if (!panel.hidden && !panel.contains(event.target) && !trigger.contains(event.target)) close(false);
  }
  document.addEventListener("pointerdown", dismissOutside);
  document.addEventListener("focusin", dismissOutside);
}

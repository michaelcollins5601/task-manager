import { read, save } from "./api.js";
import { icon } from "./icons.js";

const descriptions = [
  "אפשר לדרג את היום",
  "הרבה פחות ממה שציפיתי",
  "פחות ממה שציפיתי",
  "בהתאם לציפיות",
  "מעל לציפיות",
  "הרבה מעבר לציפיות",
];

// Use local calendar components, even when UTC is already on another day.
export function dayKey(date) {
  const pad = value => String(value).padStart(2, "0");
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
}

export function setupJournal(items, date, entry) {
  const journal = document.querySelector("#journal");
  const time = journal.querySelector("time");
  const today = document.querySelector("#today");
  const error = document.querySelector("#day-error");
  const choices = document.querySelector("#choices");
  const stars = document.querySelector("#stars");
  const description = document.querySelector("#rating-description");
  let selected = new Set(entry.item_ids);
  // Keep names for queued day edits, which contain just IDs and a rating.
  const archived = new Map(Object.entries(entry.archived ?? {}));
  let rating = entry.rating;
  let loading = false;

  function persist() {
    save("/api/days/" + dayKey(date), { rating, item_ids: [...selected] });
  }

  function showDate() {
    const now = new Date();
    time.dateTime = dayKey(date);
    time.textContent = date.toLocaleDateString("he-IL", {
      weekday: "long", day: "numeric", month: "long",
      year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
    });
    today.textContent = dayKey(now) === dayKey(date) ? "היום" : "חזרה להיום";
  }

  async function openDay(target) {
    if (loading) return;
    loading = true;
    error.hidden = true;
    journal.setAttribute("aria-busy", "true");
    try {
      const data = await read("/api/days/" + dayKey(target));
      date = target;
      selected = new Set(data.item_ids);
      for (const [id, name] of Object.entries(data.archived ?? {})) archived.set(id, name);
      rating = data.rating;
      showDate();
      refreshChoices();
      showRating();
    } catch {
      // Leave the date label and its data together until a successful read.
      error.querySelector("button").onclick = () => openDay(target);
      error.hidden = false;
    } finally {
      journal.removeAttribute("aria-busy");
      loading = false;
    }
  }

  function move(offset) {
    const target = new Date(date);
    target.setDate(date.getDate() + offset);
    openDay(target);
  }
  document.querySelector("#previous").onclick = () => move(-1);
  document.querySelector("#next").onclick = () => move(1);
  today.onclick = () => openDay(new Date());
  window.addEventListener("focus", showDate);

  function refreshChoices(edited) {
    // Editing text on blur must not replace the chip being clicked.
    if (edited) {
      const label = choices.querySelector(`[data-id="${edited.id}"] bdi`);
      if (label) label.textContent = edited.name;
      return;
    }
    const chips = new Map();
    function displayInOrder() {
      // Map insertion order keeps the original list order for unmarked items.
      const order = new Set([...selected, ...chips.keys()]);
      choices.replaceChildren(...Array.from(order, id => chips.get(id)).filter(Boolean));
    }
    for (const item of items) {
      if (item.finished && !selected.has(item.id)) continue;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.dataset.id = item.id;
      chip.className = "chip";
      chip.title = item.group_name;
      chip.setAttribute("aria-pressed", selected.has(item.id));
      const label = document.createElement("bdi");
      label.textContent = item.name;
      chip.append(icon("check"), label);
      chip.onclick = () => {
        if (loading) return;
        if (selected.has(item.id)) selected.delete(item.id);
        else selected = new Set([item.id, ...selected]);
        chip.setAttribute("aria-pressed", selected.has(item.id));
        const focused = document.activeElement === chip;
        displayInOrder();
        if (focused) chip.focus({ preventScroll: true });
        persist();
      };
      chips.set(item.id, chip);
    }
    for (const id of selected) {
      if (!archived.has(id)) continue;
      const record = document.createElement("span");
      record.className = "chip archived";
      record.title = "פעילות שנשמרה ביומן לאחר מחיקת המשימה";
      const label = document.createElement("bdi");
      label.textContent = archived.get(id);
      record.append(icon("check"), label);
      chips.set(id, record);
    }
    displayInOrder();
    document.querySelector("#journal-empty").hidden = !!choices.childElementCount;
  }

  function showRating(preview = null) {
    const value = preview ?? rating ?? 0;
    for (const [index, star] of [...stars.children].entries()) {
      star.classList.toggle("filled", index < value);
      star.setAttribute("aria-pressed", rating === index + 1);
      star.title = rating === index + 1 ? "ביטול הדירוג" : descriptions[index + 1];
    }
    description.textContent = descriptions[value];
  }

  for (let value = 1; value <= 5; value++) {
    const star = document.createElement("button");
    star.type = "button";
    star.append(icon("star"));
    star.setAttribute("aria-label", value + " מתוך 5, " + descriptions[value]);
    star.onpointerenter = event => {
      if (event.pointerType === "mouse") showRating(value);
    };
    star.onclick = () => {
      if (loading) return;
      rating = rating === value ? null : value;
      showRating();
      persist();
    };
    stars.append(star);
  }
  stars.onpointerleave = () => showRating();
  showDate();
  refreshChoices();
  showRating();
  function itemsDeleted(removed) {
    for (const item of removed) archived.set(item.id, item.name);
    refreshChoices();
  }
  return { refreshChoices, itemsDeleted };
}

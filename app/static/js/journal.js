import { categoryLabel, t, locale } from "./i18n.js";
import { read, save } from "./api.js";
import { icon } from "./icons.js";

const describeRating = value => t("rating" + value);

// Use local calendar components, even when UTC is already on another day.
export function dayKey(date) {
  const pad = value => String(value).padStart(2, "0");
  return [String(date.getFullYear()).padStart(4, "0"), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
}

export function setupJournal(items, date, entry, categories) {
  const journal = document.querySelector("#journal");
  const time = journal.querySelector("time");
  const chooseDate = journal.querySelector("#choose-date");
  const picker = journal.querySelector("#journal-date");
  const today = document.querySelector("#today");
  const error = document.querySelector("#day-error");
  const choices = document.querySelector("#choices");
  const stars = document.querySelector("#stars");
  const description = document.querySelector("#rating-description");
  const note = document.querySelector("#daily-note");
  note.value = entry.note ?? "";
  note.addEventListener("input", persist);
  let selected = new Set(entry.item_ids);
  // Keep names for queued day edits, which contain no label metadata.
  const archived = new Map(Object.entries(entry.archived ?? {}));
  let rating = entry.rating;
  let loading = false;

  function persist() {
    save("/api/days/" + dayKey(date), { rating, item_ids: [...selected], note: note.value });
  }

  function showDate() {
    const now = new Date();
    time.dateTime = dayKey(date);
    time.textContent = date.toLocaleDateString(locale(), {
      weekday: "long", day: "numeric", month: "long",
      year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
    });
    picker.value = time.dateTime;
    chooseDate.setAttribute("aria-label", t("chooseDate") + ", " + time.textContent);
    today.textContent = dayKey(now) === dayKey(date) ? t("today") : t("backToday");
  }

  async function openDay(target) {
    if (loading) return;
    loading = true;
    note.readOnly = true;
    error.hidden = true;
    journal.setAttribute("aria-busy", "true");
    try {
      const data = await read("/api/days/" + dayKey(target));
      date = target;
      selected = new Set(data.item_ids);
      for (const [id, name] of Object.entries(data.archived ?? {})) archived.set(id, name);
      rating = data.rating;
      note.value = data.note ?? "";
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
      note.readOnly = false;
    }
  }

  function move(offset) {
    const target = new Date(date);
    target.setDate(date.getDate() + offset);
    openDay(target);
  }
  document.querySelector("#previous").onclick = () => move(-1);
  document.querySelector("#next").onclick = () => move(1);
  chooseDate.onclick = () => {
    if (loading) return;
    picker.value = dayKey(date);
    try {
      picker.showPicker();
    } catch {
      // Browsers without a picker API can still edit a native date field.
      picker.removeAttribute("tabindex");
      picker.focus();
    }
  };
  picker.onchange = () => {
    const value = picker.value;
    const valid = picker.validity.valid;
    picker.value = dayKey(date);
    if (value && valid && value !== picker.value) openDay(new Date(value + "T12:00:00"));
  };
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
    const ranks = new Map([...categories].map((name, index) => [name, index]));
    const ordered = [...items].sort((a, b) => ranks.get(a.group_name) - ranks.get(b.group_name));
    for (const item of ordered) {
      if (item.finished && !selected.has(item.id)) continue;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.dataset.id = item.id;
      chip.className = "chip";
      chip.title = categoryLabel(item.group_name, categories);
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
      record.title = t("archived");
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
      star.setAttribute("aria-label", (index + 1) + t("outOfFive") + describeRating(index + 1));
      star.title = rating === index + 1 ? t("clearRating") : describeRating(index + 1);
    }
    description.textContent = describeRating(value);
  }

  for (let value = 1; value <= 5; value++) {
    const star = document.createElement("button");
    star.type = "button";
    star.append(icon("star"));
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
  function refresh() {
    showDate();
    refreshChoices();
    showRating();
  }
  refresh();
  function itemsDeleted(removed) {
    for (const item of removed) archived.set(item.id, item.name);
    refreshChoices();
  }
  return { refresh, refreshChoices, itemsDeleted };
}

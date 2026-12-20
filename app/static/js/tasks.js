import { deleteCategory, remove, save } from "./api.js";
import { confirmDeletion } from "./deletion.js";
import { editCategory, chooseCategory } from "./category-editor.js";
import { icon } from "./icons.js";
import { groupIcons, setupComposer } from "./composer.js";

function button(label, className, symbol) {
  const control = document.createElement("button");
  control.type = "button";
  control.className = className;
  control.setAttribute("aria-label", label);
  control.title = label;
  control.append(icon(symbol));
  return control;
}

// Swap just this field on blur, leaving the next click target in place.
function editable(item, field, onSave) {
  const isName = field === "name";
  const control = document.createElement("button");
  control.type = "button";
  control.className = "field " + field;
  control.dir = "auto";
  function refresh() {
    control.textContent = item[field];
    control.classList.toggle("blank", !item[field]);
    if (!item[field]) {
      const hint = document.createElement("span");
      hint.textContent = "הוספת הערה";
      control.append(icon("art"), hint);
    }
  }
  refresh();
  control.onclick = () => {
    const input = document.createElement("input");
    input.className = control.className;
    input.value = item[field];
    input.dir = "auto";
    input.maxLength = isName ? 120 : 300;
    input.setAttribute("aria-label", isName ? "שם המשימה" : "הערה");
    control.replaceWith(input);
    input.focus();
    input.select();
    input.onkeydown = (event) => {
      if (event.isComposing) return;
      if (event.key === "Escape") input.value = item[field];
      if (event.key === "Enter" || event.key === "Escape") {
        event.preventDefault();
        input.blur();
        control.focus();
      }
    };
    input.onblur = () => {
      const value = input.value.trim();
      input.replaceWith(control);
      if ((isName && !value) || item[field] === value) return;
      item[field] = value;
      refresh();
      onSave();
    };
  };
  return control;
}

export function setupTasks(items, categoryNames, journal) {
  const groups = document.querySelector("#groups");
  const finished = document.querySelector("#finished");
  const empty = document.querySelector("#empty");
  const categories = new Set(categoryNames);

  function persist(item, editing = false) {
    const { id, ...data } = item;
    save("/api/items/" + id, data);
    journal.refreshChoices(editing ? item : null);
  }

  const composer = setupComposer(items, categories, (name, groupName) => {
    const item = { id: crypto.randomUUID(), name, group_name: groupName, note: "", finished: false };
    items.push(item);
    persist(item);
    render();
    groups.querySelector(`[data-id="${item.id}"] .name`).focus();
  }, confirmCategory, rename);

  function rename(name) {
    editCategory(name, newName => {
      const names = [...categories];
      categories.clear();
      for (const value of names) categories.add(value === name ? newName : value);
      for (const item of items) {
        if (item.group_name === name) item.group_name = newName;
      }
      composer.renamed(name, newName);
      journal.refreshChoices();
      render();
      const item = items.find(item => !item.finished && item.group_name === newName);
      if (item) groups.querySelector(`[data-id="${item.id}"]`).closest("section").querySelector(".rename").focus();
    });
  }

  function removeFromList(removed) {
    const ids = new Set(removed.map(item => item.id));
    const remaining = items.filter(item => !ids.has(item.id));
    items.splice(0, items.length, ...remaining);
    journal.itemsDeleted(removed);
    render();
  }

  function confirmDelete(item, row) {
    confirmDeletion({
      title: "למחוק את המשימה",
      name: item.name,
      description: "המשימה וההערה שלה יימחקו לצמיתות. סימונים שכבר נשמרו ביומן יישארו בו.",
      onDelete() {
        const index = [...document.querySelectorAll(".row")].indexOf(row);
        remove("/api/items/" + item.id);
        removeFromList([item]);
        const rows = document.querySelectorAll(".row");
        const next = rows[index] ?? rows[index - 1];
        const target = next?.closest("details:not([open])")?.querySelector("summary")
          ?? next?.querySelector(".name") ?? document.querySelector("#composer input");
        target.focus({ preventScroll: true });
      },
    });
  }

  function confirmCategory(name) {
    const removed = items.filter(item => item.group_name === name);
    const completed = removed.filter(item => item.finished).length;
    const count = removed.length === 1 ? "משימה אחת" : removed.length + " משימות";
    const details = completed === 1 ? "משימה אחת כבר הושלמה. "
      : completed > 1 ? completed + " מהן כבר הושלמו. " : "";
    confirmDeletion({
      title: "למחוק את הקטגוריה",
      name,
      description: removed.length
        ? "בקטגוריה יש " + count + ". " + details +
          "הקטגוריה וכל המשימות שבה יימחקו לצמיתות. הסימונים ביומן יישמרו."
        : "הקטגוריה ריקה ותוסר מרשימת התחומים.",
      beforeDelete: () => deleteCategory(name, removed),
      onDelete() {
        categories.delete(name);
        removeFromList(removed);
        document.querySelector("#composer:not([hidden]) input, #add:not([hidden])").focus();
      },
    });
  }

  function makeRow(item) {
    const row = document.createElement("div");
    row.className = "row";
    row.dataset.id = item.id;
    const toggle = button("", "toggle", "check");
    toggle.onclick = () => {
      item.finished = !item.finished;
      persist(item);
      render();
      const target = item.finished
        ? finished.querySelector("summary")
        : groups.querySelector(`[data-id="${item.id}"] .toggle`);
      target.focus({ preventScroll: true });
    };
    const name = editable(item, "name", update);
    const note = editable(item, "note", update);
    const move = button("", "move icon-button", "move");
    move.onclick = () => chooseCategory(item, categories, destination => {
      if (item.group_name === destination) return;
      categories.add(destination);
      item.group_name = destination;
      persist(item);
      render();
      document.querySelector(`.row[data-id="${item.id}"] .move`).focus();
    });
    const trash = button("", "delete", "trash");
    trash.onclick = () => confirmDelete(item, row);
    function labels() {
      const action = item.finished ? "החזרת משימה לרשימה" : "סימון כהושלמה";
      toggle.title = action;
      toggle.setAttribute("aria-label", action + " " + item.name);
      move.title = "העברה לקטגוריה אחרת";
      move.setAttribute("aria-label", "העברת משימה " + item.name);
      trash.title = "מחיקת משימה";
      trash.setAttribute("aria-label", "מחיקת משימה " + item.name);
      name.setAttribute("aria-label", "עריכת שם " + item.name);
      const noteLabel = item.note ? "עריכת הערה עבור " + item.name + ", " + item.note
        : "הוספת הערה עבור " + item.name;
      note.setAttribute("aria-label", noteLabel);
      note.title = noteLabel;
    }
    function update() {
      labels();
      persist(item, true);
    }
    labels();
    row.append(toggle, name, note, move, trash);
    return row;
  }

  function render() {
    const active = new Map();
    const done = [];
    for (const item of items) {
      if (item.finished) {
        done.push(item);
      } else {
        if (!active.has(item.group_name)) active.set(item.group_name, []);
        active.get(item.group_name).push(item);
      }
    }
    composer.keepDraft();
    groups.replaceChildren();
    for (const [name, entries] of active) {
      const section = document.createElement("section");
      const header = document.createElement("header");
      const title = document.createElement("h2");
      title.append(icon(groupIcons.get(name) || "folder"), name);
      const plus = button("הוספת משימה בתחום " + name, "icon-button", "plus");
      plus.onclick = () => composer.showForm(name, section, plus);
      const actions = document.createElement("div");
      actions.className = "group-actions";
      const trash = button("מחיקת הקטגוריה " + name, "delete", "trash");
      trash.onclick = () => confirmCategory(name);
      const pencil = button("שינוי שם הקטגוריה " + name, "rename icon-button", "art");
      pencil.onclick = () => rename(name);
      actions.append(pencil, trash, plus);
      header.append(title, actions);
      section.append(header, ...entries.map(makeRow));
      groups.append(section);
    }
    finished.hidden = !done.length;
    finished.querySelector(".count").textContent = done.length;
    finished.querySelector(".rows").replaceChildren(...done.map(makeRow));
    empty.hidden = !!items.length;
    if (!items.length && document.querySelector("#composer").hidden) composer.showForm();
  }

  render();
}

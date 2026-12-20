import { remove, save } from "./api.js";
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

export function setupTasks(items, journal) {
  const groups = document.querySelector("#groups");
  const finished = document.querySelector("#finished");
  const empty = document.querySelector("#empty");
  const dialog = document.querySelector("#delete-task");

  function persist(item, editing = false) {
    const { id, ...data } = item;
    save("/api/items/" + id, data);
    journal.refreshChoices(editing ? item : null);
  }

  const composer = setupComposer(items, (name, groupName) => {
    const item = { id: crypto.randomUUID(), name, group_name: groupName, note: "", finished: false };
    items.push(item);
    persist(item);
    render();
    groups.querySelector(`[data-id="${item.id}"] .name`).focus();
  });

  function confirmDelete(item, row) {
    dialog.querySelector("bdi").textContent = item.name;
    dialog.returnValue = "cancel";
    dialog.onclose = () => {
      if (dialog.returnValue !== "delete") return;
      const index = [...document.querySelectorAll(".row")].indexOf(row);
      remove("/api/items/" + item.id);
      items.splice(items.indexOf(item), 1);
      journal.itemDeleted(item);
      render();
      const rows = document.querySelectorAll(".row");
      const next = rows[index] ?? rows[index - 1];
      const target = next?.closest("details:not([open])")?.querySelector("summary")
        ?? next?.querySelector(".name") ?? document.querySelector("#composer input");
      target.focus({ preventScroll: true });
    };
    dialog.showModal();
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
    const trash = button("", "delete", "trash");
    trash.onclick = () => confirmDelete(item, row);
    function labels() {
      const action = item.finished ? "החזרת משימה לרשימה" : "סימון כהושלמה";
      toggle.title = action;
      toggle.setAttribute("aria-label", action + " " + item.name);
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
    row.append(toggle, name, note, trash);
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
      header.append(title, plus);
      section.append(header, ...entries.map(makeRow));
      groups.append(section);
    }
    finished.hidden = !done.length;
    finished.querySelector(".count").textContent = done.length;
    finished.querySelector(".rows").replaceChildren(...done.map(makeRow));
    empty.hidden = !!items.length;
    if (!items.length) composer.showForm();
  }

  render();
}

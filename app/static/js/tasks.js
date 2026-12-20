import { categoryLabel, t, categoryWarning } from "./i18n.js";
import { deleteCategory, remove, save } from "./api.js";
import { confirmDeletion } from "./deletion.js";
import { editCategory, chooseCategory } from "./category-editor.js";
import { setupOrdering } from "./ordering.js";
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
      hint.textContent = t("addNote");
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
    input.setAttribute("aria-label", isName ? t("taskName") : t("note"));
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

export function setupTasks(items, categories, journal) {
  const groups = document.querySelector("#groups");
  const finished = document.querySelector("#finished");
  const empty = document.querySelector("#empty");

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
    editCategory(name, categories, newName => {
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
      title: t("deleteTaskQuestion"),
      name: item.name,
      description: t("deleteTaskDetail"),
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
    confirmDeletion({
      title: t("deleteCategoryQuestion"),
      name: categoryLabel(name, categories),
      description: categoryWarning(removed.length, completed),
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
      if (!item.finished) {
        name.title = t("dragTask") + item.name;
        name.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown");
      }
      const action = item.finished ? t("restore") : t("complete");
      toggle.title = action;
      toggle.setAttribute("aria-label", action + " " + item.name);
      move.title = t("move");
      move.setAttribute("aria-label", t("moveTask") + item.name);
      trash.title = t("deleteTask");
      trash.setAttribute("aria-label", t("deleteTaskLabel") + item.name);
      name.setAttribute("aria-label", t("editName") + item.name);
      const noteLabel = item.note ? t("editNoteFor") + item.name + ", " + item.note
        : t("addNoteFor") + item.name;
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
    for (const name of categories) {
      const entries = active.get(name);
      if (!entries) continue;
      const section = document.createElement("section");
      section.dataset.category = name;
      const header = document.createElement("header");
      const title = document.createElement("h2");
      const label = categoryLabel(name, categories);
      title.append(icon(groupIcons.get(name) || "folder"), label);
      const plus = button(t("addIn") + label, "icon-button", "plus");
      plus.onclick = () => composer.showForm(name, section, plus);
      const actions = document.createElement("div");
      actions.className = "group-actions";
      const trash = button(t("deleteCategory") + label, "delete", "trash");
      trash.onclick = () => confirmCategory(name);
      const pencil = button(t("renameCategory") + label, "rename icon-button", "art");
      pencil.onclick = () => rename(name);
      actions.append(pencil, trash, plus);
      title.tabIndex = 0;
      title.title = t("dragCategory") + label;
      title.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown");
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

  setupOrdering(groups, items, categories, () => {
    render();
    journal.refreshChoices();
  });
  render();
  return render;
}

import { save } from "./api.js";
import { icon } from "./icons.js";

const groupIcons = new Map([
  ["אישי", "home"], ["עבודה", "work"], ["לימודים ותרגול", "book"],
  ["יצירה וספרות", "art"], ["ספורט וכושר", "sport"], ["נגינה", "music"],
]);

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
  control.textContent = item[field] || "הוספת הערה";
  control.classList.toggle("blank", !item[field]);
  control.setAttribute("aria-label", (isName ? "עריכת שם " : "עריכת הערה עבור ") + item.name);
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
        input.blur();
        control.focus();
      }
    };
    input.onblur = () => {
      const value = input.value.trim();
      input.replaceWith(control);
      if ((isName && !value) || item[field] === value) return;
      item[field] = value;
      control.textContent = value || "הוספת הערה";
      control.classList.toggle("blank", !value);
      onSave();
    };
  };
  return control;
}

export function setupTasks(items, onChange = () => {}) {
  const groups = document.querySelector("#groups");
  const finished = document.querySelector("#finished");
  const empty = document.querySelector("#empty");
  const add = document.querySelector("#add");
  const home = document.querySelector("#composer-home");
  const form = document.querySelector("#composer");
  const { task, group, custom } = form.elements;
  const cancel = form.querySelector(".cancel");
  let opener = add;

  function persist(item) {
    const { id, ...data } = item;
    save("/api/items/" + id, data);
    onChange();
  }

  function showForm(name = "אישי", target = home, trigger = add) {
    opener = trigger;
    const names = new Set([...groupIcons.keys(), ...items.map(item => item.group_name)]);
    group.replaceChildren(...Array.from(names, value => new Option(value, value)));
    group.add(new Option("תחום חדש…", ""));
    group.value = name;
    group.hidden = target !== home;
    custom.required = false;
    custom.hidden = true;
    cancel.hidden = !items.length;
    add.hidden = target === home;
    target.append(form);
    form.hidden = false;
    task.focus();
  }

  function hideForm() {
    form.hidden = true;
    home.append(form);
    add.hidden = false;
    form.reset();
  }

  group.onchange = () => {
    custom.hidden = Boolean(group.value);
    custom.required = !custom.hidden;
    if (!custom.hidden) custom.focus();
  };
  add.onclick = () => showForm();
  cancel.onclick = () => {
    hideForm();
    opener.focus();
  };
  form.onkeydown = (event) => {
    if (event.key === "Escape" && !cancel.hidden) cancel.click();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const name = task.value.trim();
    const groupName = group.value || custom.value.trim();
    if (!name) return task.focus();
    if (!groupName) return custom.focus();
    const item = { id: crypto.randomUUID(), name, group_name: groupName, note: "", finished: false };
    items.push(item);
    persist(item);
    hideForm();
    render();
    groups.querySelector(`[data-id="${item.id}"] .name`).focus();
  };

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
    function labels() {
      const action = item.finished ? "החזרת משימה לרשימה" : "סימון כהושלמה";
      toggle.title = action;
      toggle.setAttribute("aria-label", action + " " + item.name);
      name.setAttribute("aria-label", "עריכת שם " + item.name);
      note.setAttribute("aria-label", "עריכת הערה עבור " + item.name);
    }
    function update() {
      labels();
      persist(item);
    }
    labels();
    row.append(toggle, name, note);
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
    // Keep any unsent form input if a row is completed while composing.
    if (!form.hidden) {
      home.append(form);
      group.hidden = false;
      add.hidden = true;
      opener = add;
    }
    groups.replaceChildren();
    for (const [name, entries] of active) {
      const section = document.createElement("section");
      const header = document.createElement("header");
      const title = document.createElement("h2");
      title.append(icon(groupIcons.get(name) || "folder"), name);
      const plus = button("הוספת משימה בתחום " + name, "icon-button", "plus");
      plus.onclick = () => showForm(name, section, plus);
      header.append(title, plus);
      section.append(header, ...entries.map(makeRow));
      groups.append(section);
    }
    finished.hidden = !done.length;
    finished.querySelector(".count").textContent = done.length;
    finished.querySelector(".rows").replaceChildren(...done.map(makeRow));
    empty.hidden = !!items.length;
    if (!items.length) showForm();
  }

  render();
}

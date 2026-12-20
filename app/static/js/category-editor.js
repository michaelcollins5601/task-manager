import { renameCategory } from "./api.js";

const dialog = document.querySelector("#category-editor");
const form = dialog.querySelector("form");
const error = dialog.querySelector('[role="alert"]');

function edit(title, field, submit, afterSave, custom = null) {
  dialog.querySelector("h2").textContent = title;
  field.setAttribute("aria-label", title);
  dialog.querySelector(".editor-field").replaceChildren(field);
  if (custom) field.after(custom);
  error.hidden = true;
  form.onsubmit = async event => {
    event.preventDefault();
    const source = custom && !field.value ? custom : field;
    const value = source.value.trim();
    if (!value) return source.focus();
    dialog.oncancel = event => event.preventDefault();
    for (const control of form.elements) control.disabled = true;
    try {
      if (submit) await submit(value);
    } catch (reason) {
      error.textContent = reason.constructor === Error ? reason.message : "אין חיבור לשרת המקומי.";
      error.hidden = false;
      return;
    } finally {
      dialog.oncancel = null;
      for (const control of form.elements) control.disabled = false;
      field.focus();
    }
    dialog.close();
    afterSave(value);
  };
  dialog.showModal();
  field.focus();
}

form.querySelector(".cancel").onclick = () => dialog.close();

export function editCategory(name, onRename) {
  const input = document.createElement("input");
  input.required = true;
  input.maxLength = 50;
  input.value = name;
  input.dir = "auto";
  edit("שינוי שם קטגוריה", input, value => renameCategory(name, value), onRename);
  input.select();
}

export function chooseCategory(item, categories, onMove) {
  const select = document.createElement("select");
  for (const name of categories) select.add(new Option(name, name));
  select.add(new Option("קטגוריה חדשה…", ""));
  select.value = item.group_name;
  const custom = document.createElement("input");
  custom.hidden = true;
  custom.dir = "auto";
  custom.maxLength = 50;
  custom.placeholder = "שם הקטגוריה";
  custom.setAttribute("aria-label", custom.placeholder);
  select.onchange = () => {
    custom.hidden = Boolean(select.value);
    custom.required = !custom.hidden;
    if (!custom.hidden) custom.focus();
  };
  edit("העברת ״" + item.name + "״ לקטגוריה", select, null, onMove, custom);
}

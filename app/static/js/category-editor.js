import { categoryLabel, t } from "./i18n.js";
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
      error.textContent = reason.constructor === Error ? reason.message : t("noConnection");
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

export function editCategory(name, categories, onRename) {
  const input = document.createElement("input");
  input.required = true;
  input.maxLength = 50;
  const label = categoryLabel(name, categories);
  input.value = label;
  input.dir = "auto";
  edit(t("rename"), input, value => {
    if (value === label) return;
    if ([...categories].some(other => other !== name && categoryLabel(other, categories) === value)) {
      throw new Error(t("duplicate"));
    }
    return renameCategory(name, value);
  }, value => {
    if (value !== label) onRename(value);
  });
  input.select();
}

export function chooseCategory(item, categories, onMove) {
  const select = document.createElement("select");
  for (const name of categories) select.add(new Option(categoryLabel(name, categories), name));
  select.add(new Option(t("newCategory"), ""));
  select.value = item.group_name;
  const custom = document.createElement("input");
  custom.hidden = true;
  custom.dir = "auto";
  custom.maxLength = 50;
  custom.placeholder = t("categoryName");
  custom.setAttribute("aria-label", custom.placeholder);
  select.onchange = () => {
    custom.hidden = Boolean(select.value);
    custom.required = !custom.hidden;
    if (!custom.hidden) custom.focus();
  };
  edit(t("moveTo").replace("{task}", () => item.name), select, null, onMove, custom);
}

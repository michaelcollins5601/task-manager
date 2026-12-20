import { categoryLabel, t } from "./i18n.js";
export const groupIcons = new Map([
  ["אישי", "home"], ["עבודה", "work"], ["לימודים ותרגול", "book"],
  ["יצירה וספרות", "art"], ["ספורט וכושר", "sport"], ["נגינה", "music"],
]);

export function setupComposer(items, categories, onCreate, onDeleteCategory, onRename) {
  const add = document.querySelector("#add");
  const home = document.querySelector("#composer-home");
  const form = document.querySelector("#composer");
  const { task, group, custom } = form.elements;
  const cancel = form.querySelector(".cancel");
  const trash = form.querySelector("#remove-category");
  const rename = form.querySelector("#rename-category");
  let opener = add;

  function showSelection() {
    custom.hidden = Boolean(group.value);
    custom.required = !custom.hidden;
    // Empty and completed groups have no visible list header.
    trash.hidden = group.hidden || !group.value ||
      items.some(item => !item.finished && item.group_name === group.value);
    rename.hidden = trash.hidden;
    rename.title = t("renameCategory") + categoryLabel(group.value, categories);
    rename.setAttribute("aria-label", rename.title);
    trash.title = t("deleteCategory") + categoryLabel(group.value, categories);
    trash.setAttribute("aria-label", trash.title);
  }

  function fillOptions(name) {
    group.replaceChildren(...Array.from(categories, value => new Option(categoryLabel(value, categories), value)));
    group.add(new Option(t("newCategory"), ""));
    group.value = name === "" || categories.has(name) ? name : group.options[0].value;
    showSelection();
  }

  function showForm(name = "אישי", target = home, trigger = add) {
    opener = trigger;
    group.hidden = target !== home;
    fillOptions(name);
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

  rename.onclick = () => onRename(group.value);
  trash.onclick = () => onDeleteCategory(group.value);
  group.onchange = () => {
    showSelection();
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
    hideForm();
    categories.add(groupName);
    onCreate(name, groupName);
  };

  function keepDraft() {
    if (form.hidden) return;
    if (form.parentNode !== home) home.append(form);
    group.hidden = false;
    fillOptions(group.value);
    cancel.hidden = !items.length;
    add.hidden = true;
    opener = add;
  }

  function renamed(oldName, newName) {
    if (!form.hidden && group.value === oldName) fillOptions(newName);
  }

  return { showForm, keepDraft, renamed };
}

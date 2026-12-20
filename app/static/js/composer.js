export const groupIcons = new Map([
  ["אישי", "home"], ["עבודה", "work"], ["לימודים ותרגול", "book"],
  ["יצירה וספרות", "art"], ["ספורט וכושר", "sport"], ["נגינה", "music"],
]);

export function setupComposer(items, onCreate) {
  const add = document.querySelector("#add");
  const home = document.querySelector("#composer-home");
  const form = document.querySelector("#composer");
  const { task, group, custom } = form.elements;
  const cancel = form.querySelector(".cancel");
  let opener = add;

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
    hideForm();
    onCreate(name, groupName);
  };

  // Keep unsent input when completion removes the group around the form.
  function keepDraft() {
    if (form.hidden || form.parentNode === home) return;
    home.append(form);
    group.hidden = false;
    add.hidden = true;
    opener = add;
  }

  return { showForm, keepDraft };
}

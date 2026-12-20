import { t } from "./i18n.js";
const dialog = document.querySelector("#confirm-delete");
const form = dialog.querySelector("form");
const error = dialog.querySelector("#delete-error");

export function confirmDeletion({ title, name, description, beforeDelete, onDelete }) {
  dialog.querySelector("#delete-title span").textContent = title;
  dialog.querySelector("bdi").textContent = name;
  dialog.querySelector("#delete-description").textContent = description;
  error.hidden = true;

  form.onsubmit = async event => {
    if (event.submitter?.value !== "delete") return;
    event.preventDefault();
    dialog.oncancel = event => event.preventDefault();
    for (const button of form.elements) button.disabled = true;
    try {
      if (beforeDelete) await beforeDelete();
    } catch (reason) {
      error.textContent = reason.constructor === Error
        ? reason.message : t("noResponse");
      error.hidden = false;
      return;
    } finally {
      dialog.oncancel = null;
      for (const button of form.elements) button.disabled = false;
    }
    dialog.close();
    onDelete();
  };
  dialog.showModal();
}

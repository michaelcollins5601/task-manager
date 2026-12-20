import { messages } from "./messages.js";

const preference = "task-manager.language";
let english = false;
try {
  english = localStorage.getItem(preference) === "en";
} catch {
  // Private browser settings can restrict storage. Switching still works.
}

export const t = key => messages[key][english ? 1 : 0];
export const locale = () => english ? "en-US" : "he-IL";

export function translatePage() {
  document.documentElement.lang = english ? "en" : "he";
  document.documentElement.dir = english ? "ltr" : "rtl";
  for (const node of document.querySelectorAll("[data-text]")) {
    node.textContent = t(node.dataset.text);
  }
  for (const attribute of ["aria-label", "placeholder", "title"]) {
    const key = "data-" + attribute;
    for (const node of document.querySelectorAll("[" + key + "]")) {
      node.setAttribute(attribute, t(node.getAttribute(key)));
    }
  }
  const button = document.querySelector("#language");
  button.lang = english ? "he" : "en";
  button.querySelector("span").textContent = english ? "עברית" : "English";
  button.title = english ? "מעבר לעברית" : "Switch to English";
}

export function setupLanguage(refresh) {
  document.querySelector("#language").onclick = () => {
    english = !english;
    translatePage();
    try {
      localStorage.setItem(preference, document.documentElement.lang);
    } catch {
      // Keep this session's choice even without persistent storage.
    }
    refresh();
  };
}

export function categoryWarning(total, completed) {
  if (!total) return t("emptyCategory");
  if (english) {
    const count = total === 1 ? "1 task" : total + " tasks";
    return "This permanently deletes the category and " + count +
      " (" + completed + " completed). Existing journal entries will stay.";
  }
  const count = total === 1 ? "משימה אחת" : total + " משימות";
  const details = completed === 1 ? "משימה אחת כבר הושלמה. "
    : completed > 1 ? completed + " מהן כבר הושלמו. " : "";
  return "בקטגוריה יש " + count + ". " + details +
    "הקטגוריה וכל המשימות שבה יימחקו לצמיתות. הסימונים ביומן יישמרו.";
}

const defaults = new Map([
  ["אישי", "Personal"], ["עבודה", "Work"], ["לימודים ותרגול", "Study & practice"],
  ["יצירה וספרות", "Arts & literature"], ["ספורט וכושר", "Sports & fitness"], ["נגינה", "Music"],
]);

// A built-in label can have a translation. Never hide a distinct custom
// category behind the same label, or change the name stored in SQLite.
export function categoryLabel(name, categories) {
  const translation = defaults.get(name);
  return english && translation && !categories.has(translation) ? translation : name;
}

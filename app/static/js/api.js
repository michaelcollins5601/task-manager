const error = document.querySelector("#error");
const retry = error.querySelector("button");
const pending = [];
let busy = false;

export async function read(path) {
  // A day can be reopened before its last edit reaches SQLite.
  const draft = pending.findLast(edit => edit.path === path && edit.method === "PUT");
  if (draft) return JSON.parse(draft.body);
  const response = await fetch(path, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Load failed");
  return response.json();
}

export function showError(message, tryAgain) {
  error.querySelector("span").textContent = message;
  error.hidden = false;
  retry.onclick = () => {
    error.hidden = true;
    tryAgain();
  };
}

// Snapshot each edit before another click can change it. Writes are idempotent,
// so even a lost response can be retried without creating a second row.
export function save(path, data) {
  enqueue({ path, method: "PUT", body: JSON.stringify(data) });
}

export function remove(path) {
  enqueue({ path, method: "DELETE" });
}

function enqueue(edit) {
  pending.push(edit);
  if (!busy && error.hidden) flush();
}

async function flush() {
  busy = true;
  try {
    while (pending.length) {
      const { path, method, body } = pending[0];
      const response = await fetch(path, {
        method,
        headers: body ? { "Content-Type": "application/json" } : {},
        body,
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("Save failed");
      pending.shift();
    }
  } catch {
    showError("השינויים עדיין לא נשמרו. כדאי לבדוק שהשרת המקומי פועל.", flush);
  } finally {
    busy = false;
  }
}

window.addEventListener("beforeunload", (event) => {
  if (pending.length) event.preventDefault();
});

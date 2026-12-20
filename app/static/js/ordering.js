import { save } from "./api.js";

// Move relative to a visible neighbour. Hidden categories and completed
// tasks stay in the same collection so restoring one keeps its place.
function insert(list, source, target, after) {
  list.splice(list.indexOf(source), 1);
  list.splice(list.indexOf(target) + Number(after), 0, source);
}

export function setupOrdering(groups, items, categories, refresh) {
  let drag;
  let frame;

  function commit(source, target, after) {
    if (!target || source === target || !groups.contains(source)) return;
    let move;
    let focus;
    if (source.matches("section")) {
      const order = [...categories];
      insert(order, source.dataset.category, target.dataset.category, after);
      categories.clear();
      for (const name of order) categories.add(name);
      focus = () => [...groups.children].find(s => s.dataset.category === source.dataset.category);
    } else {
      const task = items.find(item => item.id === source.dataset.id);
      const neighbour = items.find(item => item.id === target.dataset.id);
      insert(items, task, neighbour, after);
      if (task.group_name !== neighbour.group_name) {
        task.group_name = neighbour.group_name;
        move = { id: task.id, group_name: task.group_name };
      }
      focus = () => groups.querySelector(`[data-id="${task.id}"]`);
    }
    save("/api/order", { categories: [...categories], item_ids: items.map(item => item.id), move });
    refresh();
    focus().querySelector("h2, button.name").focus();
  }

  function sourceFor(event) {
    return event.target.closest("h2, button.name")?.closest(".row, section");
  }

  groups.addEventListener("keydown", event => {
    const source = sourceFor(event);
    if (!source || drag || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const down = event.key === "ArrowDown";
    const next = down ? source.nextElementSibling : source.previousElementSibling;
    if (next?.matches(".row, section")) commit(source, next, down);
  });

  function mark() {
    const { source, x, y } = drag;
    drag.target?.classList.remove("drop-before", "drop-after");
    drag.target = null;
    const area = groups.getBoundingClientRect();
    if (x < area.left - 8 || x > area.right + 8 || y < area.top - 12 || y > area.bottom + 12) return;
    const category = source.matches("section");
    const nodes = category ? groups.children : groups.querySelectorAll(".row");
    const target = [...nodes].find(node => node.getBoundingClientRect().bottom >= y)
      ?? nodes[nodes.length - 1];
    if (!target || target === source) return;
    const box = target.getBoundingClientRect();
    drag.after = category
      ? Boolean(source.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING)
      : y > box.top + box.height / 2;
    drag.target = target;
    target.classList.add(drag.after ? "drop-after" : "drop-before");
  }

  function scrollAtEdge() {
    const delta = drag.y < 48 ? -10 : drag.y > innerHeight - 48 ? 10 : 0;
    if (!delta) return;
    const previous = scrollY;
    window.scrollBy(0, delta);
    mark();
    if (scrollY !== previous) frame = requestAnimationFrame(scrollAtEdge);
  }

  function cancel() {
    if (!drag) return;
    cancelAnimationFrame(frame);
    drag.target?.classList.remove("drop-before", "drop-after");
    drag.source.classList.remove("dragging");
    groups.classList.remove("ordering");
    if (groups.hasPointerCapture(drag.id)) groups.releasePointerCapture(drag.id);
    drag = null;
  }

  groups.addEventListener("pointerdown", event => {
    const source = sourceFor(event);
    if (!source || drag || event.button !== 0 || !event.isPrimary) return;
    drag = { id: event.pointerId, source, x: event.clientX, y: event.clientY };
  });
  window.addEventListener("pointermove", event => {
    if (event.pointerId !== drag?.id) return;
    if (!drag.started) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      // Capture only after movement so a normal click still edits the task.
      groups.setPointerCapture(event.pointerId);
      drag.started = true;
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.source.classList.add("dragging");
    groups.classList.add("ordering");
    mark();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(scrollAtEdge);
  });
  window.addEventListener("pointerup", event => {
    if (event.pointerId !== drag?.id) return;
    const { source, target, after } = drag;
    cancel();
    commit(source, target, after);
  });
  groups.addEventListener("lostpointercapture", event => {
    if (event.target === groups && event.pointerId === drag?.id) cancel();
  });
  window.addEventListener("pointercancel", event => {
    if (event.pointerId === drag?.id) cancel();
  });
  window.addEventListener("blur", cancel);
  window.addEventListener("keydown", event => {
    if (event.key === "Escape") cancel();
  });
}

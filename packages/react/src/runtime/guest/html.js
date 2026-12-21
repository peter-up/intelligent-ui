const Event = window.Event;
const scripts = Array.from(
  document.querySelectorAll("script"),
  (n) => n.textContent,
);
document.querySelectorAll("script").forEach((n) => n.remove());
function snapshot() {
  document.body
    .querySelectorAll("*")
    .forEach((n, i) => n.setAttribute("data-iui", String(i)));
  return document.body.innerHTML;
}
function dispatch(event) {
  const n = document.body.querySelectorAll("*")[event.id];
  if (!n) return;
  if (event.value !== undefined) n.value = event.value;
  if (event.checked !== undefined) n.checked = event.checked;
  const e = new Event(event.type, { bubbles: true, cancelable: true });
  n.dispatchEvent(e);
  const inline = n.getAttribute("on" + event.type);
  if (inline) Function("event", inline).call(n, e);
}

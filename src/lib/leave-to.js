/**
 * Opens a page with a full load. Used whenever someone signs in or out, so nothing the previous
 * person saw stays in the router's memory. Never resolves, which keeps the button busy meanwhile.
 */
export function leaveTo(path) {
  window.location.assign(path);
  return new Promise(() => {});
}

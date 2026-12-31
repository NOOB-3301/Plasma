// Stands in for fake-dom.js when the same React app runs in a browser's own document (see ../page.mjs).
export const drain = () => {};
export const now = () => performance.now();
export const html = (node) => node.outerHTML ?? "";
export const counts = () => ({ created: 0 });

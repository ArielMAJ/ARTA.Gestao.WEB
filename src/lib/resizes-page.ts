/**
 * An iPhone moves the whole page up with the keyboard. An Android makes the page smaller,
 * as `public/index.html` asks, and nothing has to be moved back.
 */
export const resizesPage = /Android/.test(
  globalThis.navigator?.userAgent ?? ""
);

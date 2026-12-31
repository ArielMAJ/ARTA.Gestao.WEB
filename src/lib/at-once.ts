/** Only a browser has the pages that a finger drags. See `at-once.web.ts`. */
export const atOnce = (change: () => void): void => change();

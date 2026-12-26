/** How many are drawn or left out together. Few, as drawing many at once stops the page
 * while someone scrolls. The pages of the API are multiples of it */
export const PART = 10;

export function partsOf<T>(items: T[], size = PART): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );
}

/** The parts that are on the screen when a page opens at `y`, or close to it. */
export function drawnAt(y: number, heights: number[], screen: number) {
  let end = 0;
  return heights.map((height) => {
    const start = end;
    end += height;
    return end > y - screen * 2 && start < y + screen * 3;
  });
}

/** One that changed its date between two pages is in both. */
export function onlyOnce<T extends { id: string | number }>(pages: T[][]): T[] {
  return [...new Map(pages.flat().map((one) => [one.id, one])).values()];
}

/** Where what comes next is by how many were seen. */
export const nextOf =
  (size: number) =>
  <T extends { id: string | number }>(last: T[], all: T[][]) =>
    last.length < size || (all.length > 1 && last[0].id === all[0][0].id)
      ? undefined
      : all.flat().length;

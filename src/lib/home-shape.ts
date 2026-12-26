import type { Overview } from "./types";

/** The most that one list shows */
export const MOST_SLICES = 6;

/** How much of each thing the home page has, and never what it says */
export interface HomeShape {
  /** Boxes of money that waits for someone */
  waiting: number;
  partners: number;
  categories: number;
  /** The line about the month before */
  before: boolean;
  /** Nothing yet, so it shows how to begin */
  empty: boolean;
}

/** For who opens it for the first time in this device */
export const USUAL_SHAPE: HomeShape = {
  waiting: 3,
  partners: 4,
  categories: 4,
  before: true,
  empty: false,
};

const hasMoney = ({ income, expenses }: Overview["history"][number]) =>
  Number(income) > 0 || Number(expenses) > 0;

export const isEmpty = ({ history, services, ...data }: Overview) =>
  !services &&
  // These are of any month
  !(data.to_bill.count || data.to_receive.count || data.to_pay.count) &&
  !history.some(hasMoney);

export const monthBefore = ({ history }: Overview) => {
  const before = history[history.length - 2];
  return before && hasMoney(before) ? before : undefined;
};

export function shapeOf(data: Overview): HomeShape {
  const { to_bill, to_receive, to_pay, by_partner, by_category } = data;
  return {
    waiting: [to_bill, to_receive, to_pay].filter(({ count }) => count > 0)
      .length,
    partners: Math.min(by_partner.length, MOST_SLICES),
    categories: Math.min(by_category.length, MOST_SLICES),
    before: !!monthBefore(data),
    empty: isEmpty(data),
  };
}

/** What was kept can be of another version, or changed by hand. */
export function readShape(text: string | null): HomeShape {
  try {
    const kept = JSON.parse(text ?? "null");
    const upTo = (value: unknown, most: number, usual: number) =>
      Number.isInteger(value) && (value as number) >= 0
        ? Math.min(value as number, most)
        : usual;
    if (!kept || typeof kept !== "object") return USUAL_SHAPE;
    return {
      waiting: upTo(kept.waiting, 3, USUAL_SHAPE.waiting),
      partners: upTo(kept.partners, MOST_SLICES, USUAL_SHAPE.partners),
      categories: upTo(kept.categories, MOST_SLICES, USUAL_SHAPE.categories),
      before: kept.before !== false,
      empty: kept.empty === true,
    };
  } catch {
    return USUAL_SHAPE;
  }
}

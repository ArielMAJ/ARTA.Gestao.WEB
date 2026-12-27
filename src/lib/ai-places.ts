/** Where a conversation can begin, and what is said about each place. */
import type { IconName } from "@/components/ui";

/** What the person is looking at. Each one has its own question and suggestions */
export type PlaceKind =
  | "service"
  | "expense"
  | "partner"
  | "form"
  | "newService"
  | "newExpense"
  | "newPartner"
  | "newForm"
  | "services"
  | "expenses"
  | "partners"
  | "categories"
  | "vocabulary"
  | "company"
  | "team"
  | "history";

interface About {
  icon: IconName;
  /** What is over its name */
  type: "service" | "expense" | "partner" | "form" | "new" | "page" | "setting";
  /** What can change: only this one, what is in the list, everyone's, or the form */
  reach: "one" | "list" | "all" | "fill";
}

export const PLACES: Record<PlaceKind, About> = {
  service: { icon: "clipboard", type: "service", reach: "one" },
  expense: { icon: "shopping-bag", type: "expense", reach: "one" },
  partner: { icon: "briefcase", type: "partner", reach: "one" },
  form: { icon: "list", type: "form", reach: "all" },
  newService: { icon: "clipboard", type: "new", reach: "fill" },
  newExpense: { icon: "shopping-bag", type: "new", reach: "fill" },
  newPartner: { icon: "briefcase", type: "new", reach: "fill" },
  newForm: { icon: "list", type: "new", reach: "fill" },
  services: { icon: "clipboard", type: "page", reach: "list" },
  expenses: { icon: "shopping-bag", type: "page", reach: "list" },
  partners: { icon: "briefcase", type: "page", reach: "list" },
  categories: { icon: "tag", type: "setting", reach: "all" },
  vocabulary: { icon: "book-open", type: "setting", reach: "all" },
  company: { icon: "info", type: "setting", reach: "all" },
  team: { icon: "users", type: "page", reach: "list" },
  history: { icon: "clock", type: "page", reach: "list" },
};

const ONE: Record<string, PlaceKind> = {
  "services/": "service",
  "expenses/": "expense",
  "partners/": "partner",
  "forms/": "form",
  "new/service": "newService",
  "new/expense": "newExpense",
  "new/partner": "newPartner",
  "new/form": "newForm",
};

/** Of how the server calls it. Null for a conversation that began in none */
export function kindOf(about: string): PlaceKind | null {
  if (about in ONE) return ONE[about];
  if (["page", "setting"].includes(PLACES[about as PlaceKind]?.type)) {
    return about as PlaceKind;
  }
  return ONE[about.slice(0, about.indexOf("/") + 1)] ?? null;
}

/** Where to go to see it again */
export function pathOf(about: string): string | null {
  const [module, id] = about.split("/");
  if (module === "new") {
    return {
      service: "/services/new",
      expense: "/expenses",
      partner: "/partners/new",
      form: "/settings/forms/new",
    }[id]!;
  }
  if (!kindOf(about)) return null;
  const isSetting = ["forms", "categories", "vocabulary", "company"].includes(
    module
  );
  return `${isSetting ? "/settings" : ""}/${about}`;
}

/** A suggestion that ends like this is only its beginning, for the person to complete */
const OPEN = "…";
export const isOpenEnded = (chip: string) => chip.endsWith(OPEN);
export const beginningOf = (chip: string) => `${chip.slice(0, -1).trimEnd()} `;

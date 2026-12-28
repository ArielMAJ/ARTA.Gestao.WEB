import { useTranslation } from "react-i18next";
import type { PlaceKind } from "@/lib/ai-places";
import { type Filled, type Place, usePlace } from "@/lib/place";
import type { Draft } from "@/lib/types";
import { useAdd } from "./Add";
import { AiButton } from "./AiButton";
import { useHasAssistant } from "./Places";

/** Says what is open, for the star to begin a conversation about it. There is only a
 * button where the star can't be reached. */
function WithAi(here: Place) {
  const { t } = useTranslation();
  const hasAssistant = useHasAssistant();
  const { openPanel } = useAdd();
  usePlace(hasAssistant ? here : null);
  if (!hasAssistant || !here.isOver) return null;
  return (
    <AiButton
      label={t("assistant.open")}
      short={t("assistant.short")}
      onPress={() => openPanel(here)}
    />
  );
}

/** To change what is open. What it was and what it will be shows in the conversation, and
 * nothing changes before a yes. */
export const AdjustWithAi = (
  here: Pick<
    Place,
    "name" | "details" | "isOver" | "hasUnsaved" | "onSaved" | "onReview"
  > & {
    about: `${"services" | "expenses" | "partners" | "forms"}/${string}`;
  }
) => <WithAi {...here} />;

/** To ask for anything about a page: to find, to register, to change or to delete. */
export function AskAi(
  here: Pick<Place, "hasUnsaved" | "onSaved"> & {
    about: Extract<
      PlaceKind,
      | "services"
      | "expenses"
      | "partners"
      | "categories"
      | "vocabulary"
      | "company"
      | "team"
      | "history"
    >;
  }
) {
  const { t } = useTranslation();
  const { about } = here;
  const name =
    about === "services" || about === "expenses"
      ? t(`nav.${about}`)
      : t(`settings.areas.${about === "company" ? "details" : about}`);
  return <WithAi {...here} name={name} />;
}

const TITLES = {
  service: "services.add",
  expense: "expense.add",
  partner: "partners.add",
  form: "forms.add",
} as const;

/** To fill in what is being created, from a text, an audio or a photo. The page is where
 * it is reviewed, and nothing is saved by this. */
export function FillWithAi({
  kind,
  onFill,
  ...here
}: Pick<Place, "isOver" | "onSaved"> & {
  kind: keyof typeof TITLES;
  /** What is already written in the page */
  current: () => Draft["fields"];
  onFill: (filled: Filled) => void;
}) {
  const { t } = useTranslation();
  return (
    <WithAi
      {...here}
      about={`new/${kind}`}
      name={t(TITLES[kind])}
      onFill={(found) => {
        if (found.length !== 1 || !canFill(kind, found[0].draft)) return false;
        onFill(found[0]);
        return true;
      }}
    />
  );
}

/** Something that has to be decided first shows in its own card, which says it */
const canFill = (kind: Draft["kind"], draft: Draft) =>
  draft.kind === kind &&
  !draft.fields.id &&
  !draft.partner_name &&
  !draft.problems.includes("TOTAL_DIFFERENT");

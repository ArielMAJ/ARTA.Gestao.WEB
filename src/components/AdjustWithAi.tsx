import { usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFeature } from "@/lib/me";
import { type PlaceKind, kindOf } from "@/lib/ai-places";
import type { Media } from "@/lib/media";
import { type Filled, type Place, usePlace } from "@/lib/place";
import { type Target, useReadings } from "@/lib/readings";
import { toast } from "@/lib/toasts";
import { useAdd } from "./Add";
import { useIsInConversation } from "./Conversation";
import { Drafts } from "./Drafts";
import { MediaButtons } from "./MediaButtons";
import { Leaving, useStays } from "./motion";
import { useHasAssistant } from "./Places";
import { ReadingCard } from "./ReadingCards";
import type { Draft } from "@/lib/types";
import { AiButton } from "./AiButton";
import { Field, Notice, Sheet, Text } from "./ui";

/** What the button is for: to change what is open, to fill in something new, or to ask for
 * anything about the page */
type Mode = "adjust" | "fill" | "ask";
interface Asked {
  mode: Mode;
  place: PlaceKind;
  /** Something was being changed by hand, and it starts from what is saved */
  hasUnsaved?: boolean;
}

/** Only for who has the AI. With the assistant, the star opens a conversation about this,
 * and there is only a button where the star can't be reached. `isShort` is for where
 * there is little room */
function WithAi({
  mode,
  place,
  hasUnsaved,
  isShort,
  target,
  known,
  isOver,
  ...more
}: Asked & {
  isShort?: boolean;
  isOver?: boolean;
  known: Pick<Place, "about" | "name" | "details" | "current">;
  target: () => Target;
} & Omit<SheetProps, "asked" | "target" | "onClose">) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const hasAssistant = useHasAssistant();
  const { openPanel } = useAdd();
  const here: Place = { ...known, ...more, hasUnsaved, isOver };
  usePlace(hasAssistant ? here : null);
  const canRead = useFeature("ai-capture");
  if (hasAssistant) {
    if (!isOver) return null;
    return (
      <AiButton
        label={t("assistant.open")}
        short={t("adjust.short")}
        onPress={() => openPanel(here)}
      />
    );
  }
  if (!canRead) return null;
  return (
    <>
      <AiButton
        label={t(`adjust.${mode}.title`)}
        short={isShort ? t("adjust.short") : undefined}
        onPress={() => setIsOpen(true)}
      />
      <Leaving>
        {isOpen && (
          <AdjustSheet
            {...more}
            asked={{ mode, place, hasUnsaved }}
            target={target}
            onClose={() => setIsOpen(false)}
          />
        )}
      </Leaving>
    </>
  );
}

/**
 * Says in words what to change in what is open. What it was and what it will be shows
 * here, and nothing changes before a yes. Closing this doesn't stop it: what was prepared
 * waits with the others.
 */
export function AdjustWithAi({
  about,
  name,
  details,
  ...more
}: {
  about: `${"services" | "expenses" | "partners" | "forms"}/${string}`;
  name: string;
  details?: string;
  isShort?: boolean;
  /** In a sheet, over the star */
  isOver?: boolean;
  hasUnsaved?: boolean;
  /** With what it was, as the item can also have been deleted */
  onSaved?: (kind: Draft["kind"]) => void;
  /** Corrects by hand what was prepared, in the page that is already open */
  onReview?: (draft: Draft) => void;
}) {
  return (
    <WithAi
      {...more}
      mode="adjust"
      place={kindOf(about)!}
      known={{ about, name, details }}
      target={() => ({ about })}
    />
  );
}

/** Asks for anything about a page: to find, to register, to change or to delete. */
export function AskAi({
  about,
  ...more
}: {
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
  isShort?: boolean;
  hasUnsaved?: boolean;
  onSaved?: (kind: Draft["kind"]) => void;
}) {
  const { t } = useTranslation();
  const name =
    about === "services" || about === "expenses"
      ? t(`nav.${about}`)
      : t(`settings.areas.${about === "company" ? "details" : about}`);
  return (
    <WithAi
      {...more}
      mode="ask"
      place={about}
      known={{ about, name }}
      target={() => ({ about })}
    />
  );
}

const NEW = {
  service: "newService",
  expense: "newExpense",
  partner: "newPartner",
  form: "newForm",
} as const;
const TITLES = {
  service: "services.add",
  expense: "expense.add",
  partner: "partners.add",
  form: "forms.add",
} as const;

/** Fills in what is being created, from a text, an audio or a photo. The page is where it
 * is reviewed, and nothing is saved by this. */
export function FillWithAi({
  kind,
  current,
  onFill,
  ...more
}: {
  kind: keyof typeof NEW;
  /** What is already written in the page */
  current: () => Draft["fields"];
  onFill: (filled: Filled) => void;
  isShort?: boolean;
  isOver?: boolean;
  /** When there was more than one, they are saved in the sheet */
  onSaved?: (kind: Draft["kind"]) => void;
}) {
  const { t } = useTranslation();
  return (
    <WithAi
      {...more}
      mode="fill"
      place={NEW[kind]}
      known={{ about: `new/${kind}`, name: t(TITLES[kind]), current }}
      target={() => ({ begun: { kind, fields: current() } })}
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

interface SheetProps {
  asked: Asked;
  target: () => Target;
  onClose: () => void;
  onSaved?: (kind: Draft["kind"]) => void;
  onReview?: (draft: Draft) => void;
  /** True when what was found went to the page */
  onFill?: (found: Filled[]) => boolean;
}

function AdjustSheet({
  asked,
  target,
  onClose,
  onSaved,
  onReview,
  onFill,
}: SheetProps) {
  const { t } = useTranslation();
  const { jobs, start, watch, finish, forget } = useReadings();
  const [id, setId] = useState<string | null>(null);
  const [saved, setSaved] = useState<Draft["kind"] | null>(null);
  const found = jobs.find((one) => one.id === id);
  // It is forgotten when this closes, which still shows it while it goes away
  const last = useRef(found);
  useEffect(() => {
    if (found) last.current = found;
  });
  const job = useStays() ? found : last.current;
  useEffect(() => () => watch(null), []); // eslint-disable-line
  // Something that was found was opened, or is being corrected in its own page
  const path = usePathname();
  const [opened] = useState(path);
  const hasLeft = path !== opened;
  useEffect(() => {
    if (hasLeft) onClose();
  }, [hasLeft]); // eslint-disable-line
  const isReady = job?.state === "ready";
  const [isShown, setIsShown] = useState(!onFill);
  useEffect(() => {
    if (!isReady || isShown || !onFill) return;
    const found = (job.found?.drafts ?? []).map((draft, position) => ({
      draft,
      capture: { id: job.id, position },
    }));
    if (!onFill(found)) return setIsShown(true);
    forget(job.id);
    onClose();
  }, [isReady]); // eslint-disable-line
  const send = (media: Media[], note: string) => {
    const first = start(media, note, target());
    watch(first);
    setId(first);
  };
  if (!job)
    return (
      <AskSheet asked={asked} isNext={!!id} onClose={onClose} onSend={send} />
    );
  return (
    <Sheet
      open
      isNext
      title={t(`adjust.${asked.mode}.title`)}
      onClose={onClose}
    >
      {!isReady && <ReadingCard job={job} />}
      {isReady && isShown && (
        <Drafts
          readings={(job.found?.drafts ?? []).map((draft, position) => ({
            captureId: job.id,
            position,
            draft,
          }))}
          onReview={
            onReview &&
            ((draft) => {
              forget(job.id);
              onClose();
              onReview(draft);
            })
          }
          onDone={({ position, draft }, how) => {
            finish(job.id, position);
            if (how === "saved") setSaved(draft.kind);
          }}
          onAllDone={(kind, how) => {
            const last = how === "saved" ? kind : saved;
            onClose();
            if (last) onSaved?.(last);
          }}
        />
      )}
    </Sheet>
  );
}

/** Says what to do, in words, in an audio or with a photo. */
function AskSheet({
  asked: { mode, place, hasUnsaved },
  isNext,
  onClose,
  onSend,
}: {
  asked: Asked;
  isNext?: boolean;
  onClose: () => void;
  onSend: (media: Media[], note: string) => void;
}) {
  const { t } = useTranslation();
  const [media, setMedia] = useState<Media[]>([]);
  const [note, setNote] = useState("");
  return (
    <Sheet
      open
      isNext={isNext}
      title={t(`adjust.${mode}.title`)}
      onClose={onClose}
      footer={
        <AiButton
          wide
          label={t(`adjust.${mode}.send`)}
          disabled={!media.length && !note.trim()}
          onPress={() => {
            toast.clear();
            onSend(media, note.trim());
          }}
        />
      }
    >
      <Text tone="muted">{t(`adjust.${mode}.text`)}</Text>
      {hasUnsaved && <Notice tone="late">{t("adjust.unsaved")}</Notice>}
      <Field
        name={t(`adjust.${mode}.what`)}
        placeholder={t(`adjust.examples.${place}`)}
        multiline
        value={note}
        maxLength={4000}
        onChangeText={setNote}
        style={{ minHeight: 84, textAlignVertical: "top" }}
      />
      <MediaButtons
        compact
        media={media}
        onChange={setMedia}
        onProblem={toast.show}
      />
    </Sheet>
  );
}

/** The same for what the AI prepared and still waits for a yes. */
export type AskForChange = (draft: Draft, media: Media[], note: string) => void;

const PLACES: Partial<Record<Draft["kind"], PlaceKind>> = {
  expense: "expense",
  partner: "partner",
  form: "form",
  field: "form",
  category: "categories",
  glossary: "vocabulary",
  company: "company",
};

export function AdjustDraft({
  current,
  onAsk,
}: {
  /** With what was already corrected by hand */
  current: () => Draft;
  onAsk: AskForChange;
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const isInConversation = useIsInConversation();
  if (!useFeature("ai-capture") || isInConversation) return null;
  const { kind } = current();
  const place = PLACES[kind] ?? "service";
  return (
    <>
      <AiButton
        label={t("adjust.adjust.title")}
        short={t("adjust.short")}
        onPress={() => setIsOpen(true)}
      />
      <Leaving>
        {isOpen && (
          <AskSheet
            asked={{ mode: "adjust", place }}
            onClose={() => setIsOpen(false)}
            onSend={(media, note) => {
              setIsOpen(false);
              onAsk(current(), media, note);
            }}
          />
        )}
      </Leaving>
    </>
  );
}

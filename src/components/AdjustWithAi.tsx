import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFeature } from "@/lib/me";
import type { Media } from "@/lib/media";
import { useReadings } from "@/lib/readings";
import { toast } from "@/lib/toasts";
import { Drafts } from "./Drafts";
import { MediaButtons } from "./MediaButtons";
import { ReadingCard } from "./ReadingCards";
import type { Draft } from "@/lib/types";
import { AiButton } from "./AiButton";
import { Field, Notice, Sheet, Text } from "./ui";

/**
 * Says in words what to change in the service or expense that is open. What it was and
 * what it will be shows here, and nothing changes before a yes. Closing this doesn't stop
 * it: what was prepared waits with the others.
 */
export function AdjustWithAi({
  about,
  isShort,
  hasUnsaved,
  onSaved,
}: {
  about: `${"services" | "expenses"}/${string}`;
  /** Where there is little room */
  isShort?: boolean;
  /** Something was being changed by hand, and it starts from what is saved */
  hasUnsaved?: boolean;
  /** With what it was, as the item can also have been deleted */
  onSaved?: (kind: Draft["kind"]) => void;
}) {
  const { t } = useTranslation();
  const canRead = useFeature("ai-capture");
  const [isOpen, setIsOpen] = useState(false);
  if (!canRead) return null;
  return (
    <>
      <AiButton
        label={t("adjust.title")}
        short={isShort ? t("adjust.short") : undefined}
        onPress={() => setIsOpen(true)}
      />
      {isOpen && (
        <AdjustSheet
          about={about}
          hasUnsaved={hasUnsaved}
          onClose={() => setIsOpen(false)}
          onSaved={onSaved}
        />
      )}
    </>
  );
}

function AdjustSheet({
  about,
  hasUnsaved,
  onClose,
  onSaved,
}: {
  about: string;
  hasUnsaved?: boolean;
  onClose: () => void;
  onSaved?: (kind: Draft["kind"]) => void;
}) {
  const { t } = useTranslation();
  const { jobs, start, watch, finish } = useReadings();
  const [id, setId] = useState<string | null>(null);
  const [saved, setSaved] = useState<Draft["kind"] | null>(null);
  const job = jobs.find((one) => one.id === id);
  useEffect(() => () => watch(null), []); // eslint-disable-line
  const send = (media: Media[], note: string) => {
    const [first] = start(media, note, { about });
    watch(first);
    setId(first);
  };
  if (!job) {
    return (
      <AskSheet onClose={onClose} onSend={send}>
        {hasUnsaved && <Notice tone="late">{t("adjust.unsaved")}</Notice>}
      </AskSheet>
    );
  }
  return (
    <Sheet open title={t("adjust.title")} onClose={onClose}>
      {job.state !== "ready" && <ReadingCard job={job} />}
      {job.state === "ready" && (
        <Drafts
          readings={(job.found?.drafts ?? []).map((draft, position) => ({
            captureId: job.id,
            position,
            draft,
          }))}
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

/** Says what to change, in words, in an audio or with a photo. */
function AskSheet({
  onClose,
  onSend,
  children,
}: {
  onClose: () => void;
  onSend: (media: Media[], note: string) => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const [media, setMedia] = useState<Media[]>([]);
  const [note, setNote] = useState("");
  return (
    <Sheet
      open
      title={t("adjust.title")}
      onClose={onClose}
      footer={
        <AiButton
          wide
          label={t("adjust.send")}
          disabled={!media.length && !note.trim()}
          onPress={() => {
            toast.clear();
            // One recording is one request
            onSend(media.slice(-1), note.trim());
          }}
        />
      }
    >
      <Text tone="muted">{t("adjust.text")}</Text>
      {children}
      <Field
        name={t("adjust.what")}
        placeholder={t("adjust.example")}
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
  if (!useFeature("ai-capture")) return null;
  return (
    <>
      <AiButton
        label={t("adjust.title")}
        short={t("adjust.short")}
        onPress={() => setIsOpen(true)}
      />
      {isOpen && (
        <AskSheet
          onClose={() => setIsOpen(false)}
          onSend={(media, note) => {
            setIsOpen(false);
            onAsk(current(), media, note);
          }}
        />
      )}
    </>
  );
}

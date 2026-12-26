import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFeature } from "@/lib/me";
import type { Media } from "@/lib/media";
import { useReadings } from "@/lib/readings";
import { toast } from "@/lib/toasts";
import { Drafts } from "./Drafts";
import { MediaButtons } from "./MediaButtons";
import { ReadingCard } from "./ReadingCards";
import type { Draft } from "@/lib/types";
import { Button, Field, Sheet, Text } from "./ui";

/**
 * Says in words what to change in the service or expense that is open. What it was and
 * what it will be shows here, and nothing changes before a yes. Closing this doesn't stop
 * it: what was prepared waits with the others.
 */
export function AdjustWithAi({
  about,
  roomy,
  iconOnly,
  onSaved,
}: {
  about: `${"services" | "expenses"}/${string}`;
  roomy?: boolean;
  iconOnly?: boolean;
  /** With what it was, as the item can also have been deleted */
  onSaved?: (kind: Draft["kind"]) => void;
}) {
  const { t } = useTranslation();
  const canRead = useFeature("ai-capture");
  const [isOpen, setIsOpen] = useState(false);
  if (!canRead) return null;
  return (
    <>
      <Button
        icon="zap"
        roomy={roomy}
        iconOnly={iconOnly}
        label={t("adjust.title")}
        onPress={() => setIsOpen(true)}
      />
      {isOpen && (
        <AdjustSheet
          about={about}
          onClose={() => setIsOpen(false)}
          onSaved={onSaved}
        />
      )}
    </>
  );
}

function AdjustSheet({
  about,
  onClose,
  onSaved,
}: {
  about: string;
  onClose: () => void;
  onSaved?: (kind: Draft["kind"]) => void;
}) {
  const { t } = useTranslation();
  const { jobs, start, watch, finish } = useReadings();
  const [media, setMedia] = useState<Media[]>([]);
  const [note, setNote] = useState("");
  const [id, setId] = useState<string | null>(null);
  const [saved, setSaved] = useState<Draft["kind"] | null>(null);
  const job = jobs.find((one) => one.id === id);
  useEffect(() => () => watch(null), []); // eslint-disable-line
  const send = () => {
    toast.clear();
    // One recording is one request
    const [first] = start(media.slice(-1), note.trim(), about);
    watch(first);
    setId(first);
  };
  return (
    <Sheet
      open
      title={t("adjust.title")}
      onClose={onClose}
      footer={
        job ? undefined : (
          <Button
            kind="main"
            roomy
            icon="zap"
            label={t("adjust.send")}
            disabled={!media.length && !note.trim()}
            onPress={send}
          />
        )
      }
    >
      {!job && (
        <>
          <Text tone="muted">{t("adjust.text")}</Text>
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
        </>
      )}
      {job && job.state !== "ready" && <ReadingCard job={job} />}
      {job?.state === "ready" && (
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

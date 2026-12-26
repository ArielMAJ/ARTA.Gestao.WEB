import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAdd } from "@/components/Add";
import { CreditsLeft } from "@/components/Credits";
import { Drafts, type Reading } from "@/components/Drafts";
import { MediaButtons } from "@/components/MediaButtons";
import { Heard, ReadingCard } from "@/components/ReadingCards";
import { Appear, Reveal } from "@/components/motion";
import { Button, Field, Panel, Row, Screen, Text } from "@/components/ui";
import { useFeature } from "@/lib/me";
import type { Media } from "@/lib/media";
import { leftOf, ownJobs } from "@/lib/jobs";
import { useReadings } from "@/lib/readings";
import { toast } from "@/lib/toasts";

/** From a photo, an audio or a text to services and expenses. */
export default function CapturePage() {
  const { t } = useTranslation();
  const { openExpense } = useAdd();
  const canRead = useFeature("ai-capture");
  const [media, setMedia] = useState<Media[]>([]);
  const [note, setNote] = useState("");
  const { jobs: all, start, finish, tidy, open } = useReadings();
  const jobs = ownJobs(all);
  const { open: asked, write } = useLocalSearchParams<{
    open?: string;
    write?: string;
  }>();
  // What was finished before this visit doesn't show again
  useEffect(tidy, []); // eslint-disable-line
  useEffect(() => {
    if (!asked) return;
    // Prepared by another assistant, which gave the link
    open(asked);
    router.setParams({ open: undefined });
  }, [asked]); // eslint-disable-line
  const ready = jobs.filter(({ state }) => state === "ready");
  const others = jobs.filter(({ state }) => state !== "ready");
  const [before] = useState(
    () =>
      new Set(jobs.flatMap(({ id, done }) => done.map((at) => `${id}.${at}`)))
  );
  const readings: Reading[] = ready.flatMap(({ id, found }) =>
    (found?.drafts ?? [])
      .map((draft, position) => ({ captureId: id, position, draft }))
      .filter(({ position }) => !before.has(`${id}.${position}`))
  );
  // With something to look at, asking for more waits behind a button
  const isBusy = readings.length > 0 || others.length > 0;
  const [isAdding, setIsAdding] = useState(write === "yes");
  const showsForm = canRead && (!isBusy || isAdding);
  const send = () => {
    toast.clear();
    setIsAdding(false);
    start(media, note.trim());
    setMedia([]);
    setNote("");
  };

  return (
    <Screen
      title={t("capture.title")}
      tip={
        canRead
          ? { title: t("capture.title"), text: t("capture.subtitle") }
          : undefined
      }
    >
      {/* What was read comes first, and what else to send stays below */}
      {others.map((job) => (
        <Appear key={job.id}>
          <ReadingCard job={job} />
        </Appear>
      ))}
      {ready.map(
        (job) =>
          !!job.found?.heard &&
          leftOf(job) > 0 && <Heard key={job.id} text={job.found.heard} />
      )}
      {readings.length > 0 && (
        <Drafts
          readings={readings}
          onDone={({ captureId, position }) => finish(captureId, position)}
          onAllDone={(kind) => {
            // While something else is read, this is where it shows
            if (others.length) return;
            if (kind === "reply" || kind === "found") return;
            router.navigate(
              kind === "expense"
                ? "/expenses"
                : kind === "service"
                  ? "/services"
                  : "/"
            );
          }}
        />
      )}
      {canRead && !showsForm && (
        <Row wrap style={{ justifyContent: "space-between" }}>
          <Button
            icon="plus"
            label={t("capture.more")}
            onPress={() => setIsAdding(true)}
          />
          <CreditsLeft page="capture" compact />
        </Row>
      )}
      <Reveal open={showsForm} gap={14}>
        <Panel>
          <CreditsLeft page="capture" />
          <MediaButtons
            media={media}
            onChange={setMedia}
            onProblem={toast.show}
          />
          <Field
            name={t("capture.note")}
            placeholder={t("capture.note")}
            multiline
            value={note}
            maxLength={20_000}
            onChangeText={setNote}
            style={{ minHeight: 96, textAlignVertical: "top" }}
          />
          <Reveal open={media.length + (note.trim() ? 1 : 0) > 1} gap={14}>
            <Text kind="small" tone="muted">
              {t("capture.together")}
            </Text>
          </Reveal>
          <Button
            kind="main"
            roomy
            icon="book-open"
            label={t("capture.read")}
            disabled={!media.length && !note.trim()}
            onPress={send}
          />
        </Panel>
      </Reveal>
      {!readings.length && !others.some(({ state }) => state === "reading") && (
        <View style={{ gap: 10 }}>
          <Text tone="muted">
            {t(canRead ? "capture.orByHand" : "capture.byHand")}
          </Text>
          <Row wrap>
            <Button
              kind={canRead ? "quiet" : "main"}
              icon="edit-3"
              label={t("services.add")}
              onPress={() => router.navigate("/services/new")}
            />
            <Button
              icon="shopping-bag"
              label={t("expense.add")}
              onPress={() => openExpense(null)}
            />
          </Row>
        </View>
      )}
    </Screen>
  );
}

import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAdd } from "@/components/Add";
import { CreditsLeft } from "@/components/Credits";
import { Drafts, type Reading, ReadingNotice } from "@/components/Drafts";
import { MediaButtons } from "@/components/MediaButtons";
import { SkeletonList } from "@/components/Marks";
import { Button, Field, Panel, Row, Screen, Text } from "@/components/ui";
import { useChange } from "@/lib/data";
import { today } from "@/lib/dates";
import { useFeature } from "@/lib/me";
import type { Media } from "@/lib/media";
import { readingBegan, useWaitingToBeRead } from "@/lib/pending";
import type { Capture } from "@/lib/types";
import { toast } from "@/lib/toasts";

/** From a photo, an audio or a text to services and expenses. */
export default function CapturePage() {
  const { t } = useTranslation();
  const { openExpense } = useAdd();
  const canRead = useFeature("ai-capture");
  const [media, setMedia] = useState<Media[]>([]);
  const [note, setNote] = useState("");
  const [readings, setReadings] = useState<Reading[]>([]);
  const [isReading, setIsReading] = useState(false);
  const read = useChange<FormData, Capture>((body) => ["captures", { body }]);

  /** Each photo goes alone, so that one that fails doesn't lose the others */
  const start = async (files = media) => {
    toast.clear();
    setIsReading(true);
    const parts: { one?: Media; text: string }[] = files.map((one) => ({
      one,
      text: note.trim(),
    }));
    if (!parts.length) parts.push({ text: note.trim() });
    const answers = await Promise.allSettled(
      parts.map(({ one, text }) => {
        const body = new FormData();
        body.append("today", today());
        body.append("note", text);
        if (one) body.append("files", one.part as Blob, "file");
        return read.mutateAsync(body);
      })
    );
    const found: Reading[] = [];
    const failed: Media[] = [];
    answers.forEach((answer, index) => {
      if (answer.status === "fulfilled") {
        const { capture_id, drafts } = answer.value;
        drafts.forEach((draft, position) =>
          found.push({ captureId: capture_id, position, draft })
        );
      } else {
        toast.show((answer.reason as Error).message);
        const { one } = parts[index];
        if (one) failed.push(one);
      }
    });
    setReadings((now) => [...found, ...now]);
    setMedia(failed);
    if (found.length) setNote("");
    setIsReading(false);
  };

  // It came from the "+", and there is nothing else to press
  const waiting = useWaitingToBeRead();
  useEffect(() => {
    if (!waiting) return;
    readingBegan();
    void start(waiting);
    // Only when there is something new
    // eslint-disable-next-line
  }, [waiting]);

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
      {isReading && (
        <>
          <ReadingNotice />
          <SkeletonList rows={2} height={110} />
        </>
      )}
      {readings.length > 0 && (
        <Drafts
          key={readings[0].captureId}
          readings={readings}
          onAllDone={(kind) =>
            router.navigate(kind === "expense" ? "/expenses" : "/services")
          }
        />
      )}
      {canRead && (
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
          <Button
            kind="main"
            roomy
            icon="book-open"
            label={t("capture.read")}
            disabled={!media.length && !note.trim()}
            busy={isReading}
            onPress={() => start()}
          />
        </Panel>
      )}
      {!readings.length && !isReading && (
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

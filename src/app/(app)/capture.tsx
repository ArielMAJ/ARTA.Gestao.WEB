import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { CreditsLeft } from "@/components/Credits";
import { Drafts, type Reading, ReadingNotice } from "@/components/Drafts";
import { MediaButtons } from "@/components/MediaButtons";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import {
  Button,
  Field,
  Notice,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useChange } from "@/lib/data";
import { today } from "@/lib/dates";
import { useFeature } from "@/lib/me";
import type { Media } from "@/lib/media";
import type { Capture } from "@/lib/types";

/** From a photo, an audio or a text to services and expenses. */
export default function CapturePage() {
  const { t } = useTranslation();
  const canRead = useFeature("ai-capture");
  const [media, setMedia] = useState<Media[]>([]);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [readings, setReadings] = useState<Reading[]>([]);
  const [isReading, setIsReading] = useState(false);
  const read = useChange<FormData, Capture>((body) => ["captures", { body }]);

  /** Each photo goes alone, so that one that fails doesn't lose the others */
  const start = async () => {
    setProblem("");
    setIsReading(true);
    const parts: { one?: Media; text: string }[] = media.map((one) => ({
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
        setProblem((answer.reason as Error).message);
        const { one } = parts[index];
        if (one) failed.push(one);
      }
    });
    setReadings((now) => [...found, ...now]);
    setMedia(failed);
    if (found.length) setNote("");
    setIsReading(false);
  };

  return (
    <Screen
      title={t("capture.title")}
      subtitle={canRead ? t("capture.subtitle") : undefined}
    >
      {canRead && (
        <Panel>
          <CreditsLeft page="capture" />
          <MediaButtons
            media={media}
            onChange={setMedia}
            onProblem={setProblem}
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
          <Reveal open={!!problem} gap={12}>
            <Notice>{problem}</Notice>
          </Reveal>
          <Button
            kind="main"
            roomy
            icon="book-open"
            label={t("capture.read")}
            disabled={!media.length && !note.trim()}
            busy={isReading}
            onPress={start}
          />
        </Panel>
      )}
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
          onAllDone={() => router.navigate("/services")}
        />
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
              onPress={() => router.navigate("/expenses")}
            />
          </Row>
        </View>
      )}
    </Screen>
  );
}

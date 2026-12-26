import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, View } from "react-native";
import { type Job, leftOf, ownJobs } from "@/lib/jobs";
import { useReadings } from "@/lib/readings";
import { RADIUS, useTheme } from "@/lib/theme";
import { Going } from "./motion";
import { Pulse } from "./MediaButtons";
import { Button, Icon, Panel, Row, Text } from "./ui";

/** One that is being read, or that couldn't be. */
export function ReadingCard({ job }: { job: Job }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { retry, canRetry, forget, photoOf } = useReadings();
  const isFailed = job.state === "failed";
  const photo = photoOf(job.id);
  return (
    <Panel>
      <View
        accessibilityLiveRegion="polite"
        style={{ flexDirection: "row", gap: 12 }}
      >
        {photo ? (
          <Image
            source={{ uri: photo }}
            aria-hidden
            style={{
              width: 54,
              height: 72,
              borderRadius: RADIUS.control,
              backgroundColor: theme.sunken,
            }}
          />
        ) : (
          <View style={{ width: 20, paddingTop: 3, alignItems: "center" }}>
            {isFailed ? (
              <Icon name="alert-triangle" size={18} color={theme.danger} />
            ) : (
              <Pulse color={theme.accent} />
            )}
          </View>
        )}
        <View style={{ flex: 1, gap: 3 }}>
          <Text kind="strong">
            {(job.count ?? 0) > 1
              ? t(isFailed ? "capture.failedMany" : "capture.readingMany", {
                  count: job.count,
                })
              : t(`capture.${isFailed ? "failed" : "reading"}.${job.kind}`)}
          </Text>
          <Text kind="small" tone="muted">
            {isFailed ? job.problem : t("capture.readingText")}
          </Text>
        </View>
      </View>
      {!isFailed && <Going color={theme.accent} track={theme.edge} />}
      {isFailed && (
        <Row wrap style={{ justifyContent: "flex-end" }}>
          <Button
            label={t("capture.leaveOut")}
            onPress={() => forget(job.id)}
          />
          {canRetry(job.id) && (
            <Button
              kind="main"
              icon="refresh-cw"
              label={t("common.tryAgain")}
              onPress={() => retry(job.id)}
            />
          )}
        </Row>
      )}
    </Panel>
  );
}

/** What was said, to compare with what was understood. */
export function Heard({ text }: { text: string }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      aria-expanded={isOpen}
      onPress={() => setIsOpen(!isOpen)}
    >
      <Panel style={{ gap: 4 }}>
        <Text kind="small" tone="muted">
          {t("capture.heard")}
        </Text>
        <Text numberOfLines={isOpen ? undefined : 3}>{text}</Text>
      </Panel>
    </Pressable>
  );
}

/** In the first page: what is being read, and what waits for a person. */
export function ReadingsSummary() {
  const { t } = useTranslation();
  const theme = useTheme();
  const jobs = ownJobs(useReadings().jobs);
  const reading = jobs.filter(({ state }) => state === "reading").length;
  const left = jobs.reduce(
    (sum, job) => sum + (job.state === "ready" ? leftOf(job) : 0),
    0
  );
  const failed = jobs.filter(({ state }) => state === "failed").length;
  if (!reading && !left && !failed) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate("/capture")}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderRadius: RADIUS.panel,
        backgroundColor: theme.accentSoft,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {reading ? (
        <Pulse color={theme.accent} />
      ) : (
        <Icon
          name={left ? "check-circle" : "alert-triangle"}
          size={18}
          color={left ? theme.accent : theme.danger}
        />
      )}
      <Text kind="strong" style={{ flex: 1 }}>
        {[
          reading && t("capture.inProgress", { count: reading }),
          left && t("capture.found", { count: left }),
          failed && t("capture.notRead", { count: failed }),
        ]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      <Icon name="chevron-right" color={theme.muted} />
    </Pressable>
  );
}

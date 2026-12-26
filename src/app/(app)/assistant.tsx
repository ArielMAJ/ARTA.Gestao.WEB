import { type ComponentRef, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { CreditsLeft } from "@/components/Credits";
import { Drafts } from "@/components/Drafts";
import { MediaButtons } from "@/components/MediaButtons";
import { Button, Chip, Field, Row, Text } from "@/components/ui";
import { useCompany } from "@/lib/company";
import { useChange } from "@/lib/data";
import { today } from "@/lib/dates";
import type { Media } from "@/lib/media";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import type { AssistantAnswer } from "@/lib/types";
import { useWayBack } from "@/lib/way-back";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toasts";

interface Turn {
  role: "user" | "model";
  text: string;
  media?: number;
  answer?: AssistantAnswer;
}

/** What goes back to the model, which doesn't need all of a long conversation */
const REMEMBERED = 20;

/** The conversation goes on after correcting something in another page. Only in the memory,
 * and of each person in each company */
const kept = new Map<string, Turn[]>();

/** Questions about the company, and anything to change in it said in words. */
export default function Assistant() {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const insets = useSafeAreaInsets();
  const back = useWayBack(wide);
  const { id: company } = useCompany();
  const { account } = useSession();
  const place = `${account}.${company}`;
  const [turns, showTurns] = useState<Turn[]>(() => kept.get(place) ?? []);
  const setTurns = (next: Turn[]) => {
    kept.set(place, next);
    showTurns(next);
  };
  const [text, setText] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const talk = useChange<FormData, AssistantAnswer>((body) => [
    "assistant",
    { body },
  ]);
  useEffect(() => {
    const timer = setTimeout(
      () => list.current?.scrollToEnd({ animated: true }),
      60
    );
    return () => clearTimeout(timer);
  }, [turns, talk.isPending]);

  const say = (words: string) => {
    if ((!words.trim() && !media.length) || talk.isPending) return;
    const said = words.trim() || t("assistant.readThis");
    const next: Turn[] = [
      ...turns,
      { role: "user", text: said, media: media.length },
    ];
    const body = new FormData();
    const recent = next.slice(-REMEMBERED);
    // A conversation begins with the person
    while (recent[0].role !== "user") recent.shift();
    body.append(
      "turns",
      JSON.stringify(recent.map(({ role, text }) => ({ role, text })))
    );
    body.append("today", today());
    media.forEach(({ part }) => body.append("files", part as Blob, "file"));
    setTurns(next);
    setText("");
    setMedia([]);
    toast.clear();
    talk.mutate(body, {
      onSuccess: (answer) =>
        setTurns([
          ...next,
          { role: "model", text: answer.text || t("assistant.ready"), answer },
        ]),
      onError: (error) => {
        // To try again without writing it again
        setTurns(turns);
        setText(words);
        setMedia(media);
        toast.show(error.message);
      },
    });
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.ground }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        ref={list}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: "center",
          padding: wide ? 28 : 14,
          paddingTop: (wide ? 28 : 14) + insets.top,
        }}
      >
        <View style={{ width: "100%", maxWidth: 780, gap: 16 }}>
          <Row>
            {back && (
              <Button
                iconOnly
                icon="arrow-left"
                label={t("common.back")}
                onPress={back}
              />
            )}
            <Text kind="title" accessibilityRole="header">
              {t("nav.assistant")}
            </Text>
          </Row>
          <CreditsLeft page="assistant" />
          {!turns.length && (
            <View style={{ gap: 12 }}>
              <Text tone="muted">{t("assistant.intro")}</Text>
              <View style={{ gap: 8, alignItems: "flex-start" }}>
                {(["one", "two", "four", "three"] as const).map((which) => (
                  <Chip
                    key={which}
                    on={false}
                    label={t(`assistant.examples.${which}`)}
                    onPress={() => say(t(`assistant.examples.${which}`))}
                  />
                ))}
              </View>
            </View>
          )}
          {turns.map((turn, index) => (
            <TurnView key={index} turn={turn} />
          ))}
          {talk.isPending && (
            <Text tone="muted" accessibilityLiveRegion="polite">
              {t("assistant.thinking")}
            </Text>
          )}
        </View>
      </ScrollView>
      <View
        style={{
          alignItems: "center",
          padding: 12,
          borderTopWidth: 1,
          borderColor: theme.edge,
          backgroundColor: theme.surface,
        }}
      >
        <View style={{ width: "100%", maxWidth: 780, gap: 10 }}>
          <Row gap={8} style={{ alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}>
              <Field
                name={t("assistant.write")}
                placeholder={t("assistant.write")}
                multiline
                value={text}
                maxLength={4000}
                onChangeText={setText}
                onKeyPress={(event) => {
                  const { key, shiftKey } =
                    event.nativeEvent as unknown as KeyboardEvent;
                  if (Platform.OS === "web" && key === "Enter" && !shiftKey) {
                    event.preventDefault();
                    say(text);
                  }
                }}
              />
            </View>
            <Button
              kind="main"
              iconOnly
              icon="send"
              label={t("assistant.send")}
              disabled={!text.trim() && !media.length}
              busy={talk.isPending}
              onPress={() => say(text)}
            />
          </Row>
          <MediaButtons
            compact
            media={media}
            onChange={setMedia}
            onProblem={toast.show}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function TurnView({ turn }: { turn: Turn }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isMine = turn.role === "user";
  const { answer } = turn;
  return (
    <View style={{ gap: 10 }}>
      <View
        style={{
          alignSelf: isMine ? "flex-end" : "flex-start",
          maxWidth: "88%",
          gap: 6,
          padding: isMine ? 12 : 0,
          borderRadius: RADIUS.panel,
          backgroundColor: isMine ? theme.accentSoft : undefined,
        }}
      >
        <Text selectable style={{ fontSize: 16, lineHeight: 23 }}>
          {/* Models like to write in bold, which here would only show the marks */}
          {turn.text.replace(/\*\*(.+?)\*\*/g, "$1")}
        </Text>
        {!!turn.media && (
          <Text kind="small" tone="muted">
            {t("assistant.files", { count: turn.media })}
          </Text>
        )}
        {!!answer?.used.length && (
          <Text kind="small" tone="muted">
            {t("assistant.used", {
              tools: answer.used
                .map((name) =>
                  t(`assistant.tools.${name as "search_services"}`, {
                    defaultValue: name,
                  })
                )
                .join(", "),
            })}
          </Text>
        )}
      </View>
      {answer?.capture_id && (
        <Drafts
          readings={answer.drafts.map((draft, position) => ({
            captureId: answer.capture_id!,
            position,
            draft,
          }))}
        />
      )}
    </View>
  );
}

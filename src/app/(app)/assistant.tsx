import { router, useLocalSearchParams } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAdd } from "@/components/Add";
import { ChatLink, ChatList } from "@/components/ChatList";
import { CreditsLeft } from "@/components/Credits";
import { Drafts } from "@/components/Drafts";
import { SkeletonList } from "@/components/Marks";
import { Pulse, useMediaInput } from "@/components/MediaButtons";
import { MessageBox } from "@/components/MessageBox";
import { useTyped } from "@/components/Typed";
import { Welcome } from "@/components/Welcome";
import { Button, Fetched, Notice, Row, Sheet, Text } from "@/components/ui";
import { sayError } from "@/lib/api";
import { byAge } from "@/lib/chat-events";
import { answered, useLiveChats } from "@/lib/chats";
import { itemsOf, useChat, useChats } from "@/lib/data";
import { useLimits } from "@/lib/me";
import type { Media } from "@/lib/media";
import { newId } from "@/lib/new-id";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { ChatMessage } from "@/lib/types";
import { useWayBack } from "@/lib/way-back";

/** Closer than this to the end, the page follows what is written */
const NEAR = 120;
const RECENT = 3;

/** Conversations about the company, and anything to change in it said in words. */
export default function Assistant() {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const insets = useSafeAreaInsets();
  const back = useWayBack(wide);
  const params = useLocalSearchParams<{ chat?: string }>();
  const { live, say, drop, look, last } = useLiveChats();
  const [isNew, setIsNew] = useState(false);
  // The menu comes back to the one that was open in this visit
  const chat = params.chat ?? (isNew ? null : last());
  const now = chat ? live[chat] : undefined;
  const kept = useChat(chat, !!now);
  const [text, setText] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  const [isListOpen, setIsListOpen] = useState(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const isNearEnd = useRef(true);

  useEffect(() => {
    look(chat);
    if (chat && params.chat !== chat) router.setParams({ chat });
  }, [chat, params.chat, look]);
  useEffect(() => {
    isNearEnd.current = true;
  }, [chat]);

  const messages = now ? answered(kept.data?.messages) : kept.data?.messages;
  const lastOne = kept.data?.messages.at(-1);
  const isBusy = now ? !now.problem : lastOne?.state === "writing";

  const open = (next: string | null) => {
    setIsListOpen(false);
    setIsNew(!next);
    look(next);
    router.setParams({ chat: next ?? undefined });
  };
  const send = (words: string, files: Media[]) => {
    if ((!words.trim() && !files.length) || isBusy) return;
    const id = chat ?? newId();
    isNearEnd.current = true;
    toast.clear();
    say(id, words.trim(), files);
    setText("");
    setMedia([]);
    if (!chat) open(id);
  };
  const { files: most } = useLimits();
  const voice = useMediaInput({
    room: most - media.length,
    // What was said is already everything. It goes with what was written before
    onAdd: (more) => {
      const all = [...media, ...more].slice(0, most);
      if (isBusy) setMedia(all);
      else send(text, all);
    },
    onProblem: toast.show,
  });
  const { wish, takeWish } = useAdd();
  useEffect(() => {
    if (!wish) return;
    takeWish();
    if (voice.isRecording) return;
    open(null);
    if (wish === "talk") void voice.record();
  }, [wish]); // eslint-disable-line
  const follow = () => {
    if (chat && isNearEnd.current)
      list.current?.scrollToEnd({ animated: false });
  };
  const chats = (
    <ChatList
      open={chat}
      onOpen={open}
      onDeleted={(gone) => gone === chat && open(null)}
    />
  );
  const begin = (
    <Button
      icon="edit"
      label={t("chats.new")}
      iconOnly={!wide}
      disabled={!chat}
      onPress={() => open(null)}
    />
  );

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {wide && (
        <ScrollView
          role="navigation"
          aria-label={t("chats.title")}
          keyboardShouldPersistTaps="handled"
          style={{
            width: 290,
            flexGrow: 0,
            borderRightWidth: 1,
            borderColor: theme.edge,
            backgroundColor: theme.surface,
          }}
          contentContainerStyle={{ padding: 16, gap: 14 }}
        >
          {begin}
          {chats}
        </ScrollView>
      )}
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: theme.ground }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={{
            alignItems: "center",
            paddingHorizontal: wide ? 28 : 14,
            paddingTop: (wide ? 20 : 10) + insets.top,
            paddingBottom: 10,
          }}
        >
          <Row style={{ width: "100%", maxWidth: 780 }}>
            {back && (
              <Button
                iconOnly
                icon="arrow-left"
                label={t("common.back")}
                onPress={back}
              />
            )}
            <Text
              kind="title"
              accessibilityRole="header"
              numberOfLines={1}
              style={{ flex: 1 }}
            >
              {(chat && kept.data?.title) || t("nav.assistant")}
            </Text>
            {!wide && (
              <>
                <Button
                  iconOnly
                  icon="clock"
                  label={t("chats.title")}
                  onPress={() => setIsListOpen(true)}
                />
                {begin}
              </>
            )}
          </Row>
        </View>
        <ScrollView
          key={chat ?? "new"}
          ref={list}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={50}
          onScroll={({ nativeEvent: { contentOffset, ...sizes } }) => {
            const { contentSize, layoutMeasurement } = sizes;
            isNearEnd.current =
              contentSize.height - layoutMeasurement.height - contentOffset.y <
              NEAR;
          }}
          onContentSizeChange={follow}
          // Also when the keyboard takes a part of the page
          onLayout={follow}
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: "center",
            padding: wide ? 28 : 14,
            paddingTop: 4,
          }}
        >
          <View style={{ width: "100%", maxWidth: 780, gap: 16 }}>
            {!chat && (
              <>
                <CreditsLeft page="assistant" />
                <Welcome
                  onTalk={voice.record}
                  onPhoto={() =>
                    // On a computer, the camera would only open the files
                    voice.pick(
                      Platform.OS === "web" && wide ? "library" : "camera"
                    )
                  }
                  onAsk={(question) => send(question, [])}
                />
                {!wide && (
                  <Recent onOpen={open} onAll={() => setIsListOpen(true)} />
                )}
              </>
            )}
            {chat && !now && !messages && (
              <Fetched query={kept} placeholder={<SkeletonList rows={3} />}>
                {() => null}
              </Fetched>
            )}
            {messages?.map((message, index) =>
              message.role === "user" ? (
                <Question
                  key={index}
                  text={message.text}
                  files={message.files}
                />
              ) : (
                <Answer
                  key={index}
                  message={message}
                  onAgain={(isSame) => {
                    const asked = messages[index - 1];
                    if (isSame && !asked.files) return send(asked.text, []);
                    setText(asked.text);
                    if (asked.files) toast.show(t("assistant.filesAgain"));
                  }}
                />
              )
            )}
            {now && (
              <>
                <Question
                  key={messages?.length ?? 0}
                  text={now.said}
                  files={now.media.length}
                />
                <Answer
                  key={(messages?.length ?? 0) + 1}
                  message={{
                    text: now.text,
                    used: now.tools,
                    state: now.problem ? "failed" : "writing",
                  }}
                  problem={now.problem}
                  onAgain={(isSame) => {
                    if (isSame) return say(chat!, now.said, now.media);
                    setText(now.said);
                    setMedia(now.media);
                    drop(chat!);
                  }}
                />
              </>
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
          <MessageBox
            text={text}
            onChangeText={setText}
            media={media}
            onChangeMedia={setMedia}
            busy={isBusy}
            onSend={() => send(text, media)}
            voice={voice}
          />
        </View>
      </KeyboardAvoidingView>
      <Sheet
        open={isListOpen && !wide}
        title={t("chats.title")}
        onClose={() => setIsListOpen(false)}
      >
        {chats}
      </Sheet>
    </View>
  );
}

/** To go on from where it was, with one press */
function Recent({
  onOpen,
  onAll,
}: {
  onOpen: (chat: string) => void;
  onAll: () => void;
}) {
  const { t } = useTranslation();
  const all = itemsOf(useChats("").data);
  if (!all.length) return null;
  return (
    <View style={{ gap: 2, marginTop: 8 }}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text kind="strong">{t("chats.recent")}</Text>
        {all.length > RECENT && (
          <Button label={t("chats.all")} onPress={onAll} />
        )}
      </Row>
      {byAge(all.slice(0, RECENT)).flatMap(({ age, chats }) =>
        chats.map((chat) => (
          <ChatLink
            key={chat.id}
            chat={chat}
            age={age}
            onPress={() => onOpen(chat.id)}
          />
        ))
      )}
    </View>
  );
}

function Question({ text, files }: { text: string; files: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      style={{
        alignSelf: "flex-end",
        maxWidth: "88%",
        gap: 6,
        padding: 12,
        borderRadius: RADIUS.panel,
        backgroundColor: theme.accentSoft,
      }}
    >
      {!!text && (
        <Text selectable style={{ fontSize: 16, lineHeight: 23 }}>
          {text}
        </Text>
      )}
      {!!files && (
        <Text kind="small" tone="muted">
          {t("assistant.files", { count: files })}
        </Text>
      )}
    </View>
  );
}

function Answer({
  message,
  problem = sayError(message.problem ?? "UNEXPECTED"),
  onAgain,
}: {
  message: Pick<ChatMessage, "text" | "used" | "state"> & Partial<ChatMessage>;
  problem?: string;
  /** The same thing, or to write it in another way */
  onAgain: (isSame: boolean) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settle } = useLiveChats();
  const { state, used, capture_id, settled = {} } = message;
  const isWriting = state === "writing";
  // Models like to write in bold, which here would only show the marks
  const whole = message.text.replace(/\*\*/g, "");
  const typed = useTyped(
    whole || (state === "done" ? t("assistant.ready") : "")
  );
  const sources = used
    .map((name) =>
      t(`assistant.tools.${name as "search_services"}`, { defaultValue: name })
    )
    .join(", ");
  if (state === "failed") {
    return (
      <View style={{ gap: 10 }}>
        <Notice tone="late">{problem}</Notice>
        <Row style={{ justifyContent: "flex-end" }}>
          <Button
            icon="edit-2"
            label={t("common.edit")}
            onPress={() => onAgain(false)}
          />
          <Button
            icon="refresh-cw"
            label={t("common.tryAgain")}
            onPress={() => onAgain(true)}
          />
        </Row>
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={{ maxWidth: "88%", gap: 6 }} aria-busy={isWriting}>
        {!!typed && (
          <Text
            selectable
            // Read once, and not at each word
            accessibilityLiveRegion={isWriting ? "none" : "polite"}
            style={{ fontSize: 16, lineHeight: 23 }}
          >
            {typed}
          </Text>
        )}
        {isWriting && !typed && (
          <Row gap={10}>
            <Pulse color={theme.accent} />
            <Text tone="muted" accessibilityLiveRegion="polite">
              {sources
                ? t("assistant.looking", { tools: sources })
                : t("assistant.thinking")}
            </Text>
          </Row>
        )}
        {!isWriting && !!sources && (
          <Text kind="small" tone="muted">
            {t("assistant.used", { tools: sources })}
          </Text>
        )}
      </View>
      {capture_id && (
        <Drafts
          keeps
          readings={(message.drafts ?? []).map((draft, position) => ({
            captureId: capture_id,
            position,
            draft,
            settled: settled[position],
          }))}
          onDone={({ captureId, position }, how, draft) =>
            settle(captureId, position, how, draft)
          }
        />
      )}
    </View>
  );
}

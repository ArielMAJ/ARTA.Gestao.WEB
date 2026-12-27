import { router, useLocalSearchParams } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAdd } from "@/components/Add";
import { ChatLink, ChatList } from "@/components/ChatList";
import { Began } from "@/components/Began";
import {
  ConversationBox,
  InConversation,
  Messages,
  useConversation,
} from "@/components/Conversation";
import { CreditsLeft } from "@/components/Credits";
import { Welcome } from "@/components/Welcome";
import { Button, Row, Sheet, Text } from "@/components/ui";
import { pathOf } from "@/lib/ai-places";
import { byAge } from "@/lib/chat-events";
import { useLiveChats } from "@/lib/chats";
import { itemsOf, useChats } from "@/lib/data";
import { useIsWide, useTheme } from "@/lib/theme";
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
  const { look, last } = useLiveChats();
  const [isNew, setIsNew] = useState(false);
  // The menu comes back to the one that was open in this visit
  const chat = params.chat ?? (isNew ? null : last());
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

  const open = (next: string | null) => {
    setIsListOpen(false);
    setIsNew(!next);
    look(next);
    router.setParams({ chat: next ?? undefined });
  };
  const conversation = useConversation({
    chat,
    onBegin: open,
    onSend: () => void (isNearEnd.current = true),
  });
  const { kept, voice, send } = conversation;
  const about = (chat && kept.data?.about) || "";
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
            {!!about && (
              <Began
                about={about}
                name={kept.data?.about_name ?? ""}
                isPast
                onOpen={() => router.navigate(pathOf(about) as "/")}
              />
            )}
            <InConversation>
              <Messages of={conversation} />
            </InConversation>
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
          <ConversationBox of={conversation} />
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

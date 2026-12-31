import { router } from "expo-router";
import {
  type ComponentRef,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Actions } from "@/components/Actions";
import { useAdd } from "@/components/Add";
import { ChatList } from "@/components/ChatList";
import { Began } from "@/components/Began";
import {
  ConversationBox,
  Messages,
  useConversation,
} from "@/components/Conversation";
import { CreditsEnd } from "@/components/Credits";
import { Welcome } from "@/components/Welcome";
import { Floating, NameSheet } from "@/components/Floating";
import { Sheet, Text } from "@/components/ui";
import { pathOf } from "@/lib/ai-places";
import { useLiveChats } from "@/lib/chats";
import { useIsPageOpen, usePageParams } from "@/lib/page";
import { useIsWide, useTheme } from "@/lib/theme";
import { followMessage, keepEnd, useIsTyping } from "@/lib/typing";

/** Closer than this to the end, the page follows what is written */
const NEAR = 120;

/** Conversations about the company, and anything to change in it said in words. */
export default function Assistant() {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const insets = useSafeAreaInsets();
  const params = usePageParams<{ chat: string }>();
  const { look, last } = useLiveChats();
  const [isNew, setIsNew] = useState(false);
  // The menu comes back to the one that was open in this visit
  const chat = params.chat ?? (isNew ? null : last());
  const [isListOpen, setIsListOpen] = useState(false);
  const [isNaming, setIsNaming] = useState(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const isNearEnd = useRef(true);

  const isOpen = useIsPageOpen();
  useEffect(() => {
    if (!isOpen) return;
    look(chat);
    if (chat && params.chat !== chat) router.setParams({ chat });
  }, [chat, params.chat, look, isOpen]);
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
    if (wish === "photo") void voice.pick("camera");
  }, [wish]); // eslint-disable-line
  useEffect(
    () => keepEnd(list.current?.getScrollableNode?.()),
    // It is another one in each conversation
    [chat]
  );
  const text = useRef<ComponentRef<typeof View>>(null);
  const isTyping = useIsTyping();
  useLayoutEffect(() => {
    if (!isTyping || !chat) return;
    followMessage(text.current, list.current?.getScrollableNode?.());
  }, [isTyping]); // eslint-disable-line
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
  const title = (chat && kept.data?.title) || t("nav.assistant");
  const begin = (
    <Actions
      start
      others={[
        {
          icon: "edit",
          label: t("chats.new"),
          disabled: !chat,
          onPress: () => open(null),
        },
      ]}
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
        {wide ? (
          <View style={{ alignItems: "center", padding: 28, paddingTop: 20 }}>
            <Text
              kind="title"
              accessibilityRole="header"
              numberOfLines={1}
              style={{ width: "100%", maxWidth: 780 }}
            >
              {title}
            </Text>
          </View>
        ) : (
          <Floating
            title={chat ? title : null}
            onList={() => setIsListOpen(true)}
            onName={() => setIsNaming(true)}
            onNew={() => open(null)}
          />
        )}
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
            // Under the buttons, which are over it
            paddingTop: wide ? 4 : 62 + insets.top,
          }}
        >
          <View
            ref={text}
            style={{ width: "100%", maxWidth: 780, gap: 16, flexGrow: 1 }}
          >
            {!chat && <CreditsEnd />}
            {!chat && (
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
            )}
            {!!about && (
              <Began
                about={about}
                name={kept.data?.about_name ?? ""}
                isPast
                onOpen={() => router.navigate(pathOf(about) as "/")}
              />
            )}
            <Messages of={conversation} />
          </View>
        </ScrollView>
        <View
          {...{ dataSet: { moves: "" } }}
          style={{
            alignItems: "center",
            padding: 10,
            paddingTop: 4,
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
      {chat && (
        <NameSheet
          key={title}
          open={isNaming && !wide}
          chat={chat}
          title={title}
          onClose={() => setIsNaming(false)}
        />
      )}
    </View>
  );
}

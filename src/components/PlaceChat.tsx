import { router, usePathname } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { beginningOf, isOpenEnded } from "@/lib/ai-places";
import { useLiveChats } from "@/lib/chats";
import { type Place, usePlaces } from "@/lib/place";
import { useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import { type PanelWish, useAdd } from "./Add";
import { Began, Suggestions } from "./Began";
import { ConversationBox, Messages, useConversation } from "./Conversation";
import { CreditsEnd } from "./Credits";
import { Leaving, useSmooth } from "./motion";
import { Button, Row, Sheet, Text } from "./ui";

const WIDTH = 410;
/** With less, the page beside it would be too narrow */
const ROOM = 1180;
/** Closer than this to the end, it follows what is written */
const NEAR = 120;

/** Beside the page on a big screen, and over it on the others. */
const useIsBeside = (place?: Place) =>
  useWindowDimensions().width >= ROOM && !place?.isOver;

/** A column of the page, which makes room for it. */
export function PlaceChatBeside() {
  const theme = useTheme();
  const { panel, closePanel } = useAdd();
  const isOpen = useIsBeside(panel?.place) && !!panel;
  const width = useSmooth(isOpen ? WIDTH : 0);
  return (
    <Animated.View style={{ width, overflow: "hidden" }}>
      <Leaving>
        {isOpen && (
          <View
            style={{
              flex: 1,
              width: WIDTH,
              borderLeftWidth: 1,
              borderColor: theme.edge,
              backgroundColor: theme.ground,
            }}
          >
            <PlaceChat
              key={panel.place.about}
              place={panel.place}
              wish={panel.wish}
              isBeside
              onClose={closePanel}
            />
          </View>
        )}
      </Leaving>
    </Animated.View>
  );
}

export function PlaceChatOver() {
  const { panel, closePanel } = useAdd();
  const isOpen = !useIsBeside(panel?.place) && !!panel;
  return (
    <Leaving>
      {isOpen && (
        <PlaceChat
          key={panel.place.about}
          place={panel.place}
          wish={panel.wish}
          onClose={closePanel}
        />
      )}
    </Leaving>
  );
}

/** The assistant over the page where it was called, which it already knows. */
function PlaceChat({
  place: first,
  wish,
  isBeside,
  onClose,
}: {
  place: Place;
  /** It opens already recording, or with the camera */
  wish?: PanelWish;
  isBeside?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { about } = first;
  const { of, chats } = usePlaces();
  // As it is now: it can have been changed by this conversation
  const now = () => of(about) ?? first;
  const place = now();
  const [chat, setChat] = useState(() => chats.get(about) ?? null);
  const { watch } = useLiveChats();
  useEffect(() => {
    watch(chat);
    return () => watch(null);
  }, [chat, watch]);

  // It is about this page. In another one, the star begins there
  const path = usePathname();
  const [opened] = useState(path);
  const hasLeft = path !== opened;
  useEffect(() => {
    if (hasLeft) onClose();
  }, [hasLeft]); // eslint-disable-line

  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const isNearEnd = useRef(true);
  const conversation = useConversation({
    chat,
    place: now,
    onBegin: (id) => {
      setChat(id);
      // What is being filled in is another thing each time
      if (!about.startsWith("new/")) chats.set(about, id);
    },
    onSend: () => void (isNearEnd.current = true),
    onFilled: () => {
      if (isBeside) return;
      toast.show(t("assistant.filled"), "info");
      onClose();
    },
  });
  const { voice, send, setText, focus } = conversation;
  useEffect(() => {
    if (wish === "talk") void voice.record();
    if (wish === "photo") void voice.pick("camera");
  }, [wish]); // eslint-disable-line

  const choose = (chip: string) => {
    if (!isOpenEnded(chip)) return send(chip, []);
    setText(beginningOf(chip));
    focus.current?.();
  };
  const shown: Place = {
    ...place,
    onSaved: (kind) => {
      now().onSaved?.(kind);
      // What it was over is closed too
      if (place.isOver) onClose();
    },
    onReview:
      place.onReview &&
      ((draft) => {
        if (!isBeside) onClose();
        now().onReview?.(draft);
      }),
  };
  const buttons = (
    <>
      {chat && (
        <Button
          iconOnly
          icon="edit"
          label={t("chats.new")}
          onPress={() => {
            chats.delete(about);
            setChat(null);
          }}
        />
      )}
      {chat && !isBeside && (
        <Button
          iconOnly
          icon="maximize-2"
          label={t("place.expand")}
          onPress={() =>
            router.navigate({ pathname: "/assistant", params: { chat } })
          }
        />
      )}
    </>
  );
  const body = (
    <ScrollView
      ref={list}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={50}
      onScroll={({ nativeEvent: { contentOffset, ...sizes } }) => {
        const { contentSize, layoutMeasurement } = sizes;
        isNearEnd.current =
          contentSize.height - layoutMeasurement.height - contentOffset.y <
          NEAR;
      }}
      onContentSizeChange={() => {
        if (chat && isNearEnd.current)
          list.current?.scrollToEnd({ animated: false });
      }}
      style={
        isBeside
          ? { flex: 1 }
          : {
              // A frame down to the box, also when the sheet is taller than what was
              // said. The sheet has the color of the answers
              flexGrow: 1,
              flexShrink: 1,
              marginHorizontal: -4,
              borderRadius: 16,
              backgroundColor: theme.ground,
            }
      }
      contentContainerStyle={{
        gap: 16,
        padding: isBeside ? 16 : 12,
        paddingTop: isBeside ? 4 : 12,
      }}
    >
      <CreditsEnd />
      <Began
        about={about}
        name={place.name}
        details={place.details}
        hasUnsaved={place.hasUnsaved}
      />
      {!chat && <Suggestions about={about} onChoose={choose} />}

      <Messages of={conversation} place={shown} />
    </ScrollView>
  );
  if (!isBeside) {
    return (
      <Sheet
        open
        title={t("nav.assistant")}
        onClose={onClose}
        action={buttons}
        scrolls={false}
        footer={<ConversationBox of={conversation} />}
      >
        {body}
      </Sheet>
    );
  }
  return (
    <View
      role="complementary"
      aria-label={t("nav.assistant")}
      style={{ flex: 1 }}
    >
      <Row gap={10} style={{ padding: 16, paddingTop: 16 + insets.top }}>
        <Text kind="heading" style={{ flex: 1 }}>
          {t("nav.assistant")}
        </Text>
        {buttons}
        <Button iconOnly icon="x" label={t("common.close")} onPress={onClose} />
      </Row>
      {body}
      <View
        style={{
          padding: 12,
          borderTopWidth: 1,
          borderColor: theme.edge,
          backgroundColor: theme.surface,
        }}
      >
        <ConversationBox of={conversation} />
      </View>
    </View>
  );
}

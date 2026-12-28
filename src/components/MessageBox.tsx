import {
  type ComponentRef,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { useLimits } from "@/lib/me";
import type { Media } from "@/lib/media";
import { font, useIsWide, useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import { typing } from "@/lib/typing";
import { Attach } from "./Attach";
import {
  type MediaInput,
  MediaList,
  Pulse,
  useMediaInput,
} from "./MediaButtons";
import { softOpacity, useSmooth } from "./motion";
import { PlainField, needsPlainField } from "./PlainField";
import { Button, Icon, Row, Text } from "./ui";

/** After these it scrolls inside, to leave room for the conversation */
const TALLEST = 160;
const LONGEST = 4000;

/** What is written, what goes with it and the button to send, in one box. */
export function MessageBox({
  label,
  text,
  onChangeText,
  media,
  onChangeMedia,
  busy,
  onSend,
  voice,
  focus,
}: {
  /** What is written here, when it isn't for the assistant */
  label?: string;
  text: string;
  onChangeText: (text: string) => void;
  media: Media[];
  onChangeMedia: (media: Media[]) => void;
  busy: boolean;
  onSend: () => void;
  /** Of the page, as it can also begin outside of the box */
  voice: MediaInput;
  /** To go on writing what a suggestion began */
  focus?: { current: (() => void) | null };
}) {
  const hasSomething = !!text.trim() || media.length > 0;
  const { t } = useTranslation();
  const asks = label ?? t("assistant.write");
  const theme = useTheme();
  const wide = useIsWide();
  const [isPlain] = useState(needsPlainField);
  const [focused, setFocused] = useState(false);
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const { files: most } = useLimits();
  // Photos wait here for what is still going to be written, unlike what is said
  const photos = useMediaInput({
    room: most - media.length,
    onAdd: (more) => onChangeMedia([...media, ...more].slice(0, most)),
    onProblem: toast.show,
  });
  // Leaving the page isn't always leaving the field first
  useEffect(() => () => typing.end(), []);
  useEffect(() => {
    if (focus) focus.current = () => field.current?.focus();
  }, [focus]);
  // The keyboard has nothing to do while someone speaks
  useEffect(() => {
    if (voice.isRecording) field.current?.blur();
  }, [voice.isRecording]);
  useLayoutEffect(() => {
    // Phones already do it by themselves. Browsers only say how tall the text is
    if (Platform.OS !== "web" || isPlain) return;
    const element = field.current as unknown as HTMLTextAreaElement | null;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, TALLEST)}px`;
  }, [text, wide, isPlain]);
  const begin = () => {
    setFocused(true);
    typing.begin();
  };
  const end = () => {
    setFocused(false);
    typing.end();
  };
  const style = {
    fontFamily: font.regular,
    // With less, phones bring the page closer when it is pressed
    fontSize: wide ? 15 : 16,
    lineHeight: 22,
    color: theme.ink,
    maxHeight: TALLEST,
    paddingHorizontal: 12,
    paddingVertical: 9,
  };
  return (
    <View
      style={{
        width: "100%",
        maxWidth: 780,
        padding: 6,
        gap: 2,
        borderWidth: 1,
        borderColor: focused ? theme.line : theme.edge,
        borderRadius: 24,
        backgroundColor: theme.surface,
        boxShadow: "0 2px 14px rgba(12, 18, 24, 0.07)",
      }}
    >
      {isPlain ? (
        <PlainField
          field={field}
          text={text}
          onChangeText={onChangeText}
          onEnter={onSend}
          onFocus={begin}
          onBlur={end}
          label={asks}
          maxLength={LONGEST}
          style={style}
        />
      ) : (
        <TextInput
          ref={field}
          // The page already makes room for it
          {...{ dataSet: { stays: "" } }}
          accessibilityLabel={asks}
          placeholder={asks}
          placeholderTextColor={theme.muted}
          multiline
          numberOfLines={1}
          value={text}
          maxLength={LONGEST}
          onChangeText={onChangeText}
          onFocus={begin}
          onBlur={end}
          onKeyPress={(event) => {
            const { key, shiftKey } =
              event.nativeEvent as unknown as KeyboardEvent;
            if (Platform.OS === "web" && key === "Enter" && !shiftKey) {
              event.preventDefault();
              onSend();
            }
          }}
          style={[
            style,
            // The box already shows where the person is
            Platform.select({ web: { outlineStyle: "none" } as object }),
          ]}
        />
      )}
      {media.length > 0 && (
        <View style={{ padding: 8 }}>
          <MediaList media={media} onChange={onChangeMedia} />
        </View>
      )}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <View style={{ flex: 1, alignItems: "flex-start" }}>
          <Attach disabled={media.length >= most} onPick={photos.pick} />
        </View>
        <SideMic
          isShown={hasSomething && !voice.isRecording}
          onPress={voice.record}
        />
        <View style={{ width: ROUND, height: ROUND }} />
      </View>
      <Recording voice={voice} />
      {/* Over what shows while someone speaks, in the place that was left for it */}
      <View style={{ position: "absolute", zIndex: 2, right: 5, bottom: 5 }}>
        <TalkOrSend
          shows={voice.isRecording || hasSomething ? "send" : "talk"}
          busy={busy || !!voice.preparing || !!photos.preparing}
          onPress={
            voice.isRecording
              ? voice.stop
              : hasSomething
                ? onSend
                : voice.record
          }
        />
      </View>
    </View>
  );
}

/** What shows is smaller than what can be pressed */
const ROUND = 44;
const SEEN = 38;

/** Speaking is the shortest way, so it has the place of sending until there is something
 * to send. One icon turns into the other, in the same place. */
function TalkOrSend({
  shows,
  busy,
  onPress,
}: {
  shows: "talk" | "send";
  busy: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const sends = useSmooth(shows === "send" ? 1 : 0, 180);
  const sending = sends.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const talks = sends.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const icon = (
    name: "mic" | "arrow-up",
    seen: typeof talks,
    color: string
  ) => (
    <Animated.View
      style={{
        position: "absolute",
        opacity: seen,
        transform: [
          {
            scale: seen.interpolate({
              inputRange: [0, 1],
              outputRange: [0.5, 1],
            }),
          },
        ],
      }}
    >
      <Icon name={name} size={19} color={color} />
    </Animated.View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        shows === "send" ? t("assistant.send") : t("capture.record")
      }
      aria-busy={busy}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: ROUND,
          height: ROUND,
          alignItems: "center",
          justifyContent: "center",
          opacity: busy ? 0.6 : pressed ? 0.8 : 1,
        },
        softOpacity,
      ]}
    >
      <View
        style={{
          width: SEEN,
          height: SEEN,
          borderRadius: SEEN / 2,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          backgroundColor: theme.sunken,
        }}
      >
        {/* Filled once there is something to send */}
        <Animated.View
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: theme.fill,
            opacity: sending,
          }}
        />
        {busy ? (
          <ActivityIndicator
            size="small"
            color={shows === "send" ? theme.onFill : theme.ink}
          />
        ) : (
          <>
            {icon("mic", talks, theme.ink)}
            {icon("arrow-up", sending, theme.onFill)}
          </>
        )}
      </View>
    </Pressable>
  );
}

/** To also say something about what is written, or about a photo */
function SideMic({
  isShown,
  onPress,
}: {
  isShown: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const opacity = useSmooth(isShown ? 1 : 0, 180);
  return (
    <Animated.View
      aria-hidden={!isShown}
      pointerEvents={isShown ? "auto" : "none"}
      style={{ opacity }}
    >
      <Button
        iconOnly
        round
        icon="mic"
        label={t("capture.record")}
        disabled={!isShown}
        onPress={onPress}
      />
    </Animated.View>
  );
}

/** Covers the box while someone speaks. What was written is still under it. */
function Recording({ voice }: { voice: MediaInput }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isOn = voice.isRecording;
  const opacity = useSmooth(isOn ? 1 : 0, 180);
  return (
    <Animated.View
      aria-hidden={!isOn}
      pointerEvents={isOn ? "auto" : "none"}
      style={{
        position: "absolute",
        zIndex: 1,
        inset: 0,
        padding: 6,
        paddingLeft: 14,
        gap: 4,
        justifyContent: "space-between",
        borderRadius: 23,
        backgroundColor: theme.surface,
        opacity,
      }}
    >
      <Text tone="muted" numberOfLines={2} style={{ paddingTop: 8 }}>
        {t("assistant.speak")}
      </Text>
      <Row gap={10} style={{ minHeight: ROUND, paddingRight: ROUND + 8 }}>
        <Pulse />
        <Text kind="figure" style={{ flex: 1 }}>
          {voice.time}
        </Text>
        <Button
          small
          label={t("common.cancel")}
          disabled={!isOn}
          onPress={voice.cancel}
        />
      </Row>
    </Animated.View>
  );
}

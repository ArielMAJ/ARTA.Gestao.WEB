import {
  type ComponentRef,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Platform, TextInput, View } from "react-native";
import type { Media } from "@/lib/media";
import { font, useIsWide, useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import { typing, stayStill } from "@/lib/typing";
import { MediaButtons } from "./MediaButtons";
import { PlainField, needsPlainField } from "./PlainField";
import { Button, Icon } from "./ui";

/** After these it scrolls inside, to leave room for the conversation */
const TALLEST = 160;
const LONGEST = 4000;

/** What is written, what goes with it and the button to send, in one box. */
export function MessageBox({
  text,
  onChangeText,
  media,
  onChangeMedia,
  busy,
  onSend,
}: {
  text: string;
  onChangeText: (text: string) => void;
  media: Media[];
  onChangeMedia: (media: Media[]) => void;
  busy: boolean;
  onSend: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const [isPlain] = useState(needsPlainField);
  const [focused, setFocused] = useState(false);
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => stayStill(field.current), []);
  // Leaving the page isn't always leaving the field first
  useEffect(() => () => typing.end(), []);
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
        borderColor: focused ? theme.accent : theme.line,
        borderRadius: 24,
        backgroundColor: theme.sunken,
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
          label={t("assistant.write")}
          maxLength={LONGEST}
          style={style}
        />
      ) : (
        <TextInput
          ref={field}
          // The page already makes room for it
          {...{ dataSet: { stays: "" } }}
          accessibilityLabel={t("assistant.write")}
          placeholder={t("assistant.write")}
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
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <MediaButtons
            compact
            inBox
            media={media}
            onChange={onChangeMedia}
            onProblem={toast.show}
          />
        </View>
        <Button
          kind="main"
          iconOnly
          round
          mark={<Icon name="arrow-up" size={21} color={theme.onFill} />}
          label={t("assistant.send")}
          disabled={!text.trim() && !media.length}
          busy={busy}
          onPress={onSend}
        />
      </View>
    </View>
  );
}

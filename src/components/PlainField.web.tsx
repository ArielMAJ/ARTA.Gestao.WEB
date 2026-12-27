import {
  createElement,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@/lib/theme";
import type { PlainFieldProps } from "./PlainField";
import { Text } from "./ui";

/**
 * Chrome on an iPhone puts a bar with passwords, cards and addresses over the keyboard, in
 * every field of a form, and has no way to say that this one has none of it. An area that
 * can be written, which is what this is, doesn't get the bar.
 */
export const needsPlainField = (): boolean => /CriOS/.test(navigator.userAgent);

/** The browser keeps a line at the end, for the next letter */
const read = (area: HTMLElement) => area.innerText.replace(/\n$/, "");

function write(area: HTMLElement, text: string) {
  area.textContent = text;
  if (document.activeElement !== area) return;
  const end = document.createRange();
  end.selectNodeContents(area);
  end.collapse(false);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(end);
}

export function PlainField({
  field,
  text,
  onChangeText,
  onEnter,
  onFocus,
  onBlur,
  label,
  maxLength,
  style,
}: PlainFieldProps) {
  const theme = useTheme();
  const area = useRef<HTMLDivElement>(null);
  useImperativeHandle(field, () => area.current);
  useLayoutEffect(() => {
    // What the person writes is already there. This is for what comes from the page
    if (area.current && read(area.current) !== text) write(area.current, text);
  }, [text]);
  const { lineHeight, ...look } = StyleSheet.flatten(style) as Record<
    string,
    unknown
  >;
  const { paddingHorizontal = 0, paddingVertical = 0, ...rest } = look;
  return (
    <View>
      {createElement("div", {
        ref: area,
        contentEditable: "plaintext-only",
        suppressContentEditableWarning: true,
        role: "textbox",
        "aria-multiline": true,
        "aria-label": label,
        onInput: () => {
          const said = read(area.current!);
          if (said.length > maxLength) {
            write(area.current!, said.slice(0, maxLength));
          }
          onChangeText(said.slice(0, maxLength));
        },
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key !== "Enter" || event.shiftKey) return;
          // It is choosing a word
          if (event.nativeEvent.isComposing) return;
          event.preventDefault();
          onEnter();
        },
        onFocus,
        onBlur,
        style: {
          ...rest,
          lineHeight: `${lineHeight}px`,
          minHeight: Number(lineHeight),
          padding: `${paddingVertical}px ${paddingHorizontal}px`,
          boxSizing: "content-box",
          overflowY: "auto",
          overflowWrap: "anywhere",
          whiteSpace: "pre-wrap",
          outline: "none",
          userSelect: "text",
          WebkitUserSelect: "text",
        },
      })}
      {!text && (
        <Text
          aria-hidden
          pointerEvents="none"
          numberOfLines={1}
          style={[
            style as object,
            { position: "absolute", left: 0, right: 0, color: theme.muted },
          ]}
        >
          {label}
        </Text>
      )}
    </View>
  );
}

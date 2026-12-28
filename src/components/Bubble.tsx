import type { ReactNode } from "react";
import { View } from "react-native";
import { useTheme } from "@/lib/theme";
import { Text } from "./ui";

/** What the person said, in every conversation. What is answered has no box. */
export function Bubble({
  text,
  children,
}: {
  text?: string;
  /** What went with it */
  children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        alignSelf: "flex-end",
        gap: 6,
        paddingVertical: 11,
        paddingHorizontal: 16,
        borderRadius: 20,
        backgroundColor: theme.edge,
      }}
    >
      {!!text && <Said>{text}</Said>}
      {children}
    </View>
  );
}

/** A message, with the size of text of every conversation */
export function Said({ children }: { children: string }) {
  return (
    <Text selectable style={{ fontSize: 16, lineHeight: 23 }}>
      {children}
    </Text>
  );
}

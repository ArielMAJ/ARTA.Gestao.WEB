import {
  Platform,
  Pressable,
  View,
  type ViewStyle,
  useWindowDimensions,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { RADIUS } from "@/lib/theme";
import { Text } from "./ui";

/** Only what the AI does has these colors. White is readable over both, in the two modes */
const FROM = "#6B46E5";
const TO = "#2B66DB";
export const gradient = Platform.select({
  web: {
    backgroundImage: `linear-gradient(105deg, ${FROM}, ${TO})`,
  } as unknown as ViewStyle,
});

export const AI_COLOR = FROM;

/** For what is round and calls for attention */
export const GLOW: ViewStyle = {
  backgroundColor: FROM,
  ...Platform.select({
    web: {
      backgroundImage: `linear-gradient(120deg, ${FROM}, ${TO})`,
      boxShadow: "0 6px 18px rgba(91, 70, 229, 0.4)",
    } as unknown as ViewStyle,
  }),
};

/** The face of the assistant */
export function Star({ size }: { size: number }) {
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: "center",
          justifyContent: "center",
        },
        GLOW,
      ]}
    >
      <Sparkle size={Math.round(size / 2)} />
    </View>
  );
}

export function Sparkle({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path
        fill="#FFFFFF"
        d="M10 3.5c.7 5.2 3.3 7.8 8.5 8.5-5.2.7-7.8 3.3-8.5 8.5-.7-5.2-3.3-7.8-8.5-8.5 5.2-.7 7.8-3.3 8.5-8.5Z"
      />
      <Path
        fill="#FFFFFF"
        d="M19 1.5c.3 2.1 1.4 3.2 3.5 3.5-2.1.3-3.2 1.4-3.5 3.5-.3-2.1-1.4-3.2-3.5-3.5 2.1-.3 3.2-1.4 3.5-3.5Z"
      />
    </Svg>
  );
}

/** `wide` is for the whole width of a sheet. */
export function AiButton({
  label,
  short,
  wide,
  disabled,
  onPress,
}: {
  label: string;
  /** What is written, when the whole label doesn't fit */
  short?: string;
  wide?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  // Beside a big total in a small phone, the star says enough
  const isTiny = useWindowDimensions().width < 360 && !!short;
  const height = wide || short ? 48 : 40;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height,
          paddingHorizontal: isTiny ? 10 : 14,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          borderRadius: !wide && !short ? height / 2 : RADIUS.control,
          backgroundColor: FROM,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
        gradient,
      ]}
    >
      <Sparkle />
      {!isTiny && (
        <Text
          kind="strong"
          numberOfLines={1}
          style={{ color: "#FFFFFF", fontSize: wide ? 16 : 15 }}
        >
          {short ?? label}
        </Text>
      )}
    </Pressable>
  );
}

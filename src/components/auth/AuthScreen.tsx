import { useTranslation } from "react-i18next";
import { type ReactNode, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text as NativeText,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Field, Icon, Text } from "@/components/ui";
import { Reveal, Swap } from "@/components/motion";
import { APP_NAME } from "@/lib/about";
import { font, useIsWide, useTheme } from "@/lib/theme";
import { AppMark } from "@/components/AppMark";
import { AboutLink } from "@/components/About";
import { PreferencesBar } from "@/components/Preferences";
import { Marker } from "@/components/Marks";
import { shortDay } from "@/lib/dates";
import { figure, money } from "@/lib/money";

/** Between what is in the form, also for what opens and closes in it */
export const FORM_GAP = 16;

/** The pages someone sees without being logged in: the city, and one thing to do. */
export function AuthScreen({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  const wide = useIsWide();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();

  const form = (
    <View style={{ width: "100%", maxWidth: 400, gap: FORM_GAP }}>
      {/* On a phone it is over the picture */}
      {wide && <Name />}
      <View style={{ gap: 4 }}>
        <Swap text={title}>
          {(shown) => (
            <Text
              accessibilityRole="header"
              style={{ fontFamily: font.bold, fontSize: 26, lineHeight: 32 }}
            >
              {shown}
            </Text>
          )}
        </Swap>
        <Reveal open={!!subtitle} gap={4}>
          <Text tone="muted" style={{ fontSize: 15, lineHeight: 22 }}>
            {subtitle}
          </Text>
        </Reveal>
      </View>
      {children}
      <View style={{ alignItems: "center", gap: 4, marginTop: 8 }}>
        <PreferencesBar />
        <AboutLink />
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.surface }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {wide ? (
        <View style={{ flex: 1, flexDirection: "row" }}>
          <Showcase wide style={{ flex: 1.25 }} />
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              flexGrow: 1,
              alignItems: "center",
              justifyContent: "center",
              padding: 40,
            }}
          >
            {form}
          </ScrollView>
        </View>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1 }}
        >
          <Showcase
            style={{
              minHeight: insets.top + Math.min(200, screen.height * 0.26),
              // In a browser there is nothing on top of the page to make room for
              paddingTop: insets.top + 32,
            }}
          />
          <View
            style={{
              flexGrow: 1,
              alignItems: "center",
              marginTop: -SHEET,
              padding: 20,
              paddingTop: 24,
              paddingBottom: 24 + insets.bottom,
              borderTopLeftRadius: SHEET,
              borderTopRightRadius: SHEET,
              backgroundColor: theme.surface,
            }}
          >
            {form}
          </View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

/** How much the form goes over the city on a phone */
const SHEET = 20;

const PAPER = "#FBFCFD";
const PEN = "#27409B";
const RULE = "#C6D6E6";
const LINE = 34;

/**
 * What the app does, without explaining it: the notebook that everybody has, and the
 * marker that says that a service was billed.
 */
function Showcase({
  wide,
  style,
}: {
  wide?: boolean;
  style: { flex?: number; minHeight?: number; paddingTop?: number };
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lines = [
    `${shortDay("2026-12-13")}   11 225 566`,
    `${t("auth.pageCar")}   ABC 1D23`,
    t("auth.pageRoute"),
    `340 km   ${figure(200)} x ${figure(3.5)}`,
    `${figure(1250)}  ${t("auth.pageTow")}`,
    `${figure(685)}  ${t("auth.pageTaxi")}`,
    t("auth.pageBilled"),
  ];
  const pen = (text: string, size = 27) => (
    <NativeText
      numberOfLines={1}
      style={{
        fontFamily: font.hand,
        color: PEN,
        fontSize: size,
        lineHeight: LINE,
        // The last letter goes over its own width, and would be cut
        paddingRight: 4,
      }}
    >
      {text}
    </NativeText>
  );
  const page = (
    <View
      aria-hidden
      style={{
        width: wide ? 400 : 300,
        paddingLeft: wide ? 54 : 42,
        paddingRight: 20,
        paddingVertical: 12,
        borderRadius: 6,
        backgroundColor: PAPER,
        transform: [{ rotate: "-2.5deg" }],
        boxShadow: "0 18px 40px rgba(0, 0, 0, 0.32)",
      }}
    >
      {Array.from({ length: wide ? 7 : 4 }, (_, index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 12 + LINE * (index + 1) - 5,
            height: 1,
            backgroundColor: RULE,
          }}
        />
      ))}
      {Array.from({ length: wide ? 7 : 4 }, (_, index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            left: 14,
            top: 24 + LINE * index,
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: theme.side,
          }}
        />
      ))}
      {/* All together, so that the marker changes its size while it isn't seen */}
      <Swap text={lines.join("\n")}>
        {(shown) => {
          const [day, car, route, price, tow, taxi, billed] = shown.split("\n");
          return (
            <>
              {wide && pen(day)}
              {wide && pen(car)}
              {pen(route)}
              {pen(price)}
              <Marker on delay={700}>
                {pen(tow)}
              </Marker>
              <Marker on delay={1000}>
                {pen(taxi)}
              </Marker>
              {wide && pen(billed)}
            </>
          );
        }}
      </Swap>
    </View>
  );
  return (
    <View
      style={[
        {
          overflow: "hidden",
          backgroundColor: theme.side,
          justifyContent: "center",
          alignItems: wide ? "center" : "flex-start",
          padding: wide ? 48 : 20,
          paddingBottom: wide ? 48 : SHEET + 16,
          gap: wide ? 44 : 14,
        },
        style,
      ]}
    >
      {wide && page}
      <View style={{ width: "100%", maxWidth: 460, gap: wide ? 10 : 4 }}>
        {!wide && <Name color={theme.onSide} />}
        <Swap text={t(wide ? "auth.pitch" : "auth.pitchPhone")}>
          {(shown) => (
            <Text
              style={{
                color: theme.onSide,
                fontFamily: font.bold,
                fontSize: wide ? 40 : 25,
                lineHeight: wide ? 46 : 30,
                letterSpacing: -0.4,
              }}
            >
              {shown}
            </Text>
          )}
        </Swap>
        <Swap
          text={
            // The total is the one of the page, which only the wide one shows
            wide
              ? t("auth.pitchText", { total: money(1250) })
              : t("auth.pitchPhoneText")
          }
        >
          {(shown) => (
            <Text
              style={{
                color: theme.onSideQuiet,
                fontSize: wide ? 18 : 15,
                lineHeight: wide ? 26 : 20,
              }}
            >
              {shown}
            </Text>
          )}
        </Swap>
      </View>
    </View>
  );
}

/** Whose page this is */
function Name({ color }: { color?: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 8,
      }}
    >
      <View
        style={{
          borderRadius: 11,
          borderWidth: 1,
          borderColor: "rgba(255, 255, 255, 0.22)",
        }}
      >
        <AppMark size={42} />
      </View>
      <Text
        kind="strong"
        style={[{ fontSize: 16, lineHeight: 22 }, !!color && { color }]}
      >
        {APP_NAME}
      </Text>
    </View>
  );
}

/** Big enough for fingers, and for iPhones not to zoom in on it. */
const ROOMY = {
  minHeight: 48,
  paddingHorizontal: 14,
  borderRadius: 10,
  fontSize: 16,
};

export function AuthField(props: React.ComponentProps<typeof Field>) {
  return <Field {...props} style={[ROOMY, props.style]} />;
}

export function PasswordField(props: React.ComponentProps<typeof Field>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [shown, setShown] = useState(false);
  return (
    <View>
      <AuthField
        {...props}
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoCorrect={false}
        style={{ paddingRight: 52 }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={shown ? t("auth.hideTyped") : t("auth.showTyped")}
        onPress={() => setShown(!shown)}
        style={{
          position: "absolute",
          // Below the label, which has 20 and a gap of 4
          top: 24,
          right: 2,
          width: 48,
          height: 48,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={shown ? "eye-off" : "eye"} size={18} color={theme.muted} />
      </Pressable>
    </View>
  );
}

/** Something else to do, less important than the button. */
export function TextLink({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        alignSelf: "center",
        minHeight: 32,
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text kind="strong" tone="accent">
        {label}
      </Text>
    </Pressable>
  );
}

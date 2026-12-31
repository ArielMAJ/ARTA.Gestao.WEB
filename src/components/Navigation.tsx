import { router, usePathname } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useWords } from "@/lib/company";
import { useFeature, useMe } from "@/lib/me";
import { MORE, hrefOf, sectionOf } from "@/lib/places";
import { useSession } from "@/lib/session";
import { MENU_WIDTH, RADIUS, useIsWide, useTheme } from "@/lib/theme";
import { AboutLink } from "./About";
import { useAdd } from "./Add";
import { AiButton, Star } from "./AiButton";
import { CompanyButton } from "./CompanyButton";
import { GlassBar } from "./GlassBar";
import { GlassMenu } from "./GlassMenu";
import { softPress, useSmooth } from "./motion";
import {
  IN_BAR,
  SECTION_ICONS,
  useCanRefer,
  useHasAssistant,
  useSections,
} from "./Places";
import { NewsDot, useHasNews } from "./SupportNews";
import { PreferencesBar } from "./Preferences";
import { Avatar, Button, Icon, type IconName, Text } from "./ui";

export function Navigation() {
  const wide = useIsWide();
  const hasGlassBar = useFeature("glass-bar");
  const hasGlassMenu = useFeature("glass-menu");
  if (wide) return hasGlassMenu ? <GlassMenu /> : <SideMenu />;
  return hasGlassBar ? <GlassBar /> : <BottomBar />;
}

function SideMenu() {
  const { t } = useTranslation();
  const words = useWords();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { logout } = useSession();
  const user = useMe().data;
  const hasAssistant = useHasAssistant();
  // Its button is over the others
  const sections = useSections().filter((one) => one !== "assistant");
  const { openMenu, openAssistant } = useAdd();
  const canRefer = useCanRefer();
  const current = sectionOf(usePathname());
  const cell = (isOn: boolean) => [
    {
      borderRadius: RADIUS.control,
      backgroundColor: isOn ? theme.sideCell : "transparent",
    },
    softPress,
  ];
  const line = (isOn: boolean) => [
    {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 12,
      minHeight: 44,
      paddingHorizontal: 12,
    },
    cell(isOn),
  ];
  return (
    <View
      style={{
        width: MENU_WIDTH,
        padding: 14,
        paddingTop: 18 + insets.top,
        gap: 16,
        backgroundColor: theme.side,
      }}
    >
      <CompanyButton onSide />
      {hasAssistant && (
        <AiButton wide label={t("nav.assistant")} onPress={openAssistant} />
      )}
      {!hasAssistant && (
        <Button
          kind="main"
          icon="plus"
          label={t("nav.add")}
          onPress={openMenu}
        />
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <View accessibilityRole="tablist" style={{ gap: 4 }}>
          {sections.map((section) => {
            const isCurrent = section === current;
            const color = isCurrent ? theme.onSide : theme.onSideQuiet;
            return (
              <Pressable
                key={section}
                accessibilityRole="tab"
                accessibilityLabel={t(`nav.${section}`, words)}
                aria-selected={isCurrent}
                onPress={() => router.navigate(hrefOf(section) as "/")}
                style={({ pressed }) => line(isCurrent || pressed)}
              >
                <Icon name={SECTION_ICONS[section]} size={18} color={color} />
                <Text kind="strong" style={{ flex: 1, color }}>
                  {t(`nav.${section}`, words)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {canRefer && (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t("referrals.title")}
            aria-current={current === "referrals" ? "page" : undefined}
            onPress={() => router.navigate("/referrals")}
            style={({ pressed }) => line(current === "referrals" || pressed)}
          >
            <Icon
              name="gift"
              size={18}
              color={current === "referrals" ? theme.onSide : theme.onSideQuiet}
            />
            <Text
              kind="strong"
              style={{
                flex: 1,
                color:
                  current === "referrals" ? theme.onSide : theme.onSideQuiet,
              }}
            >
              {t("referrals.title")}
            </Text>
          </Pressable>
        )}
      </View>
      <View
        style={{
          gap: 4,
          paddingTop: 10,
          borderTopWidth: 1,
          borderColor: theme.sideCell,
        }}
      >
        {user && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("nav.account")}
              onPress={() => router.navigate("/account")}
              style={({ pressed }) => [
                {
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  minHeight: 46,
                  padding: 6,
                },
                cell(current === "account" || pressed),
              ]}
            >
              <Avatar name={user.name} />
              <Text
                kind="strong"
                numberOfLines={1}
                style={{ flex: 1, color: theme.onSide }}
              >
                {user.name}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("nav.logOut")}
              onPress={logout}
              style={({ pressed }) => [
                {
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                },
                cell(pressed),
              ]}
            >
              <Icon name="log-out" size={17} color={theme.onSideQuiet} />
            </Pressable>
          </View>
        )}
        <PreferencesBar night />
        <AboutLink color={theme.onSideQuiet} onSide hasCompany />
      </View>
    </View>
  );
}

const HOLD_MS = 350;
/** Holding it would choose the text, or open a menu of the browser */
const HELD = Platform.select({
  web: {
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    touchAction: "manipulation",
  } as object,
});

/** The star in the middle. Holding it records at once, from any page. */
function AssistantTab({
  isOpen,
  onPress,
  onHold,
}: {
  isOpen: boolean;
  onPress: () => void;
  onHold: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [isHeld, setIsHeld] = useState(false);
  const size = useSmooth(isHeld ? 1.12 : 1, HOLD_MS);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={t("nav.assistant")}
      accessibilityHint={t("nav.assistantHint")}
      aria-selected={isOpen}
      delayLongPress={HOLD_MS}
      onPressIn={() => setIsHeld(true)}
      onPressOut={() => setIsHeld(false)}
      onPress={onPress}
      onLongPress={onHold}
      {...{ onContextMenu: (event: Event) => event.preventDefault() }}
      style={[{ flex: 1.15, alignItems: "center", marginTop: -26 }, HELD]}
    >
      <Animated.View
        style={{
          padding: 4,
          borderRadius: 32,
          backgroundColor: theme.surface,
          transform: [{ scale: size }],
        }}
      >
        <Star size={54} />
      </Animated.View>
      <Text
        kind="small"
        tone={isOpen ? "ink" : "muted"}
        numberOfLines={1}
        style={{ marginTop: -2 }}
      >
        {t("nav.assistant")}
      </Text>
    </Pressable>
  );
}

function BottomBar() {
  const { t } = useTranslation();
  const words = useWords();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const hasAssistant = useHasAssistant();
  const hasNews = useHasNews();
  const { openMenu, openAssistant, talk } = useAdd();
  const main = useSections().slice(0, IN_BAR);
  const current = sectionOf(path);
  const isMore =
    !main.some((section) => section === current) && current !== "assistant";
  const tab = (
    href: string,
    icon: IconName,
    text: string,
    current: boolean,
    isNew = false
  ) => (
    <Pressable
      key={href}
      accessibilityRole="tab"
      aria-selected={current}
      onPress={() => router.navigate(href as "/")}
      style={{ flex: 1, minHeight: 50, alignItems: "center", gap: 2 }}
    >
      <View
        style={{
          paddingHorizontal: 15,
          paddingVertical: 4,
          borderRadius: 14,
          backgroundColor: current ? theme.accentSoft : "transparent",
        }}
      >
        <Icon
          name={icon}
          size={19}
          color={current ? theme.accent : theme.muted}
        />
        {isNew && (
          <View style={{ position: "absolute", top: 1, right: 8 }}>
            <NewsDot />
          </View>
        )}
      </View>
      <Text kind="small" tone={current ? "ink" : "muted"} numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
  const tabs = main.map((section) =>
    tab(
      hrefOf(section),
      SECTION_ICONS[section],
      t(`nav.${section}`, words),
      section === current
    )
  );
  if (hasAssistant) {
    tabs.splice(
      2,
      0,
      <AssistantTab
        key="assistant"
        isOpen={current === "assistant"}
        onPress={openAssistant}
        onHold={talk}
      />
    );
  } else {
    tabs.splice(
      2,
      0,
      <View key="add" style={{ flex: 1, alignItems: "center" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("nav.add")}
          onPress={openMenu}
          style={({ pressed }) => ({
            width: 54,
            height: 54,
            marginTop: -18,
            borderRadius: 27,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.fill,
            borderWidth: 4,
            borderColor: theme.surface,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Icon name="plus" size={26} color={theme.onFill} />
        </Pressable>
      </View>
    );
  }
  return (
    <View
      accessibilityRole="tablist"
      style={{
        // The button in the middle goes over the page
        zIndex: 1,
        flexDirection: "row",
        paddingTop: 6,
        paddingBottom: 6 + insets.bottom,
        borderTopWidth: 1,
        borderColor: theme.edge,
        backgroundColor: theme.surface,
      }}
    >
      {tabs}
      {tab(MORE, "menu", t("nav.more"), isMore, hasNews)}
    </View>
  );
}

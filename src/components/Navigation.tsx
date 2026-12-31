import { router, usePathname } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCompanies, useWords } from "@/lib/company";
import { useMe } from "@/lib/me";
import { MORE, hrefOf, sectionOf } from "@/lib/places";
import { useSession } from "@/lib/session";
import { MENU_WIDTH, RADIUS, useIsWide, useTheme } from "@/lib/theme";
import type { Company } from "@/lib/types";
import { AboutLink } from "./About";
import { useAdd } from "./Add";
import { AiButton, Star } from "./AiButton";
import { DeletedCompanies } from "./DeletedCompanies";
import { DiscardCompany } from "./DiscardCompany";
import { CompanyMark } from "./Marks";
import { softPress, useSmooth } from "./motion";
import {
  SECTION_ICONS,
  useHasAssistant,
  useCanRefer,
  useSections,
} from "./Places";
import { NewsDot, useHasNews } from "./SupportNews";
import { PreferencesBar } from "./Preferences";
import { Avatar, Button, Icon, type IconName, Row, Sheet, Text } from "./ui";

/** The company that is open. With more than one, pressing it changes to another. */
export function CompanyButton({ onSide }: { onSide?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { company, open } = useCompanies();
  const mine = useMe().data?.companies ?? [];
  const [choosing, setChoosing] = useState(false);
  if (!company) return null;
  const choose = (next: Company) => {
    setChoosing(false);
    open(next.id);
    router.navigate("/");
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("company.change", { name: company.name })}
        onPress={() => setChoosing(true)}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minHeight: 48,
          padding: 4,
          borderRadius: RADIUS.control,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <CompanyMark name={company.name} onSide={onSide} />
        <View style={{ flex: 1 }}>
          <Text
            kind="heading"
            numberOfLines={2}
            style={{
              fontSize: 17,
              lineHeight: 20,
              color: onSide ? theme.onSide : theme.ink,
            }}
          >
            {company.name}
          </Text>
          {company.role !== "admin" && (
            <Text
              kind="small"
              style={{ color: onSide ? theme.onSideQuiet : theme.muted }}
            >
              {t(`roles.${company.role}`)}
            </Text>
          )}
        </View>
        <Icon
          name="chevron-down"
          color={onSide ? theme.onSideQuiet : theme.muted}
        />
      </Pressable>
      <Sheet
        open={choosing}
        title={t("company.mine")}
        onClose={() => setChoosing(false)}
        footer={
          <Button
            icon="plus"
            label={t("company.add")}
            onPress={() => {
              setChoosing(false);
              router.navigate("/new-company");
            }}
          />
        }
      >
        {mine.map((one) =>
          one.plan_state === "unpaid" ? (
            <Unpaid key={one.id} company={one} onFinish={() => choose(one)} />
          ) : (
            <Pressable
              key={one.id}
              accessibilityRole="button"
              onPress={() => choose(one)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 52,
              }}
            >
              <CompanyMark name={one.name} />
              <View style={{ flex: 1 }}>
                <Text kind="strong">{one.name}</Text>
                <Text kind="small" tone="muted">
                  {t(`roles.${one.role}`)}
                </Text>
              </View>
              {one.id === company.id && <Icon name="check" />}
            </Pressable>
          )
        )}
        <DeletedCompanies />
      </Sheet>
    </>
  );
}

/** It only opens after the payment. */
function Unpaid({
  company,
  onFinish,
}: {
  company: Company;
  onFinish: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: "row", gap: 12, paddingVertical: 4 }}>
      <CompanyMark name={company.name} />
      <View style={{ flex: 1, gap: 6 }}>
        <View>
          <Text kind="strong">{company.name}</Text>
          <Text kind="small" tone="late">
            {t("company.unpaid")}
          </Text>
        </View>
        <Row wrap gap={8}>
          <Button label={t("company.finish")} onPress={onFinish} />
          <DiscardCompany company={company} />
        </Row>
      </View>
    </View>
  );
}

export function Navigation() {
  return useIsWide() ? <SideMenu /> : <BottomBar />;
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

/** How many of the sections are in the bar of a phone. The others are in its menu */
export const IN_BAR = 3;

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

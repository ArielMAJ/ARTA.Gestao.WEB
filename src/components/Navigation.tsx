import { router, usePathname } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCompanies, useRights } from "@/lib/company";
import { useFeature, useMe } from "@/lib/me";
import { useSession } from "@/lib/session";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import type { Company } from "@/lib/types";
import { AboutLink } from "./About";
import { useAdd } from "./Add";
import { DeletedCompanies } from "./DeletedCompanies";
import { CompanyMark } from "./Marks";
import { PreferencesBar } from "./Preferences";
import { Avatar, Button, Icon, type IconName, Sheet, Text } from "./ui";

export interface Section {
  href: string;
  label:
    | "home"
    | "services"
    | "expenses"
    | "assistant"
    | "partners"
    | "team"
    | "settings"
    | "connections"
    | "history"
    | "usage"
    | "platform"
    | "account";
  icon: IconName;
}

/** The pages that this person can open, in the company that is open. */
export function useSections(): Section[] {
  const { seesAll, seesSettings, canWrite } = useRights();
  const user = useMe().data;
  const hasAssistant = useFeature("ai-assistant");
  const hasMcp = useFeature("mcp");
  const hasCredits = useFeature("ai-capture") || hasAssistant;
  const all: [boolean, Section][] = [
    [true, { href: "/", label: "home", icon: "home" }],
    [true, { href: "/services", label: "services", icon: "clipboard" }],
    [true, { href: "/expenses", label: "expenses", icon: "shopping-bag" }],
    [
      hasAssistant && canWrite,
      { href: "/assistant", label: "assistant", icon: "message-circle" },
    ],
    [true, { href: "/partners", label: "partners", icon: "briefcase" }],
    [seesAll, { href: "/team", label: "team", icon: "users" }],
    [seesSettings, { href: "/settings", label: "settings", icon: "sliders" }],
    [seesSettings, { href: "/history", label: "history", icon: "clock" }],
    [
      seesAll && hasCredits,
      { href: "/usage", label: "usage", icon: "bar-chart-2" },
    ],
    [
      hasMcp && canWrite,
      { href: "/connections", label: "connections", icon: "link" },
    ],
    [!!user?.is_admin, { href: "/platform", label: "platform", icon: "globe" }],
  ];
  return all.filter(([can]) => can).map(([, section]) => section);
}

const isIn = (path: string, href: string) =>
  href === "/" ? path === "/" : path.startsWith(href);

/** The company that is open. With more than one, pressing it changes to another. */
export function CompanyButton({ onSide }: { onSide?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { company, open, visit } = useCompanies();
  const mine = useMe().data?.companies ?? [];
  const [choosing, setChoosing] = useState(false);
  if (!company) return null;
  const isVisit = company.role === "platform";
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
          {(isVisit || company.role !== "admin") && (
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
        {isVisit && (
          <Button
            icon="log-out"
            label={t("company.stopVisit", { name: company.name })}
            onPress={() => {
              visit(null);
              setChoosing(false);
              router.navigate("/platform");
            }}
          />
        )}
        {mine.map((one) => (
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
        ))}
        <DeletedCompanies />
      </Sheet>
    </>
  );
}

export function Navigation() {
  return useIsWide() ? <SideMenu /> : <BottomBar />;
}

function SideMenu() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { logout } = useSession();
  const user = useMe().data;
  const { canWrite } = useRights();
  const sections = useSections();
  const { openMenu } = useAdd();
  return (
    <View
      style={{
        width: 236,
        padding: 14,
        paddingTop: 18 + insets.top,
        gap: 14,
        backgroundColor: theme.side,
      }}
    >
      <CompanyButton onSide />
      {canWrite && (
        <Button
          kind="main"
          icon="plus"
          label={t("nav.add")}
          onPress={openMenu}
        />
      )}
      <View accessibilityRole="tablist" style={{ flex: 1, gap: 2 }}>
        {sections.map(({ href, label, icon }) => {
          const current = isIn(path, href);
          return (
            <Pressable
              key={href}
              accessibilityRole="tab"
              aria-selected={current}
              onPress={() => router.navigate(href as "/")}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 40,
                paddingHorizontal: 12,
                borderRadius: RADIUS.control,
                backgroundColor:
                  current || pressed ? theme.sideCell : "transparent",
              })}
            >
              <Icon
                name={icon}
                size={18}
                color={current ? theme.onSide : theme.onSideQuiet}
              />
              <Text
                kind="strong"
                style={{ color: current ? theme.onSide : theme.onSideQuiet }}
              >
                {t(`nav.${label}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {user && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("nav.account")}
            onPress={() => router.navigate("/account")}
            style={({ pressed }) => ({
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 46,
              padding: 6,
              borderRadius: RADIUS.control,
              backgroundColor:
                isIn(path, "/account") || pressed
                  ? theme.sideCell
                  : "transparent",
            })}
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
            style={({ pressed }) => ({
              width: 36,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: RADIUS.control,
              borderWidth: 1,
              borderColor: theme.sideCell,
              backgroundColor: pressed ? theme.sideCell : "transparent",
            })}
          >
            <Icon name="log-out" size={16} color={theme.onSideQuiet} />
          </Pressable>
        </View>
      )}
      <View style={{ gap: 2 }}>
        <PreferencesBar night />
        <AboutLink color={theme.onSideQuiet} />
      </View>
    </View>
  );
}

function BottomBar() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { canWrite } = useRights();
  const { openMenu } = useAdd();
  const main = useSections().slice(0, 3);
  const isMore = !main.some(({ href }) => isIn(path, href));
  const tab = (
    href: string,
    icon: IconName,
    text: string,
    current: boolean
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
      </View>
      <Text kind="small" tone={current ? "ink" : "muted"} numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
  const tabs = main.map(({ href, icon, label }) =>
    tab(href, icon, t(`nav.${label}`), isIn(path, href))
  );
  if (canWrite) {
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
      {tab(
        "/more",
        "menu",
        t("nav.more"),
        isMore && !path.startsWith("/capture")
      )}
    </View>
  );
}

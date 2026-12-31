import { router, usePathname } from "expo-router";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GLASS_MENU, menuPreference, menuWidth } from "@/lib/side-menu";
import { useWords } from "@/lib/company";
import { useGlass } from "@/lib/glass";
import { useMe } from "@/lib/me";
import { hrefOf, sectionOf } from "@/lib/places";
import { useSession } from "@/lib/session";
import { AboutLink } from "./About";
import { useAdd } from "./Add";
import { AssistantMark, GlassIcon, type GlassIconName } from "./GlassIcons";
import { CompanyButton } from "./CompanyButton";
import { isStill, softPress } from "./motion";
import { useCanRefer, useHasAssistant, useSections } from "./Places";
import { PreferencesBar } from "./Preferences";
import { Avatar, Icon, Text } from "./ui";

const LINE = 42;

const grows = (): ViewStyle =>
  (Platform.OS === "web" && !isStill()
    ? {
        transitionProperty: "width",
        transitionDuration: "280ms",
        transitionTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      }
    : {}) as ViewStyle;

/** The menu of a computer: with the names, or only the icons, which say theirs under the mouse */
export function GlassMenu() {
  const { t } = useTranslation();
  const words = useWords();
  const { theme, glass, mark } = useGlass();
  const insets = useSafeAreaInsets();
  const { logout } = useSession();
  const user = useMe().data;
  const hasAssistant = useHasAssistant();
  const sections = useSections().filter((one) => one !== "assistant");
  const { openMenu, openAssistant } = useAdd();
  const canRefer = useCanRefer();
  const current = sectionOf(usePathname());
  const isSmall = menuPreference.use() === "icons";
  const width = isSmall ? GLASS_MENU.icons : GLASS_MENU.open;
  useLayoutEffect(() => {
    menuWidth.set(width + GLASS_MENU.around);
    return () => menuWidth.set(null);
  }, [width]);
  const first = hasAssistant ? t("nav.assistant") : t("nav.add");
  const toggle = (
    <Line
      label={t(isSmall ? "nav.expand" : "nav.collapse")}
      isSmall
      hasTip={isSmall}
      isExpanded={!isSmall}
      onPress={() => menuPreference.save(isSmall ? "open" : "icons")}
    >
      <GlassIcon name="sidebar" size={20} color={theme.ink} />
    </Line>
  );
  const name = (text: string) => (
    <Text kind="strong" numberOfLines={1} style={{ flex: 1 }}>
      {text}
    </Text>
  );
  return (
    <View
      style={[
        {
          width,
          margin: GLASS_MENU.around,
          marginRight: 0,
          marginTop: GLASS_MENU.around + insets.top,
          padding: 12,
          gap: 14,
          borderRadius: 24,
        },
        glass,
        grows(),
      ]}
    >
      <View
        style={{
          flexDirection: isSmall ? "column-reverse" : "row",
          alignItems: "center",
          gap: isSmall ? 8 : 2,
        }}
      >
        <View style={isSmall ? undefined : { flex: 1, minWidth: 0 }}>
          <CompanyButton isSmall={isSmall} />
        </View>
        {toggle}
      </View>
      <Line
        label={first}
        isSmall={isSmall}
        hasTip={isSmall}
        style={{
          paddingHorizontal: 4,
          borderRadius: LINE / 2,
          backgroundColor: theme.surface,
          boxShadow:
            "0 2px 10px rgba(20,30,45,0.1), 0 0 0 0.5px rgba(20,30,45,0.1)",
        }}
        onPress={hasAssistant ? openAssistant : openMenu}
      >
        {hasAssistant ? (
          <AssistantMark />
        ) : (
          <View style={{ width: 34, alignItems: "center" }}>
            <GlassIcon name="add" size={20} color={theme.ink} />
          </View>
        )}
        {!isSmall && name(first)}
      </Line>
      <View style={{ flex: 1, gap: 4 }}>
        <View accessibilityRole="tablist" style={{ gap: 4 }}>
          {sections.map((section) => {
            const isOn = section === current;
            const label = t(`nav.${section}`, words);
            return (
              <Line
                key={section}
                label={label}
                isSmall={isSmall}
                hasTip={isSmall}
                isTab
                isOn={isOn}
                mark={mark}
                onPress={() => router.navigate(hrefOf(section) as "/")}
              >
                <GlassIcon
                  name={section as GlassIconName}
                  size={20}
                  color={isOn ? theme.accent : theme.ink}
                />
                {!isSmall && name(label)}
              </Line>
            );
          })}
        </View>
        {canRefer && (
          <Line
            label={t("referrals.title")}
            isSmall={isSmall}
            hasTip={isSmall}
            isPage
            isOn={current === "referrals"}
            mark={mark}
            onPress={() => router.navigate("/referrals")}
          >
            <GlassIcon
              name="gift"
              size={20}
              color={current === "referrals" ? theme.accent : theme.ink}
            />
            {!isSmall && name(t("referrals.title"))}
          </Line>
        )}
      </View>
      <View style={{ gap: 4 }}>
        {user && (
          <View
            style={{
              flexDirection: isSmall ? "column" : "row",
              alignItems: "center",
              gap: 4,
            }}
          >
            <View style={isSmall ? undefined : { flex: 1, minWidth: 0 }}>
              <Line
                label={t("nav.account")}
                isSmall={isSmall}
                hasTip={isSmall}
                isOn={current === "account"}
                mark={mark}
                style={{ paddingHorizontal: isSmall ? 0 : 5 }}
                onPress={() => router.navigate("/account")}
              >
                <Avatar name={user.name} />
                {!isSmall && name(user.name)}
              </Line>
            </View>
            <Line
              label={t("nav.logOut")}
              isSmall
              hasTip={isSmall}
              onPress={logout}
            >
              <Icon name="log-out" size={17} color={theme.muted} />
            </Line>
          </View>
        )}
        {!isSmall && <PreferencesBar />}
        {!isSmall && <AboutLink hasCompany />}
      </View>
    </View>
  );
}

/** One thing of the menu. Without room for its name, the name appears beside it. */
function Line({
  label,
  isSmall,
  hasTip,
  isTab,
  isPage,
  isOn,
  isExpanded,
  mark,
  style,
  onPress,
  children,
}: {
  label: string;
  isSmall: boolean;
  hasTip: boolean;
  isTab?: boolean;
  isPage?: boolean;
  isOn?: boolean;
  isExpanded?: boolean;
  /** The color behind it when it is the one that is open */
  mark?: string;
  style?: ViewStyle;
  onPress: () => void;
  children: ReactNode;
}) {
  const { theme, mark: pressedMark } = useGlass();
  const [isOver, setIsOver] = useState(false);
  return (
    <View style={{ zIndex: isOver ? 1 : 0 }}>
      <Pressable
        accessibilityRole={isTab ? "tab" : isPage ? "link" : "button"}
        accessibilityLabel={label}
        aria-selected={isTab ? !!isOn : undefined}
        aria-current={isPage && isOn ? "page" : undefined}
        aria-expanded={isExpanded}
        onHoverIn={() => setIsOver(true)}
        onHoverOut={() => setIsOver(false)}
        onFocus={() => setIsOver(true)}
        onBlur={() => setIsOver(false)}
        onPress={onPress}
        style={({ pressed }) => [
          {
            width: isSmall ? LINE : undefined,
            height: LINE,
            paddingHorizontal: isSmall ? 0 : 11,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: isSmall ? "center" : "flex-start",
            gap: 12,
            borderRadius: LINE / 2,
            backgroundColor:
              isOn || pressed ? (mark ?? pressedMark) : "transparent",
          },
          style,
          softPress,
        ]}
      >
        {children}
      </Pressable>
      {hasTip && isOver && (
        <View
          aria-hidden
          pointerEvents="none"
          style={{
            position: "absolute",
            left: LINE + 18,
            top: 0,
            height: LINE,
            justifyContent: "center",
          }}
        >
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 16,
              backgroundColor: theme.action,
            }}
          >
            <Text
              kind="strong"
              numberOfLines={1}
              style={{
                color: theme.onAction,
                fontSize: 14,
                ...Platform.select({ web: { whiteSpace: "nowrap" } as object }),
              }}
            >
              {label}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

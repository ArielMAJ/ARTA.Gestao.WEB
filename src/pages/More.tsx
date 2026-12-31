import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useCompany, useRights, useWords } from "@/lib/company";
import { Pressable, View } from "react-native";
import { AboutLink } from "@/components/About";
import { CompanyAreas } from "@/components/CompanyAreas";
import { CompanyButton } from "@/components/CompanyButton";
import { useAdd } from "@/components/Add";
import { InstallLine } from "@/components/Install";
import { IN_BAR, Entry, SECTION_ICONS, useSections } from "@/components/Places";
import { PreferencesBar } from "@/components/Preferences";
import { Avatar, Button, Icon, Panel, Screen, Text } from "@/components/ui";
import { useMe } from "@/lib/me";
import { hrefOf } from "@/lib/places";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

/**
 * On a phone: what doesn't fit in the bar. What is in "My company" is already open here, so
 * that it isn't one press further than on a computer.
 */
export default function More() {
  const { t } = useTranslation();
  const words = useWords();
  const theme = useTheme();
  const { logout } = useSession();
  const { openInvite } = useAdd();
  const { changesAll } = useRights();
  const { name: company } = useCompany();
  const user = useMe().data;
  const others = useSections()
    .slice(IN_BAR)
    // The assistant has the button in the middle
    .filter((section) => section !== "company" && section !== "assistant");
  return (
    <Screen title={t("nav.more")} top={<CompanyButton />}>
      {changesAll && (
        <Panel style={{ paddingVertical: 6 }}>
          <Entry
            icon="user-plus"
            name={t("team.invitePeople")}
            text={t("team.inviteTo", { company })}
            onPress={openInvite}
          />
        </Panel>
      )}
      {others.length > 0 && (
        <Panel style={{ paddingVertical: 4, gap: 0 }}>
          {others.map((section, index) => (
            <Pressable
              key={section}
              accessibilityRole="button"
              accessibilityLabel={t(`nav.${section}`, words)}
              onPress={() => router.navigate(hrefOf(section) as "/")}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                minHeight: 52,
                borderTopWidth: index ? 1 : 0,
                borderColor: theme.edge,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon
                name={SECTION_ICONS[section]}
                size={20}
                color={theme.accent}
              />
              <Text kind="strong" style={{ flex: 1 }}>
                {t(`nav.${section}`, words)}
              </Text>
              <Icon name="chevron-right" color={theme.muted} />
            </Pressable>
          ))}
        </Panel>
      )}
      <CompanyAreas role="button" />
      <InstallLine />
      {user && (
        <Panel style={{ flexDirection: "row", alignItems: "center" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("nav.account")}
            onPress={() => router.navigate("/account")}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              minHeight: 44,
            }}
          >
            <Avatar name={user.name} size={40} />
            <View style={{ flex: 1 }}>
              <Text kind="strong" numberOfLines={1}>
                {user.name}
              </Text>
              <Text kind="small" tone="muted" numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          </Pressable>
          <Button icon="log-out" label={t("nav.logOut")} onPress={logout} />
        </Panel>
      )}
      <View style={{ alignItems: "center", gap: 4 }}>
        <PreferencesBar />
        <AboutLink hasCompany />
      </View>
    </Screen>
  );
}

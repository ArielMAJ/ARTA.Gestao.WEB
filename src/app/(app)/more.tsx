import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { AboutLink } from "@/components/About";
import { CompanyButton, useSections } from "@/components/Navigation";
import { PreferencesBar } from "@/components/Preferences";
import { Avatar, Button, Icon, Panel, Screen, Text } from "@/components/ui";
import { useMe } from "@/lib/me";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

/** On a phone: what doesn't fit in the bar. */
export default function More() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { logout } = useSession();
  const user = useMe().data;
  return (
    <Screen title={t("nav.more")} top={<CompanyButton />}>
      <Panel style={{ paddingVertical: 4, gap: 0 }}>
        {useSections()
          .slice(3)
          .map(({ href, icon, label }, index) => (
            <Pressable
              key={href}
              accessibilityRole="button"
              onPress={() => router.navigate(href as "/")}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                minHeight: 54,
                borderTopWidth: index ? 1 : 0,
                borderColor: theme.edge,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon name={icon} size={20} color={theme.accent} />
              <Text kind="strong" style={{ flex: 1 }}>
                {t(`nav.${label}`)}
              </Text>
              <Icon name="chevron-right" color={theme.muted} />
            </Pressable>
          ))}
      </Panel>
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
        <AboutLink />
      </View>
    </Screen>
  );
}

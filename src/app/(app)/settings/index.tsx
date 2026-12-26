import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { AREA_ICONS, Entry, useAreas } from "@/components/Places";
import { Panel, Screen, Text } from "@/components/ui";
import { hrefOf } from "@/lib/places";
import { useRoom } from "@/lib/theme";

/** Everything about the company that is open. Each one sees only what they can open. */
export default function MyCompany() {
  const { t } = useTranslation();
  const groups = useAreas();
  // Three side by side beside the menu, or one under the other
  const isRoomy = useRoom() >= 1160;
  return (
    <Screen
      title={t("nav.company")}
      tip={{ title: t("nav.company"), text: t("settings.subtitle") }}
    >
      <View
        style={{
          flexDirection: isRoomy ? "row" : "column",
          alignItems: isRoomy ? "flex-start" : "stretch",
          gap: 14,
        }}
      >
        {groups.map(({ group, areas }) => (
          <Panel
            key={group}
            style={[
              { gap: 0, paddingBottom: 6 },
              isRoomy && { flex: 1, maxWidth: 400 },
            ]}
          >
            <Text
              kind="heading"
              accessibilityRole="header"
              aria-level={2}
              style={{ paddingBottom: 8 }}
            >
              {t(`settings.groups.${group}`)}
            </Text>
            {areas.map((area) => (
              <Entry
                key={area}
                href={hrefOf(area)}
                icon={AREA_ICONS[area]}
                name={t(`settings.areas.${area}`)}
                text={t(`settings.about.${area}`)}
              />
            ))}
          </Panel>
        ))}
      </View>
    </Screen>
  );
}

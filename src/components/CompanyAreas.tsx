import { router } from "expo-router";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useWords } from "@/lib/company";
import { Pressable, View } from "react-native";
import { type Fact, useAreaFacts } from "@/lib/area-facts";
import { type Area, hrefOf } from "@/lib/places";
import { useTheme } from "@/lib/theme";
import { Appear, softPress } from "./motion";
import { AREA_ICONS, useAreas } from "./Places";
import { Icon, Panel, Text } from "./ui";

/** On a phone: everything about the company in short lines, with what each part has now. */
export function CompanyAreas({
  without,
  role = "link",
}: {
  /** One that the page already has in another place */
  without?: Area;
  role?: "link" | "button";
}) {
  const { t } = useTranslation();
  const groups = useAreas()
    .map(({ group, areas }) => ({
      group,
      areas: areas.filter((area) => area !== without),
    }))
    .filter(({ areas }) => areas.length > 0);
  const facts = useAreaFacts(groups.flatMap(({ areas }) => areas));
  return groups.map(({ group, areas }) => (
    <View key={group} style={{ gap: 8 }}>
      <Text kind="heading" accessibilityRole="header" aria-level={2}>
        {t(`settings.groups.${group}`)}
      </Text>
      <Panel style={{ gap: 0, padding: 0, overflow: "hidden" }}>
        {areas.map((area, index) => (
          <Line
            key={area}
            area={area}
            role={role}
            fact={facts[area]}
            isFirst={!index}
          />
        ))}
      </Panel>
    </View>
  ));
}

function Line({
  area,
  role,
  fact,
  isFirst,
}: {
  area: Area;
  role: "link" | "button";
  fact?: Fact;
  isFirst: boolean;
}) {
  const { t } = useTranslation();
  const words = useWords();
  const theme = useTheme();
  const about = useId();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={t(`settings.areas.${area}`, words)}
      {...describedBy(fact && about)}
      onPress={() => router.navigate(hrefOf(area) as "/")}
      style={(state) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          minHeight: 54,
          paddingHorizontal: 14,
          borderTopWidth: isFirst ? 0 : 1,
          borderColor: theme.edge,
          backgroundColor:
            state.pressed || (state as { hovered?: boolean }).hovered
              ? theme.sunken
              : "transparent",
        },
        softPress,
      ]}
    >
      <Icon name={AREA_ICONS[area]} size={19} color={theme.accent} />
      <Text kind="strong" style={{ flex: 1 }}>
        {t(`settings.areas.${area}`, words)}
      </Text>
      {fact && (
        <Appear>
          <Text
            nativeID={about}
            kind="small"
            tone={fact.isMissing ? "late" : "muted"}
            style={{ textAlign: "right" }}
          >
            {fact.text}
          </Text>
        </Appear>
      )}
      <Icon name="chevron-right" size={17} color={theme.muted} />
    </Pressable>
  );
}

/** What a screen reader says after the name. React Native has it only on the web */
export const describedBy = (id?: string): object =>
  id ? { "aria-describedby": id } : {};

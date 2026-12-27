import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { useRights } from "@/lib/company";
import { useMe } from "@/lib/me";
import {
  type Area,
  type Section,
  type Visitor,
  areasFor,
  hasConnections,
  sectionsFor,
} from "@/lib/places";
import { RADIUS, useTheme } from "@/lib/theme";
import { softPress } from "./motion";
import { Icon, type IconName, Text } from "./ui";

export const SECTION_ICONS: Record<Section, IconName> = {
  home: "home",
  services: "clipboard",
  expenses: "shopping-bag",
  assistant: "message-circle",
  company: "sliders",
  support: "life-buoy",
  platform: "globe",
};

export const AREA_ICONS: Record<Area, IconName> = {
  details: "info",
  team: "users",
  partners: "briefcase",
  forms: "list",
  categories: "tag",
  vocabulary: "book-open",
  history: "clock",
  usage: "bar-chart-2",
  plan: "award",
  deleted: "trash-2",
};

function useVisitor(): Visitor {
  const { role } = useRights();
  const user = useMe().data;
  return {
    role,
    features: user?.features ?? [],
    isPlatformAdmin: !!user?.is_admin,
  };
}

/** The pages that this person can open, in the company that is open. */
export const useSections = () => sectionsFor(useVisitor());
/** With it, the assistant is the way to write anything down */
export const useHasAssistant = () => useSections().includes("assistant");
export const useAreas = () => areasFor(useVisitor());
export const useHasConnections = () => hasConnections(useVisitor());

/** A page that opens from another one, with a few words about what is there. */
export function Entry({
  href,
  icon,
  name,
  text,
}: {
  href: string;
  icon: IconName;
  name: string;
  text: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={name}
      onPress={() => router.navigate(href as "/")}
      style={(state) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          minHeight: 60,
          marginHorizontal: -8,
          paddingHorizontal: 8,
          paddingVertical: 8,
          borderRadius: RADIUS.control,
          backgroundColor:
            state.pressed || (state as { hovered?: boolean }).hovered
              ? theme.sunken
              : "transparent",
        },
        softPress,
      ]}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: RADIUS.control,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.accentSoft,
        }}
      >
        <Icon name={icon} size={19} color={theme.accent} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text kind="strong">{name}</Text>
        <Text kind="small" tone="muted">
          {text}
        </Text>
      </View>
      <Icon name="chevron-right" color={theme.muted} />
    </Pressable>
  );
}

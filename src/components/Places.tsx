import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { useRights } from "@/lib/company";
import { usePlan } from "@/lib/data";
import { useFeature, useMe } from "@/lib/me";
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

/** How many of the sections are in the bar of a phone. The others are in its menu */
export const IN_BAR = 3;

export const SECTION_ICONS: Record<Section, IconName> = {
  home: "home",
  services: "clipboard",
  expenses: "shopping-bag",
  assistant: "message-circle",
  company: "sliders",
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
  };
}

/** The pages that this person can open, in the company that is open. */
export const useSections = () => sectionsFor(useVisitor());
/** With it, the assistant is the way to write anything down */
export const useHasAssistant = () => useSections().includes("assistant");
export const useAreas = () => areasFor(useVisitor());
export const useHasConnections = () => hasConnections(useVisitor());

/** Who pays for the company gets a discount for bringing others, while plans are sold */
export function useCanRefer(): boolean {
  const has = useFeature("plans");
  const { isAdmin } = useRights();
  const canPay = has && isAdmin;
  const mode = usePlan(canPay).data?.mode;
  return canPay && !!mode && mode !== "off";
}

/** A page or a sheet that opens from another page, with a few words about what is there. */
export function Entry({
  icon,
  name,
  text,
  fact,
  ...opens
}: {
  icon: IconName;
  name: string;
  text: string;
  /** What it has now, such as how many */
  fact?: string;
} & ({ href: string } | { onPress: () => void })) {
  const isPage = "href" in opens;
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={isPage ? "link" : "button"}
      accessibilityLabel={name}
      onPress={
        isPage ? () => router.navigate(opens.href as "/") : opens.onPress
      }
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
      {fact && <Text tone="muted">{fact}</Text>}
      <Icon name="chevron-right" color={theme.muted} />
    </Pressable>
  );
}

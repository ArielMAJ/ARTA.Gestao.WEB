import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { money, number } from "@/lib/money";
import { RADIUS, useTheme } from "@/lib/theme";
import type { Form, Service } from "@/lib/types";
import { Marker, Plate, StatusMark, aligned } from "./Marks";
import { Icon, type IconName, Text } from "./ui";

/** One service in a list, with the fields that the company chose to see there. */
export function ServiceCard({
  service,
  form,
  onPress,
}: {
  service: Service;
  form?: Form;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const shown = (form?.fields ?? []).filter(
    ({ in_list, key }) => in_list && service.values[key]
  );
  const places = shown.filter(({ type }) => type === "place");
  const plate = shown.find(({ type }) => type === "plate");
  const others = shown.filter(
    (field) => field !== plate && field.type !== "place"
  );
  const text = (key: string, isNumber: boolean) =>
    isNumber
      ? number(String(service.values[key]))
      : String(service.values[key]);
  const isCancelled = service.status === "cancelled";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${service.form_name}, ${service.partner_name}, ${money(service.total)}, ${t(`status.${service.status}`)}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: 12,
        padding: 14,
        borderRadius: RADIUS.panel,
        borderWidth: 1,
        borderColor: theme.edge,
        backgroundColor: pressed ? theme.sunken : theme.surface,
        opacity: isCancelled ? 0.65 : 1,
      })}
    >
      <Icon
        name={(form?.icon ?? "clipboard") as IconName}
        size={20}
        color={theme.accent}
      />
      <View style={{ flex: 1, gap: 5 }}>
        <Text kind="strong" numberOfLines={1}>
          {[service.form_name, service.partner_name]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        {places.length > 0 && (
          <Text numberOfLines={2}>
            {places.map(({ key }) => service.values[key]).join(" → ")}
          </Text>
        )}
        {(plate || others.length > 0) && (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 8,
            }}
          >
            {plate && <Plate>{String(service.values[plate.key])}</Plate>}
            {others.map(({ key, type }) => (
              <Text key={key} kind="small" tone="muted" numberOfLines={1}>
                {text(key, type === "number" || type === "money")}
              </Text>
            ))}
          </View>
        )}
      </View>
      <View style={{ alignItems: "flex-end", gap: 6 }}>
        <Marker on={service.status === "billed"}>
          <Text
            kind="figure"
            style={[
              {
                fontSize: 19,
                color: service.status === "billed" ? theme.onMarker : theme.ink,
                textDecorationLine: isCancelled ? "line-through" : "none",
              },
              aligned,
            ]}
          >
            {money(service.total)}
          </Text>
        </Marker>
        <StatusMark status={service.status} />
      </View>
    </Pressable>
  );
}

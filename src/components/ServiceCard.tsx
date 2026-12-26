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
  const hasDetails = shown.length > 0;
  const isCancelled = service.status === "cancelled";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${service.form_name}, ${service.partner_name}, ${money(service.total)}, ${t(`status.${service.status}`)}`}
      onPress={onPress}
      style={({ pressed }) => ({
        padding: 14,
        gap: 10,
        borderRadius: RADIUS.panel,
        borderWidth: 1,
        borderColor: theme.edge,
        backgroundColor: pressed ? theme.sunken : theme.surface,
        opacity: isCancelled ? 0.65 : 1,
      })}
    >
      {/* What it is, and how much. The rest is below the line */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.accentSoft,
          }}
        >
          <Icon
            name={(form?.icon ?? "clipboard") as IconName}
            size={18}
            color={theme.accent}
          />
        </View>
        <Text kind="strong" numberOfLines={1} style={{ flex: 1 }}>
          {[service.form_name, service.partner_name]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <View>
          <Marker on={service.status === "billed"}>
            <Text
              kind="figure"
              style={[
                {
                  fontSize: 19,
                  color:
                    service.status === "billed" ? theme.onMarker : theme.ink,
                  textDecorationLine: isCancelled ? "line-through" : "none",
                },
                aligned,
              ]}
            >
              {money(service.total)}
            </Text>
          </Marker>
        </View>
      </View>
      <View style={{ height: 1, backgroundColor: theme.edge }} />
      <View style={{ flexDirection: "row", gap: 12 }}>
        {hasDetails && (
          <View style={{ flex: 1, gap: 6 }}>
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
                  columnGap: 10,
                  rowGap: 6,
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
        )}
        <View
          style={{
            minHeight: 22,
            justifyContent: "center",
            alignSelf: "flex-start",
          }}
        >
          <StatusMark status={service.status} />
        </View>
      </View>
    </Pressable>
  );
}

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useChange, useTeam } from "@/lib/data";
import { RADIUS, useTheme } from "@/lib/theme";
import type { Service } from "@/lib/types";
import { Failed } from "./Toasts";
import { Button, Icon, Sheet, Text, Toggle } from "./ui";

/**
 * Lets someone of the staff see a service that they didn't write. It isn't there when
 * everyone of the company already sees all of them.
 */
export function WhoSees({ service }: { service: Service }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const people = useTeam().data?.people ?? [];
  const staff = people.filter(
    ({ role, id }) => role === "staff" && id !== service.created_by
  );
  const [chosen, setChosen] = useState<number[]>([]);
  const share = useChange<number[], Service>((ids) => [
    `services/${service.id}/shares`,
    { method: "PUT", body: { people: ids } },
  ]);
  if (!staff.length) return null;
  const names = staff
    .filter(({ id }) => service.shared_with?.includes(id))
    .map(({ name }) => name);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("share.who")}: ${names.join(", ") || t("share.whoText")}`}
        onPress={() => {
          setChosen(service.shared_with ?? []);
          setOpen(true);
        }}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 14,
          borderRadius: RADIUS.panel,
          borderWidth: 1,
          borderColor: theme.edge,
          backgroundColor: pressed ? theme.sunken : theme.surface,
        })}
      >
        <Icon name="users" size={18} color={theme.accent} />
        <View style={{ flex: 1 }}>
          <Text kind="strong">{t("share.who")}</Text>
          <Text kind="small" tone="muted">
            {names.length ? names.join(", ") : t("share.whoText")}
          </Text>
        </View>
        <Icon name="chevron-right" color={theme.muted} />
      </Pressable>
      <Sheet
        open={open}
        title={t("share.who")}
        onClose={() => setOpen(false)}
        footer={
          <Button
            kind="main"
            roomy
            label={t("common.save")}
            busy={share.isPending}
            onPress={() =>
              share.mutate(chosen, { onSuccess: () => setOpen(false) })
            }
          />
        }
      >
        <Text tone="muted">{t("share.text")}</Text>
        {staff.map(({ id, name, email }) => (
          <Toggle
            key={id}
            label={name}
            hint={email}
            value={chosen.includes(id)}
            onChange={(on) =>
              setChosen(
                on ? [...chosen, id] : chosen.filter((other) => other !== id)
              )
            }
          />
        ))}
        <Failed error={share.error} />
      </Sheet>
    </>
  );
}

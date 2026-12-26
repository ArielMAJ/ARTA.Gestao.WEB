import { Redirect, router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { SkeletonList } from "@/components/Marks";
import { Failed } from "@/components/Toasts";
import {
  Button,
  Fetched,
  Icon,
  type IconName,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { useArchive, useForms } from "@/lib/data";
import { useTheme } from "@/lib/theme";

/** The types of service of the company, each with its fields and its price. */
export default function Forms() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { seesSettings, isAdmin } = useRights();
  const forms = useForms();
  const archive = useArchive("forms");
  if (!seesSettings) return <Redirect href="/settings" />;
  return (
    <Screen
      title={t("settings.areas.forms")}
      tip={{ title: t("settings.areas.forms"), text: t("settings.formsText") }}
      main={
        isAdmin
          ? {
              icon: "plus",
              label: t("forms.add"),
              onPress: () => router.navigate("/settings/forms/new"),
            }
          : undefined
      }
    >
      <Failed error={archive.error} />
      <Fetched query={forms} placeholder={<SkeletonList rows={3} />}>
        {(all) => (
          <Panel style={{ gap: 0, paddingVertical: 4 }}>
            {all.map((form, index) => (
              <Row
                key={form.id}
                style={{
                  borderTopWidth: index ? 1 : 0,
                  borderColor: theme.edge,
                  opacity: form.archived ? 0.6 : 1,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.navigate(`/settings/forms/${form.id}`)}
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    minHeight: 60,
                  }}
                >
                  <Icon
                    name={form.icon as IconName}
                    size={20}
                    color={theme.accent}
                  />
                  <View style={{ flex: 1 }}>
                    <Text kind="strong">{form.name}</Text>
                    <Text kind="small" tone="muted">
                      {t("forms.fieldCount", {
                        count: form.fields.filter(({ archived }) => !archived)
                          .length,
                      })}
                    </Text>
                  </View>
                  <Icon name="chevron-right" color={theme.muted} />
                </Pressable>
                {isAdmin && (
                  <Button
                    iconOnly
                    icon={form.archived ? "rotate-ccw" : "archive"}
                    label={t(
                      form.archived ? "common.unarchive" : "common.archive"
                    )}
                    onPress={() =>
                      archive.mutate({ id: form.id, archived: !form.archived })
                    }
                  />
                )}
              </Row>
            ))}
          </Panel>
        )}
      </Fetched>
    </Screen>
  );
}

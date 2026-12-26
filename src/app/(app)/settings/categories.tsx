import { Redirect } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { AskAi } from "@/components/AdjustWithAi";
import { SkeletonList } from "@/components/Marks";
import { Failed } from "@/components/Toasts";
import {
  Button,
  Fetched,
  Field,
  Icon,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { useSaveSettings, useSettings } from "@/lib/data";
import { useTheme } from "@/lib/theme";
import type { Settings } from "@/lib/types";
import { keyFrom } from "@/lib/values";

/** What each expense is about. */
export default function Categories() {
  const { t } = useTranslation();
  const { seesSettings, isAdmin } = useRights();
  const settings = useSettings(seesSettings);
  if (!seesSettings) return <Redirect href="/settings" />;
  return (
    <Screen
      narrow="form"
      title={t("settings.areas.categories")}
      actions={isAdmin && <AskAi isShort about="categories" />}
    >
      <Fetched
        query={settings}
        placeholder={<SkeletonList rows={1} height={150} />}
      >
        {(data) => <CategoriesPanel settings={data} />}
      </Fetched>
    </Screen>
  );
}

function CategoriesPanel({ settings }: { settings: Settings }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isAdmin } = useRights();
  const [label, setLabel] = useState("");
  const save = useSaveSettings();
  const shown = settings.categories.filter(({ archived }) => !archived);
  const change = (categories: Settings["categories"]) =>
    save.mutate({ ...settings, categories });
  const add = () => {
    const name = label.trim();
    if (!name) return;
    const old = settings.categories.find((one) => one.label === name);
    change(
      old
        ? settings.categories.map((one) =>
            one === old ? { ...one, archived: false } : one
          )
        : [
            ...settings.categories,
            {
              key: keyFrom(
                name,
                settings.categories.map(({ key }) => key)
              ),
              label: name,
              archived: false,
            },
          ]
    );
    setLabel("");
  };
  return (
    <Panel>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {shown.map((category) => (
          <View
            key={category.key}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              minHeight: 38,
              paddingLeft: 12,
              paddingRight: isAdmin ? 2 : 12,
              borderRadius: 19,
              backgroundColor: theme.sunken,
            }}
          >
            <Text>{category.label}</Text>
            {isAdmin && shown.length > 1 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("settings.removeCategory", {
                  name: category.label,
                })}
                disabled={save.isPending}
                onPress={() =>
                  change(
                    settings.categories.map((one) =>
                      one === category ? { ...one, archived: true } : one
                    )
                  )
                }
                style={{
                  width: 34,
                  height: 34,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="x" size={15} color={theme.muted} />
              </Pressable>
            )}
          </View>
        ))}
      </View>
      <Failed error={save.error} />
      {isAdmin && (
        <Row style={{ alignItems: "flex-end" }}>
          <View style={{ flex: 1 }}>
            <Field
              name={t("settings.newCategory")}
              placeholder={t("settings.newCategory")}
              value={label}
              maxLength={40}
              onChangeText={setLabel}
              onSubmitEditing={add}
            />
          </View>
          <Button
            icon="plus"
            label={t("common.add")}
            busy={save.isPending}
            onPress={add}
          />
        </Row>
      )}
    </Panel>
  );
}

import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
  useForms,
  useSaveForm,
  useSavePartner,
  useSaveSettings,
  useSettings,
} from "@/lib/data";
import { money, number } from "@/lib/money";
import { useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { Draft, SetupKind } from "@/lib/types";
import { keyFrom } from "@/lib/values";
import { Failed } from "./Toasts";
import { Button, Icon, type IconName, Panel, Row, Text } from "./ui";

const ICONS: Record<SetupKind, IconName> = {
  partner: "briefcase",
  category: "tag",
  form: "clipboard",
  field: "edit-3",
};

export const isSetup = (draft: Draft): draft is Draft & { kind: SetupKind } =>
  draft.kind in ICONS;

/** Something that the AI understood as a change in how the company works. */
export function SetupCard({
  draft,
  onDone,
}: {
  draft: Draft & { kind: SetupKind };
  onDone: (how: "saved" | "left") => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { kind, fields } = draft;
  const forms = useForms().data ?? [];
  const settings = useSettings(kind === "category").data;
  const savePartner = useSavePartner(fields.id);
  const saveForm = useSaveForm(fields.id);
  const saveSettings = useSaveSettings();
  const all = [savePartner, saveForm, saveSettings];

  const rates = Object.entries(fields.rates ?? {}).flatMap(([id, prices]) => {
    const form = forms.find((one) => one.id === id);
    const found = (form?.fields ?? [])
      .filter(({ key }) => prices[key])
      .map(({ key, label, type }) =>
        [
          label,
          type === "money" ? money(prices[key]) : number(prices[key]),
        ].join(" ")
      );
    return found.length ? [`${form!.name}: ${found.join(", ")}`] : [];
  });
  const about =
    kind === "partner"
      ? [fields.contact, ...rates]
      : kind === "form"
        ? [fields.form?.fields.map(({ label }) => label).join(", ")]
        : kind === "field"
          ? [fields.new?.join(", ")]
          : [];
  const name = fields.label ?? fields.form?.name ?? fields.name ?? "";

  const save = () => {
    const done = {
      onSuccess: () => {
        toast.show(t("setup.saved", { name }), "info");
        onDone("saved");
      },
    };
    if (kind === "partner") {
      savePartner.mutate(
        {
          name,
          contact: fields.contact ?? "",
          notes: fields.notes ?? "",
          rates: fields.rates ?? {},
        },
        done
      );
    } else if (kind === "category") {
      if (!settings) return;
      const key = keyFrom(
        name,
        settings.categories.map((one) => one.key)
      );
      const old = settings.categories.find(({ label }) => label === name);
      const categories = old
        ? settings.categories.map((one) =>
            one === old ? { ...one, archived: false } : one
          )
        : [...settings.categories, { key, label: name, archived: false }];
      saveSettings.mutate({ ...settings, categories }, done);
    } else if (fields.form) saveForm.mutate(fields.form, done);
  };
  return (
    <Panel>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Icon name={ICONS[kind]} size={20} color={theme.accent} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text kind="small" tone="muted">
            {t(
              fields.id && kind === "partner"
                ? "setup.partnerPrices"
                : `setup.${kind}`
            )}
          </Text>
          <Text kind="heading">{name}</Text>
          {about.filter(Boolean).map((line) => (
            <Text key={line}>{line}</Text>
          ))}
        </View>
      </View>
      {all.map(({ error }, index) => (
        <Failed key={index} error={error} />
      ))}
      <Row wrap style={{ justifyContent: "flex-end" }}>
        <Button label={t("capture.leaveOut")} onPress={() => onDone("left")} />
        <Button
          kind="main"
          icon="check"
          label={t("common.save")}
          disabled={kind === "category" && !settings}
          busy={all.some(({ isPending }) => isPending)}
          onPress={save}
        />
      </Row>
    </Panel>
  );
}

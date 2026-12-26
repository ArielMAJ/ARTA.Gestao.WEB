import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useState } from "react";
import { Pressable, View } from "react-native";
import type { Feature, FeatureRules } from "@/lib/types";
import { useChangeFeature, useFeatureChanges, useFeatures } from "@/lib/data";
import { dateAndTime } from "@/lib/dates";
import { rulesOf, whoHas } from "@/lib/features";
import { Reveal, Leaving } from "./motion";
import { useTheme } from "@/lib/theme";
import {
  Button,
  Choice,
  Fetched,
  Field,
  Icon,
  Label,
  NumberField,
  Panel,
  Row,
  Sheet,
  Text,
  Toggle,
} from "./ui";
import { Failed } from "./Toasts";

/** Where admins turn features on and off, and choose who has them. */
export function FeaturesPanel() {
  const { t } = useTranslation();
  const theme = useTheme();
  const features = useFeatures();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = features.data?.find(({ key }) => key === openKey);
  return (
    <Panel>
      <Label
        kind="heading"
        tip={{
          title: t("features.title"),
          text: t("features.tip"),
        }}
      >
        {t("features.title")}
      </Label>
      <Fetched query={features}>
        {(all) => (
          <View>
            {all.map((feature) => (
              <Pressable
                key={feature.key}
                accessibilityRole="button"
                accessibilityLabel={t("features.change", {
                  name: nameOf(feature),
                })}
                onPress={() => setOpenKey(feature.key)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 10,
                  borderTopWidth: 1,
                  borderColor: theme.edge,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text kind="strong">{nameOf(feature)}</Text>
                  <Text kind="small" tone="muted">
                    {whoHas(feature)}
                  </Text>
                </View>
                <Icon name="chevron-right" color={theme.muted} />
              </Pressable>
            ))}
          </View>
        )}
      </Fetched>
      <Leaving>
        {open && (
          <FeatureSheet
            key={open.key}
            feature={open}
            onClose={() => setOpenKey(null)}
          />
        )}
      </Leaving>
    </Panel>
  );
}

const nameOf = ({ key }: Feature): string => i18n.t(`features.names.${key}`);

const ROLLOUTS = [
  ["everyone", "features.everyone"],
  ["percentage", "features.percentage"],
  ["users", "features.chosen"],
] as const;

function FeatureSheet({
  feature,
  onClose,
}: {
  feature: Feature;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const saved = rulesOf(feature);
  const [rules, setRules] = useState(saved);
  const change = useChangeFeature();
  const set = (next: Partial<FeatureRules>) => setRules({ ...rules, ...next });
  return (
    <Sheet
      open
      title={nameOf(feature)}
      onClose={onClose}
      footer={
        <>
          <Failed error={change.error} />
          <Row style={{ justifyContent: "flex-end" }}>
            <Text tone="muted" kind="small" style={{ flex: 1 }}>
              {whoHas(rules)}
            </Text>
            <Button
              kind="main"
              label={t("common.save")}
              disabled={JSON.stringify(rules) === JSON.stringify(saved)}
              busy={change.isPending}
              onPress={() =>
                change.mutate(
                  { key: feature.key, rules },
                  { onSuccess: onClose }
                )
              }
            />
          </Row>
        </>
      }
    >
      <Text tone="muted">{t(`features.descriptions.${feature.key}`)}</Text>
      <Toggle
        label={t("features.turnedOn")}
        tip={{
          title: t("features.turnedOn"),
          text: t("features.turnedOnHint"),
        }}
        value={rules.enabled}
        onChange={(enabled) => set({ enabled })}
      />
      <Choice<FeatureRules["rollout"]>
        label={t("features.whoHasIt")}
        tip={{
          title: t("features.whoHasIt"),
          text: t("features.whoHasItTip"),
        }}
        options={ROLLOUTS.map(([value, label]) => ({
          value,
          label: t(label),
        }))}
        value={rules.rollout}
        onChange={(rollout) => set({ rollout })}
      />
      <Reveal open={rules.rollout === "percentage"} gap={12}>
        <NumberField
          label={t("features.share")}
          tip={{
            title: t("features.share"),
            text: t("features.shareTip"),
          }}
          value={rules.percentage}
          onChange={(percentage) => set({ percentage })}
          max={100}
          step={5}
        />
      </Reveal>
      <Reveal open={rules.rollout !== "everyone"} gap={12}>
        <PeopleList
          label={t("features.always")}
          emails={rules.users}
          others={rules.excluded_users}
          onChange={(users) => set({ users })}
        />
      </Reveal>
      <PeopleList
        label={t("features.never")}
        emails={rules.excluded_users}
        // The ones of the other list may be hidden, and are kept for later
        others={rules.users}
        onChange={(excluded_users) => set({ excluded_users })}
      />
      <History feature={feature} />
    </Sheet>
  );
}

/** Emails, also of who has no account yet. */
function PeopleList({
  label,
  emails,
  others,
  onChange,
}: {
  label: string;
  emails: string[];
  others: string[];
  onChange: (emails: string[]) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [text, setText] = useState("");
  const typed = text.trim().toLowerCase();
  const taken = [...emails, ...others];
  const add = (email: string) => {
    onChange([...emails, email].sort());
    setText("");
  };
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed);
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <Field
            label={label}
            placeholder={t("features.nameOrEmail")}
            autoCapitalize="none"
            autoCorrect={false}
            value={text}
            onChangeText={setText}
          />
        </View>
        {isEmail && !taken.includes(typed) && (
          <Button
            icon="plus"
            label={t("common.add")}
            onPress={() => add(typed)}
          />
        )}
      </Row>
      {isEmail && others.includes(typed) && (
        <Text kind="small" tone="muted">
          {t("features.inOther")}
        </Text>
      )}
      {emails.map((email) => (
        <Row
          key={email}
          style={{ borderTopWidth: 1, borderColor: theme.edge, paddingTop: 4 }}
        >
          <Text style={{ flex: 1 }} numberOfLines={1}>
            {email}
          </Text>
          <Button
            iconOnly
            icon="x"
            label={t("features.removeOne", { email })}
            onPress={() => onChange(emails.filter((other) => other !== email))}
          />
        </Row>
      ))}
    </View>
  );
}

function History({ feature }: { feature: Feature }) {
  const { t } = useTranslation();
  const changes = useFeatureChanges(feature.key);
  return (
    <>
      <Text kind="heading">{t("features.lastChanges")}</Text>
      <Fetched query={changes}>
        {(all) =>
          all.length ? (
            <View style={{ gap: 4 }}>
              {all.slice(0, 5).map((change) => (
                <Text key={change.changed_at} kind="small">
                  {t("features.changeText", {
                    what: whoHas(change),
                    who: change.changed_by,
                    date: dateAndTime(change.changed_at!),
                  })}
                </Text>
              ))}
            </View>
          ) : (
            <Text tone="muted">{t("features.neverChanged")}</Text>
          )
        }
      </Fetched>
    </>
  );
}

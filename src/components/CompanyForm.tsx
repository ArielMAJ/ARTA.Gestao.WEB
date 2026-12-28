import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { sayError } from "@/lib/api";
import { COLOR_NAMES, type Color, THEMES } from "@/lib/colors";
import { useCompanies, wordsOf } from "@/lib/company";
import { CURRENCIES, detectCurrency } from "@/lib/currencies";
import { usePlans } from "@/lib/data";
import { fromBrowser } from "@/lib/from-browser";
import { showFirstProblem } from "@/lib/in-sight";
import { inviteCode } from "@/lib/invite-code";
import { useFeature, useMe } from "@/lib/me";
import { isFree } from "@/lib/plans";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import type { Company, Kind } from "@/lib/types";
import { RadioCard } from "./PlanParts";
import { Reveal } from "./motion";
import { Label, Button, Field, Icon, Notice, Select, Text } from "./ui";
import { Failed } from "./Toasts";

/** The app takes the color of the company. */
export function ColorPicker({
  kind,
  value,
  onChange,
}: {
  kind: Kind;
  value: string;
  onChange: (color: Color) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  // The same width and height, in whole pixels, so that they are circles in any browser
  const cell = Math.floor(Math.min(width / 8, 46));
  const size = cell - 4;
  return (
    <View style={{ gap: 6 }}>
      <Text kind="strong">{t("company.color", wordsOf(kind))}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("company.color", wordsOf(kind))}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={{ gap: 4 }}
      >
        {/* Two lines of eight, on any screen. On a phone the circles get smaller */}
        {cell > 4 &&
          [0, 8].map((start) => (
            <View key={start} style={{ flexDirection: "row" }}>
              {COLOR_NAMES.slice(start, start + 8).map((color) => {
                const isChosen = value === color;
                const inner = isChosen ? size - 8 : size;
                return (
                  <Pressable
                    key={color}
                    accessibilityRole="radio"
                    accessibilityLabel={t(`colors.${color}`)}
                    aria-checked={isChosen}
                    onPress={() => onChange(color)}
                    // All the room is pressed, also around the circle
                    style={{
                      width: cell,
                      height: Math.max(cell, 44),
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {/* A ring around the chosen one, with some room between them */}
                    <View
                      style={{
                        width: size,
                        height: size,
                        borderRadius: size / 2,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: isChosen ? 2 : 0,
                        borderColor: theme.ink,
                      }}
                    >
                      <View
                        style={{
                          width: inner,
                          height: inner,
                          borderRadius: inner / 2,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: THEMES.light[color].fill,
                        }}
                      >
                        {isChosen && (
                          <Icon name="check" size={16} color={theme.onFill} />
                        )}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
      </View>
    </View>
  );
}

/** For the prices. Guessed from where the device is, and easy to change. */
export function CurrencySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (currency: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const options = useMemo(() => {
    const names = new Intl.DisplayNames([i18n.language], { type: "currency" });
    return CURRENCIES.map((one) => ({
      value: one,
      label: `${names.of(one)} (${one})`,
    })).sort((one, other) =>
      one.label.localeCompare(other.label, i18n.language)
    );
  }, [i18n.language]);
  return (
    <Select
      label={t("company.currency")}
      options={options}
      search={{
        label: t("company.searchCurrency"),
        none: t("company.noCurrency"),
      }}
      value={value}
      onChange={onChange}
    />
  );
}

/** It only changes the words and the plan that is suggested. */
export function KindChoice({
  value,
  free,
  onChange,
}: {
  value: Kind;
  /** The ones that don't need a plan, when it isn't all of them */
  free?: Kind[];
  onChange: (kind: Kind) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 8 }}>
      <Text kind="strong">{t("company.use")}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("company.use")}
        style={{ gap: 8 }}
      >
        {(["personal", "company"] as const).map((one) => (
          <RadioCard
            key={one}
            title={t(`company.kinds.${one}`)}
            text={t(`company.kinds.${one}Text`)}
            tag={
              free &&
              t(free.includes(one) ? "company.free" : "company.withPlan")
            }
            isChosen={value === one}
            onPress={() => onChange(one)}
          />
        ))}
      </View>
    </View>
  );
}

/** Of any country, as it is written there. */
export function TaxIdField({
  kind,
  value,
  onChange,
}: {
  kind?: Kind;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Field
      label={t("company.taxId")}
      tip={{
        title: t("company.taxIdTitle"),
        text: t("company.taxIdHint", wordsOf(kind)),
      }}
      autoCapitalize="characters"
      autoCorrect={false}
      value={value}
      maxLength={40}
      onChangeText={onChange}
    />
  );
}

const BOTH: Kind[] = ["personal", "company"];
const TEMPLATES = ["towing", "general"] as const;
/** The names that the API gives to the ones of the template of towing */
const TOWING = ["Guincho", "Táxi", "Socorro e resgate"] as const;
const TYPES = [...TOWING, "other"] as const;
type FirstType = (typeof TYPES)[number];
const TYPE_TEXTS = {
  Guincho: "towing",
  Táxi: "taxi",
  "Socorro e resgate": "rescue",
  other: "otherText",
} as const satisfies Record<FirstType, string>;

/** A new company, or the space of one person. */
export function CompanyForm() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { request } = useSession();
  const { open } = useCompanies();
  const queries = useQueryClient();
  const person = useMe().data?.name ?? "";
  const [kind, setKind] = useState<Kind>("company");
  // Each person has one of each for free, and the next ones begin with a plan
  const freeKinds = useMe().data?.free_kinds ?? BOTH;
  const needsPlan = !freeKinds.includes(kind);
  const words = wordsOf(kind);
  const [taxId, setTaxId] = useState("");
  /** Null until someone writes it */
  const [written, setName] = useState<string | null>(null);
  const name = written ?? (kind === "personal" ? person : "");
  const [color, setColor] = useState<Color>("blue");
  const [currency, setCurrency] = useState<string>(() =>
    detectCurrency(getLocales().map(({ regionCode }) => regionCode))
  );
  const [template, setTemplate] =
    useState<(typeof TEMPLATES)[number]>("towing");
  const [shows, setShows] = useState(false);
  // With a plan that has fewer types than the suggestion, one of them is chosen
  const hasPlans = useFeature("plans");
  const free = usePlans(hasPlans).data?.plans.find(isFree)?.limits.forms ?? 0;
  const isFew = !needsPlan && free > 0 && free < TOWING.length;
  const [first, setFirst] = useState<FirstType>("Guincho");
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (hasPlans) void inviteCode.read().then(setCode);
  }, [hasPlans]);
  const create = useMutation({
    mutationFn: async () =>
      request<Company>("/companies", {
        body: {
          ...(hasPlans && (await fromBrowser())),
          kind,
          ...(needsPlan && { with_plan: true }),
          tax_id: taxId.trim(),
          name: name.trim(),
          color,
          currency,
          template: isFew
            ? first === "other"
              ? "general"
              : "towing"
            : template,
          ...(isFew && first !== "other" && { first_form: first }),
          ...(code && { invite_code: code }),
        },
      }),
    onSuccess: async ({ id, plan_state }) => {
      void inviteCode.clear();
      await queries.invalidateQueries({ queryKey: ["me"] });
      open(id);
      router.replace((plan_state === "unpaid" ? "/plans" : "/") as "/");
    },
    // The free one may have been used since the page opened
    onError: () => queries.invalidateQueries({ queryKey: ["me"] }),
  });
  return (
    <View style={{ gap: 16 }}>
      <KindChoice
        value={kind}
        free={freeKinds.length < BOTH.length ? freeKinds : undefined}
        onChange={setKind}
      />
      <Reveal open={needsPlan} gap={16}>
        <Notice tone="accent">{t("company.needsPlan", words)}</Notice>
      </Reveal>
      <Field
        label={t("company.name", words)}
        tip={{ title: t("company.name", words), text: t("company.nameHint") }}
        value={name}
        maxLength={120}
        error={
          shows && name.trim().length < 2 ? sayError("MISSING") : undefined
        }
        onChangeText={setName}
      />
      <TaxIdField kind={kind} value={taxId} onChange={setTaxId} />
      <ColorPicker kind={kind} value={color} onChange={setColor} />
      <CurrencySelect value={currency} onChange={setCurrency} />
      {isFew ? (
        <View style={{ gap: 8 }}>
          <Label
            kind="strong"
            tip={{
              title: t("company.beginWith"),
              text: t("company.beginHint"),
            }}
          >
            {t("plans.firstType.title")}
          </Label>
          <Text kind="small" tone="muted">
            {t("plans.firstType.text", { count: free })}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t("plans.firstType.title")}
            style={{ gap: 8 }}
          >
            {TYPES.map((one) => (
              <RadioCard
                key={one}
                title={one === "other" ? t("plans.firstType.other") : one}
                text={t(`plans.firstType.${TYPE_TEXTS[one]}`)}
                isChosen={first === one}
                onPress={() => setFirst(one)}
              />
            ))}
          </View>
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Label
            kind="strong"
            tip={{
              title: t("company.beginWith"),
              text: t("company.beginHint"),
            }}
          >
            {t("company.beginWith")}
          </Label>
          {TEMPLATES.map((one) => (
            <Pressable
              key={one}
              accessibilityRole="radio"
              aria-checked={template === one}
              onPress={() => setTemplate(one)}
              style={{
                flexDirection: "row",
                gap: 12,
                padding: 12,
                borderRadius: 10,
                borderWidth: 2,
                borderColor: template === one ? theme.fill : theme.edge,
                backgroundColor:
                  template === one ? theme.accentSoft : theme.surface,
              }}
            >
              <Icon name={one === "towing" ? "truck" : "tool"} size={20} />
              <View style={{ flex: 1 }}>
                <Text kind="strong">{t(`templates.${one}`)}</Text>
                <Text kind="small" tone="muted">
                  {t(`templates.${one}Text`)}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
      {code && (
        <Text kind="small" tone="accent">
          {t("referrals.applied")}
        </Text>
      )}
      <Failed error={create.error} />
      <Button
        kind="main"
        roomy
        label={t(needsPlan ? "company.choosePlan" : "company.create", words)}
        busy={create.isPending}
        onPress={() => {
          setShows(true);
          if (name.trim().length >= 2) create.mutate();
          else showFirstProblem();
        }}
      />
    </View>
  );
}

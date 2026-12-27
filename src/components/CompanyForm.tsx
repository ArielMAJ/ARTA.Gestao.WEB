import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { sayError } from "@/lib/api";
import { cleanCnpj, isCnpj, showCnpj } from "@/lib/cnpj";
import { COLOR_NAMES, type Color, THEMES } from "@/lib/colors";
import { useCompanies } from "@/lib/company";
import { CURRENCIES, detectCurrency } from "@/lib/currencies";
import { usePlans } from "@/lib/data";
import { showFirstProblem } from "@/lib/in-sight";
import { inviteCode } from "@/lib/invite-code";
import { useFeature } from "@/lib/me";
import { isFree } from "@/lib/plans";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import type { Company } from "@/lib/types";
import { RadioCard } from "./PlanParts";
import { Label, Button, Field, Icon, Select, Text } from "./ui";
import { Failed } from "./Toasts";

/** The app takes the color of the company. */
export function ColorPicker({
  value,
  onChange,
}: {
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
      <Text kind="strong">{t("company.color")}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("company.color")}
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
  const names = new Intl.DisplayNames([i18n.language], { type: "currency" });
  return (
    <Select
      label={t("company.currency")}
      options={CURRENCIES.map((one) => ({
        value: one as string,
        label: `${names.of(one)} (${one})`,
      }))}
      value={value}
      onChange={onChange}
    />
  );
}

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

/** A new company, from its CNPJ. */
export function CompanyForm() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { request } = useSession();
  const { open } = useCompanies();
  const queries = useQueryClient();
  const [cnpj, setCnpj] = useState("");
  const [name, setName] = useState("");
  const [color, setColor] = useState<Color>("blue");
  const [currency, setCurrency] = useState<string>(() => detectCurrency());
  const [template, setTemplate] =
    useState<(typeof TEMPLATES)[number]>("towing");
  const [shows, setShows] = useState(false);
  // With a plan that has fewer types than the suggestion, one of them is chosen
  const hasPlans = useFeature("plans");
  const free = usePlans(hasPlans).data?.plans.find(isFree)?.limits.forms ?? 0;
  const isFew = free > 0 && free < TOWING.length;
  const [first, setFirst] = useState<FirstType>("Guincho");
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (hasPlans) void inviteCode.read().then(setCode);
  }, [hasPlans]);
  const isWhole = cleanCnpj(cnpj).length === 14;
  const isRight = isCnpj(cnpj);
  const create = useMutation({
    mutationFn: () =>
      request<Company>("/companies", {
        body: {
          cnpj: cleanCnpj(cnpj),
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
    onSuccess: async ({ id }) => {
      void inviteCode.clear();
      await queries.invalidateQueries({ queryKey: ["me"] });
      open(id);
      router.replace("/");
    },
  });
  return (
    <View style={{ gap: 16 }}>
      <Field
        label={t("company.cnpj")}
        placeholder="00.000.000/0000-00"
        autoCapitalize="characters"
        autoCorrect={false}
        value={showCnpj(cnpj)}
        onChangeText={setCnpj}
        error={
          !isRight && (isWhole || shows)
            ? sayError(cnpj ? "BAD_CNPJ" : "MISSING")
            : undefined
        }
      />
      <Field
        label={t("company.name")}
        tip={{ title: t("company.name"), text: t("company.nameHint") }}
        value={name}
        maxLength={120}
        error={
          shows && name.trim().length < 2 ? sayError("MISSING") : undefined
        }
        onChangeText={setName}
      />
      <ColorPicker value={color} onChange={setColor} />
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
        label={t("company.create")}
        busy={create.isPending}
        onPress={() => {
          setShows(true);
          if (isRight && name.trim().length >= 2) create.mutate();
          else showFirstProblem();
        }}
      />
    </View>
  );
}

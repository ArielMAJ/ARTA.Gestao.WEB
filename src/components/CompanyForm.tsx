import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { sayError } from "@/lib/api";
import { cleanCnpj, isCnpj, showCnpj } from "@/lib/cnpj";
import { COLOR_NAMES, type Color, THEMES } from "@/lib/colors";
import { useCompanies } from "@/lib/company";
import { CURRENCIES, detectCurrency } from "@/lib/currencies";
import { showFirstProblem } from "@/lib/in-sight";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import type { Company } from "@/lib/types";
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
          template,
        },
      }),
    onSuccess: async ({ id }) => {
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
      <View style={{ gap: 6 }}>
        <Label
          kind="strong"
          tip={{ title: t("company.beginWith"), text: t("company.beginHint") }}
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

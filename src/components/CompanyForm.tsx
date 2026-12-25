import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { sayError } from "@/lib/api";
import { cleanCnpj, isCnpj, showCnpj } from "@/lib/cnpj";
import { COLOR_NAMES, type Color, THEMES } from "@/lib/colors";
import { useCompanies } from "@/lib/company";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import type { Company } from "@/lib/types";
import { Button, Field, Icon, Text } from "./ui";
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
  return (
    <View style={{ gap: 6 }}>
      <Text kind="strong">{t("company.color")}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("company.color")}
        style={{ gap: 4, maxWidth: 8 * 46 }}
      >
        {/* Two lines of eight, on any screen. On a phone the circles get smaller */}
        {[0, 8].map((start) => (
          <View key={start} style={{ flexDirection: "row" }}>
            {COLOR_NAMES.slice(start, start + 8).map((color) => (
              <Pressable
                key={color}
                accessibilityRole="radio"
                accessibilityLabel={t(`colors.${color}`)}
                aria-checked={value === color}
                onPress={() => onChange(color)}
                // All the room is pressed, also around the circle
                style={{ flex: 1, height: 44, justifyContent: "center" }}
              >
                <View
                  style={{
                    aspectRatio: 1,
                    marginHorizontal: 3,
                    borderRadius: 22,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: THEMES.light[color].fill,
                    borderWidth: 3,
                    borderColor: value === color ? theme.ink : "transparent",
                  }}
                >
                  {value === color && (
                    <Icon name="check" size={18} color={theme.onFill} />
                  )}
                </View>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </View>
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
  const [template, setTemplate] =
    useState<(typeof TEMPLATES)[number]>("towing");
  const isWhole = cleanCnpj(cnpj).length === 14;
  const isRight = isCnpj(cnpj);
  const create = useMutation({
    mutationFn: () =>
      request<Company>("/companies", {
        body: { cnpj: cleanCnpj(cnpj), name: name.trim(), color, template },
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
        error={isWhole && !isRight ? sayError("BAD_CNPJ") : undefined}
      />
      <Field
        label={t("company.name")}
        hint={t("company.nameHint")}
        value={name}
        maxLength={120}
        onChangeText={setName}
      />
      <ColorPicker value={color} onChange={setColor} />
      <View style={{ gap: 6 }}>
        <Text kind="strong">{t("company.beginWith")}</Text>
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
        <Text kind="small" tone="muted">
          {t("company.beginHint")}
        </Text>
      </View>
      <Failed error={create.error} />
      <Button
        kind="main"
        roomy
        label={t("company.create")}
        disabled={!isRight || name.trim().length < 2}
        busy={create.isPending}
        onPress={() => create.mutate()}
      />
    </View>
  );
}

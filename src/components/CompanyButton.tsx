import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useCompanies } from "@/lib/company";
import { useMe } from "@/lib/me";
import { RADIUS, useTheme } from "@/lib/theme";
import type { Company } from "@/lib/types";
import { DeletedCompanies } from "./DeletedCompanies";
import { DiscardCompany } from "./DiscardCompany";
import { CompanyMark } from "./Marks";
import { Button, Icon, Row, Sheet, Text } from "./ui";

/** The company that is open. With more than one, pressing it changes to another. */
export function CompanyButton({
  onSide,
  isSmall,
}: {
  onSide?: boolean;
  /** Only its mark */
  isSmall?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { company, open } = useCompanies();
  const mine = useMe().data?.companies ?? [];
  const [choosing, setChoosing] = useState(false);
  if (!company) return null;
  const choose = (next: Company) => {
    setChoosing(false);
    open(next.id);
    router.navigate("/");
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("company.change", { name: company.name })}
        onPress={() => setChoosing(true)}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minHeight: 48,
          padding: 4,
          borderRadius: RADIUS.control,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <CompanyMark name={company.name} onSide={onSide} />
        {!isSmall && (
          <>
            <View style={{ flex: 1 }}>
              <Text
                kind="heading"
                numberOfLines={2}
                style={{
                  fontSize: 17,
                  lineHeight: 20,
                  color: onSide ? theme.onSide : theme.ink,
                }}
              >
                {company.name}
              </Text>
              {company.role !== "admin" && (
                <Text
                  kind="small"
                  style={{ color: onSide ? theme.onSideQuiet : theme.muted }}
                >
                  {t(`roles.${company.role}`)}
                </Text>
              )}
            </View>
            <Icon
              name="chevron-down"
              color={onSide ? theme.onSideQuiet : theme.muted}
            />
          </>
        )}
      </Pressable>
      <Sheet
        open={choosing}
        title={t("company.mine")}
        onClose={() => setChoosing(false)}
        footer={
          <Button
            icon="plus"
            label={t("company.add")}
            onPress={() => {
              setChoosing(false);
              router.navigate("/new-company");
            }}
          />
        }
      >
        {mine.map((one) =>
          one.plan_state === "unpaid" ? (
            <Unpaid key={one.id} company={one} onFinish={() => choose(one)} />
          ) : (
            <Pressable
              key={one.id}
              accessibilityRole="button"
              onPress={() => choose(one)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 52,
              }}
            >
              <CompanyMark name={one.name} />
              <View style={{ flex: 1 }}>
                <Text kind="strong">{one.name}</Text>
                <Text kind="small" tone="muted">
                  {t(`roles.${one.role}`)}
                </Text>
              </View>
              {one.id === company.id && <Icon name="check" />}
            </Pressable>
          )
        )}
        <DeletedCompanies />
      </Sheet>
    </>
  );
}

/** It only opens after the payment. */
function Unpaid({
  company,
  onFinish,
}: {
  company: Company;
  onFinish: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: "row", gap: 12, paddingVertical: 4 }}>
      <CompanyMark name={company.name} />
      <View style={{ flex: 1, gap: 6 }}>
        <View>
          <Text kind="strong">{company.name}</Text>
          <Text kind="small" tone="late">
            {t("company.unpaid")}
          </Text>
        </View>
        <Row wrap gap={8}>
          <Button label={t("company.finish")} onPress={onFinish} />
          <DiscardCompany company={company} />
        </Row>
      </View>
    </View>
  );
}

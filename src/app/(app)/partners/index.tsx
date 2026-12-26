import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { AskAi } from "@/components/AdjustWithAi";
import { LongList } from "@/components/LongList";
import { SkeletonList } from "@/components/Marks";
import { Chip, Empty, Fetched, Icon, Row, Screen, Text } from "@/components/ui";
import { useRights } from "@/lib/company";
import { useForms, usePartners } from "@/lib/data";
import { useKeptList } from "@/lib/kept-list";
import { money, number } from "@/lib/money";
import { RADIUS, useTheme } from "@/lib/theme";
import type { Form, Partner } from "@/lib/types";

/** The prices of one partner in a line: "Guincho: R$ 200,00 · R$ 3,50". */
function pricesOf(partner: Partner, forms: Form[]): string[] {
  return forms.flatMap((form) => {
    const rates = partner.rates[form.id] ?? {};
    const prices = form.fields
      .filter(({ key, archived }) => rates[key] && !archived)
      .map(({ key, type, unit }) =>
        type === "money" ? money(rates[key]) : `${number(rates[key])} ${unit}`
      );
    return prices.length ? [`${form.name}: ${prices.join(" · ")}`] : [];
  });
}

export default function Partners() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { changesAll } = useRights();
  const partners = usePartners();
  const forms = useForms().data ?? [];
  const [{ showsOld }, choose, place] = useKeptList({ showsOld: false });
  const hasOld = partners.data?.some(({ archived_at }) => archived_at);
  return (
    <Screen
      title={t("settings.areas.partners")}
      tip={{
        title: t("settings.areas.partners"),
        text: t("partners.subtitle"),
      }}
      actions={changesAll && <AskAi isShort about="partners" />}
      main={
        changesAll
          ? {
              icon: "plus",
              label: t("partners.add"),
              onPress: () => router.navigate("/partners/new"),
            }
          : undefined
      }
    >
      {hasOld && (
        <Row>
          <Chip
            label={t("common.archived")}
            on={showsOld}
            onPress={() => choose({ showsOld: !showsOld })}
          />
        </Row>
      )}
      <Fetched query={partners} placeholder={<SkeletonList />}>
        {(all) => {
          const shown = all.filter(
            ({ archived_at }) => !!archived_at === showsOld
          );
          return shown.length ? (
            <LongList items={shown} place={place}>
              {(partner) => {
                const prices = pricesOf(partner, forms);
                return (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.navigate(`/partners/${partner.id}`)}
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
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text kind="heading">{partner.name}</Text>
                      {prices.length ? (
                        prices.map((line) => <Text key={line}>{line}</Text>)
                      ) : (
                        <Text tone="muted">{t("partners.noPrices")}</Text>
                      )}
                    </View>
                    <Icon name="chevron-right" color={theme.muted} />
                  </Pressable>
                );
              }}
            </LongList>
          ) : (
            <Empty
              title={t("partners.none")}
              message={t("partners.noneText")}
            />
          );
        }}
      </Fetched>
    </Screen>
  );
}

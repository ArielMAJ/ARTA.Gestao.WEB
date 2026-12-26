import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { AskAi } from "@/components/AdjustWithAi";
import { ColorPicker, CurrencySelect } from "@/components/CompanyForm";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import {
  Label,
  Button,
  Fetched,
  Field,
  Icon,
  type IconName,
  Panel,
  Row,
  Screen,
  Sheet,
  Text,
} from "@/components/ui";
import { cleanCnpj, showCnpj } from "@/lib/cnpj";
import { useCompanies, useCompany, useRights } from "@/lib/company";
import { useArchive, useForms, useSaveSettings, useSettings } from "@/lib/data";
import { useFollow } from "@/lib/follow";
import { useSession } from "@/lib/session";
import { useIsWide, useTheme } from "@/lib/theme";
import type { Company, Settings } from "@/lib/types";
import { keyFrom } from "@/lib/values";
import { Failed } from "@/components/Toasts";

/** Only for the admins of the company. */
export default function SettingsPage() {
  const { t } = useTranslation();
  const { seesSettings } = useRights();
  const wide = useIsWide();
  const settings = useSettings();
  if (!seesSettings) return <Redirect href="/" />;
  return (
    <Screen
      title={t("nav.settings")}
      tip={{ title: t("nav.settings"), text: t("settings.subtitle") }}
    >
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          alignItems: wide ? "flex-start" : "stretch",
          gap: 14,
        }}
      >
        <View style={{ flex: wide ? 1.2 : undefined, gap: 14 }}>
          <FormsPanel />
          <Fetched query={settings} placeholder={<SkeletonList height={150} />}>
            {(data) => (
              <>
                <VocabularyPanel settings={data} />
                <CategoriesPanel settings={data} />
              </>
            )}
          </Fetched>
        </View>
        <View style={{ flex: wide ? 1 : undefined, gap: 14 }}>
          <CompanyPanel />
          <Button
            icon="clock"
            label={t("history.open")}
            onPress={() => router.navigate("/history")}
          />
          <DeletePanel />
        </View>
      </View>
    </Screen>
  );
}

function FormsPanel() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isAdmin } = useRights();
  const forms = useForms();
  const archive = useArchive("forms");
  return (
    <Panel>
      <Row wrap>
        <Text kind="heading" style={{ flexGrow: 1 }}>
          {t("settings.forms")}
        </Text>
        {isAdmin && (
          <Button
            icon="plus"
            label={t("forms.add")}
            onPress={() => router.navigate("/settings/forms/new")}
          />
        )}
      </Row>
      <Text tone="muted">{t("settings.formsText")}</Text>
      <Failed error={archive.error} />
      <Fetched
        query={forms}
        placeholder={<SkeletonList rows={3} height={52} />}
      >
        {(all) => (
          <View>
            {all.map((form) => (
              <Row
                key={form.id}
                style={{
                  borderTopWidth: 1,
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
          </View>
        )}
      </Fetched>
    </Panel>
  );
}

/** How the company writes, which the AI reads before each photo. */
function VocabularyPanel({ settings }: { settings: Settings }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const [text, setText, settle] = useFollow(settings.vocabulary);
  const save = useSaveSettings();
  return (
    <Panel>
      <Row style={{ justifyContent: "space-between" }}>
        <Label
          kind="heading"
          tip={{
            title: t("settings.vocabulary"),
            text: t("settings.vocabularyText"),
          }}
        >
          {t("settings.vocabulary")}
        </Label>
        {isAdmin && (
          <AskAi
            isShort
            about="vocabulary"
            onSaved={() => settle()}
            hasUnsaved={text.trim() !== settings.vocabulary}
          />
        )}
      </Row>
      <Field
        name={t("settings.vocabulary")}
        multiline
        editable={isAdmin}
        value={text}
        maxLength={4000}
        onChangeText={setText}
        style={{ minHeight: 220, textAlignVertical: "top" }}
      />
      <Failed error={save.error} />
      <Reveal open={text.trim() !== settings.vocabulary} gap={12}>
        <Button
          kind="main"
          label={t("common.save")}
          busy={save.isPending}
          onPress={() =>
            save.mutate(
              { ...settings, vocabulary: text.trim() },
              { onSuccess: () => settle(text) }
            )
          }
        />
      </Reveal>
    </Panel>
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
      <Row style={{ justifyContent: "space-between" }}>
        <Text kind="heading">{t("settings.categories")}</Text>
        {isAdmin && <AskAi isShort about="categories" />}
      </Row>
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

function CompanyPanel() {
  const { t } = useTranslation();
  const company = useCompany();
  const { isAdmin } = useRights();
  const { request } = useSession();
  const queries = useQueryClient();
  const [page, setPage, settle] = useFollow({
    name: company.name,
    phone: company.phone,
    city: company.city,
    color: company.color,
    currency: company.currency,
  });
  const save = useMutation({
    mutationFn: (body: typeof page) =>
      request<Company>(`/companies/${company.id}`, { method: "PUT", body }),
    onSuccess: (_, sent) => {
      settle(sent);
      return queries.invalidateQueries({ queryKey: ["me"] });
    },
  });
  const isChanged = (
    ["name", "phone", "city", "color", "currency"] as const
  ).some((key) => page[key] !== company[key]);
  return (
    <Panel>
      <Row style={{ justifyContent: "space-between" }}>
        <Text kind="heading">{t("settings.company")}</Text>
        {isAdmin && (
          <AskAi
            isShort
            about="company"
            hasUnsaved={isChanged}
            onSaved={() => settle()}
          />
        )}
      </Row>
      <Text tone="muted">{`CNPJ ${showCnpj(company.cnpj)}`}</Text>
      <Field
        label={t("company.name")}
        tip={{ title: t("company.name"), text: t("company.nameHint") }}
        editable={isAdmin}
        value={page.name}
        maxLength={120}
        onChangeText={(name) => setPage({ ...page, name })}
      />
      <Field
        label={t("company.phone")}
        editable={isAdmin}
        keyboardType="phone-pad"
        value={page.phone}
        maxLength={30}
        onChangeText={(phone) => setPage({ ...page, phone })}
      />
      <Field
        label={t("company.city")}
        editable={isAdmin}
        value={page.city}
        maxLength={80}
        onChangeText={(city) => setPage({ ...page, city })}
      />
      {isAdmin && (
        <ColorPicker
          value={page.color}
          onChange={(color) => setPage({ ...page, color })}
        />
      )}
      {isAdmin && (
        <CurrencySelect
          value={page.currency}
          onChange={(currency) => setPage({ ...page, currency })}
        />
      )}
      <Failed error={save.error} />
      <Reveal open={isAdmin && isChanged} gap={12}>
        <Button
          kind="main"
          label={t("common.save")}
          disabled={page.name.trim().length < 2}
          busy={save.isPending}
          onPress={() => save.mutate(page)}
        />
      </Reveal>
    </Panel>
  );
}

function DeletePanel() {
  const { t } = useTranslation();
  const company = useCompany();
  const { isAdmin } = useRights();
  const { visit } = useCompanies();
  const { request } = useSession();
  const queries = useQueryClient();
  const [open, setOpen] = useState(false);
  const [cnpj, setCnpj] = useState("");
  const remove = useMutation({
    mutationFn: () =>
      request(`/companies/${company.id}/delete`, {
        body: { cnpj: cleanCnpj(cnpj) },
      }),
    onSuccess: () => {
      visit(null);
      return queries.invalidateQueries({ queryKey: ["me"] });
    },
  });
  if (!isAdmin) return null;
  return (
    <>
      <Button
        kind="danger"
        icon="trash-2"
        label={t("settings.delete")}
        onPress={() => setOpen(true)}
      />
      <Sheet
        open={open}
        title={t("settings.delete")}
        onClose={() => setOpen(false)}
        footer={
          <Button
            kind="danger"
            label={t("settings.delete")}
            disabled={cleanCnpj(cnpj) !== company.cnpj}
            busy={remove.isPending}
            onPress={() => remove.mutate()}
          />
        }
      >
        <Text>{t("settings.deleteText", { name: company.name })}</Text>
        <Field
          label={t("settings.writeCnpj", { cnpj: showCnpj(company.cnpj) })}
          autoCapitalize="characters"
          value={showCnpj(cnpj)}
          onChangeText={setCnpj}
        />
        <Failed error={remove.error} />
      </Sheet>
    </>
  );
}

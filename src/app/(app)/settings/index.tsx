import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { ColorPicker } from "@/components/CompanyForm";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import {
  Button,
  Fetched,
  Field,
  Icon,
  type IconName,
  Notice,
  Panel,
  Row,
  Screen,
  Sheet,
  Text,
} from "@/components/ui";
import { cleanCnpj, showCnpj } from "@/lib/cnpj";
import { useCompanies, useCompany, useRights } from "@/lib/company";
import {
  useArchive,
  useChange,
  useForms,
  useSettings,
  useVisitsOfPlatform,
} from "@/lib/data";
import { fullDay } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { useIsWide, useTheme } from "@/lib/theme";
import type { Company, Settings } from "@/lib/types";
import { keyFrom } from "@/lib/values";

/** Only for the admins of the company. */
export default function SettingsPage() {
  const { t } = useTranslation();
  const { seesSettings } = useRights();
  const wide = useIsWide();
  const settings = useSettings();
  if (!seesSettings) return <Redirect href="/" />;
  return (
    <Screen title={t("nav.settings")} subtitle={t("settings.subtitle")}>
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
          <VisitsPanel />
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
        <Text kind="heading" style={{ flex: 1 }}>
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
      {archive.error && <Notice>{archive.error.message}</Notice>}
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

const useSaveSettings = () =>
  useChange<Settings, Settings>((body) => [
    "settings",
    { method: "PUT", body },
  ]);

/** How the company writes, which the AI reads before each photo. */
function VocabularyPanel({ settings }: { settings: Settings }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const [text, setText] = useState(settings.vocabulary);
  const save = useSaveSettings();
  return (
    <Panel>
      <Text kind="heading">{t("settings.vocabulary")}</Text>
      <Text tone="muted">{t("settings.vocabularyText")}</Text>
      <Field
        name={t("settings.vocabulary")}
        multiline
        editable={isAdmin}
        value={text}
        maxLength={4000}
        onChangeText={setText}
        style={{ minHeight: 220, textAlignVertical: "top" }}
      />
      {save.error && <Notice>{save.error.message}</Notice>}
      <Reveal open={text.trim() !== settings.vocabulary} gap={12}>
        <Button
          kind="main"
          label={t("common.save")}
          busy={save.isPending}
          onPress={() => save.mutate({ ...settings, vocabulary: text.trim() })}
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
      <Text kind="heading">{t("settings.categories")}</Text>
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
      {save.error && <Notice>{save.error.message}</Notice>}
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
  const [page, setPage] = useState({
    name: company.name,
    phone: company.phone,
    city: company.city,
    color: company.color,
  });
  const save = useMutation({
    mutationFn: () =>
      request<Company>(`/companies/${company.id}`, {
        method: "PUT",
        body: page,
      }),
    onSuccess: () => queries.invalidateQueries({ queryKey: ["me"] }),
  });
  const isChanged = (["name", "phone", "city", "color"] as const).some(
    (key) => page[key] !== company[key]
  );
  return (
    <Panel>
      <Text kind="heading">{t("settings.company")}</Text>
      <Text tone="muted">{`CNPJ ${showCnpj(company.cnpj)}`}</Text>
      <Field
        label={t("company.name")}
        hint={t("company.nameHint")}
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
      {save.error && <Notice>{save.error.message}</Notice>}
      <Reveal open={isAdmin && isChanged} gap={12}>
        <Button
          kind="main"
          label={t("common.save")}
          disabled={page.name.trim().length < 2}
          busy={save.isPending}
          onPress={() => save.mutate()}
        />
      </Reveal>
    </Panel>
  );
}

/** Privacy: the company knows when someone of the platform looked at it. */
function VisitsPanel() {
  const { t } = useTranslation();
  const visits = useVisitsOfPlatform();
  return (
    <Panel>
      <Text kind="heading">{t("settings.visits")}</Text>
      <Text tone="muted">{t("settings.visitsText")}</Text>
      <Fetched query={visits}>
        {(all) =>
          all.length ? (
            <View style={{ gap: 6 }}>
              {all.slice(0, 10).map(({ name, day }) => (
                <Row key={name + day}>
                  <Text style={{ flex: 1 }}>{name}</Text>
                  <Text tone="muted">{fullDay(day)}</Text>
                </Row>
              ))}
            </View>
          ) : (
            <Text>{t("settings.noVisits")}</Text>
          )
        }
      </Fetched>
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
            label={t("settings.deleteForever")}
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
        {remove.error && <Notice>{remove.error.message}</Notice>}
      </Sheet>
    </>
  );
}

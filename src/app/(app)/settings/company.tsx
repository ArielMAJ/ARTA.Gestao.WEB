import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Redirect } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AskAi } from "@/components/AdjustWithAi";
import {
  ColorPicker,
  CurrencySelect,
  KindChoice,
  TaxIdField,
} from "@/components/CompanyForm";
import { Reveal } from "@/components/motion";
import { Failed } from "@/components/Toasts";
import {
  Button,
  Field,
  Panel,
  Row,
  Screen,
  Sheet,
  Text,
} from "@/components/ui";
import {
  useCompanies,
  useCompany,
  useRights,
  useWords,
  wordsOf,
} from "@/lib/company";
import { useFollow } from "@/lib/follow";
import { isSameName } from "@/lib/same-name";
import { useSession } from "@/lib/session";
import type { Company } from "@/lib/types";

/** What everyone sees of the company, and the end of it. */
export default function CompanyPage() {
  const { t } = useTranslation();
  const company = useCompany();
  const { isAdmin, seesSettings } = useRights();
  const { request } = useSession();
  const queries = useQueryClient();
  const [page, setPage, settle] = useFollow({
    kind: company.kind,
    tax_id: company.tax_id,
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
    ["kind", "tax_id", "name", "phone", "city", "color", "currency"] as const
  ).some((key) => page[key] !== company[key]);
  const saved = useWords();
  // Of the one that is chosen now, also before saving
  const words = wordsOf(page.kind);
  if (!seesSettings) return <Redirect href="/settings" />;
  return (
    <Screen
      narrow="panels"
      title={t("settings.areas.details", saved)}
      actions={
        isAdmin && (
          <AskAi
            about="company"
            hasUnsaved={isChanged}
            onSaved={() => settle()}
          />
        )
      }
    >
      <Panel>
        {isAdmin && (
          <KindChoice
            value={page.kind}
            onChange={(kind) => setPage({ ...page, kind })}
          />
        )}
        <Field
          label={t("company.name", words)}
          tip={{ title: t("company.name", words), text: t("company.nameHint") }}
          editable={isAdmin}
          value={page.name}
          maxLength={120}
          onChangeText={(name) => setPage({ ...page, name })}
        />
        {isAdmin && (
          <TaxIdField
            value={page.tax_id}
            onChange={(tax_id) => setPage({ ...page, tax_id })}
          />
        )}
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
            kind={page.kind}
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
      <DeletePanel />
    </Screen>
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
  const [name, setName] = useState("");
  const words = useWords();
  const remove = useMutation({
    mutationFn: () =>
      request(`/companies/${company.id}/delete`, {
        body: { name },
      }),
    onSuccess: () => {
      visit(null);
      return queries.invalidateQueries({ queryKey: ["me"] });
    },
  });
  if (!isAdmin) return null;
  return (
    <Panel>
      <Row wrap>
        <Text tone="muted" style={{ flex: 1, minWidth: 180 }}>
          {t("settings.deleteAbout", words)}
        </Text>
        <Button
          kind="danger"
          icon="trash-2"
          label={t("settings.delete", words)}
          onPress={() => setOpen(true)}
        />
      </Row>
      <Sheet
        open={open}
        title={t("settings.delete", words)}
        onClose={() => setOpen(false)}
        footer={
          <Button
            kind="danger"
            label={t("settings.delete", words)}
            disabled={!isSameName(name, company.name)}
            busy={remove.isPending}
            onPress={() => remove.mutate()}
          />
        }
      >
        <Text>
          {t("settings.deleteText", { name: company.name, ...words })}
        </Text>
        <Field
          label={t("settings.writeName", { name: company.name })}
          autoCorrect={false}
          value={name}
          maxLength={120}
          onChangeText={setName}
        />
        <Failed error={remove.error} />
      </Sheet>
    </Panel>
  );
}

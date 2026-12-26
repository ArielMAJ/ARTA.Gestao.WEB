import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Redirect } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AskAi } from "@/components/AdjustWithAi";
import { ColorPicker, CurrencySelect } from "@/components/CompanyForm";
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
import { cleanCnpj, showCnpj } from "@/lib/cnpj";
import { useCompanies, useCompany, useRights } from "@/lib/company";
import { useFollow } from "@/lib/follow";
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
  if (!seesSettings) return <Redirect href="/settings" />;
  return (
    <Screen
      narrow="panels"
      title={t("settings.areas.details")}
      actions={
        isAdmin && (
          <AskAi
            isShort
            about="company"
            hasUnsaved={isChanged}
            onSaved={() => settle()}
          />
        )
      }
    >
      <Panel>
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
    <Panel>
      <Row wrap>
        <Text tone="muted" style={{ flex: 1, minWidth: 180 }}>
          {t("settings.deleteAbout")}
        </Text>
        <Button
          kind="danger"
          icon="trash-2"
          label={t("settings.delete")}
          onPress={() => setOpen(true)}
        />
      </Row>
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
    </Panel>
  );
}

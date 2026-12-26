import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { cleanCnpj, showCnpj } from "@/lib/cnpj";
import { useCompanies } from "@/lib/company";
import { useMe } from "@/lib/me";
import { useSession } from "@/lib/session";
import type { Company } from "@/lib/types";
import { Failed } from "./Toasts";
import { Button, Field, Row, Sheet, Text } from "./ui";
import { Leaving } from "./motion";

/** The ones that this person deleted, which can come back until they are erased. */
export function DeletedCompanies() {
  const { t } = useTranslation();
  const { request } = useSession();
  const { open } = useCompanies();
  const queries = useQueryClient();
  const deleted = useMe().data?.deleted_companies ?? [];
  const [erasing, setErasing] = useState<Company | null>(null);
  const restore = useMutation({
    mutationFn: ({ id }: Company) =>
      request<Company>(`/companies/${id}/restore`, { method: "POST" }),
    onSuccess: async ({ id }) => {
      await queries.invalidateQueries({ queryKey: ["me"] });
      open(id);
    },
  });
  if (!deleted.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text kind="strong" tone="muted">
        {t("company.deleted")}
      </Text>
      {deleted.map((one) => (
        <Row key={one.id}>
          <Text style={{ flex: 1 }}>{one.name}</Text>
          <Button
            icon="rotate-ccw"
            label={t("undo.restore")}
            busy={restore.isPending && restore.variables.id === one.id}
            onPress={() => restore.mutate(one)}
          />
          <Button
            iconOnly
            kind="danger"
            icon="trash-2"
            label={t("settings.deleteForever")}
            onPress={() => setErasing(one)}
          />
        </Row>
      ))}
      <Failed error={restore.error} />
      <Leaving>
        {erasing && (
          <EraseSheet company={erasing} onClose={() => setErasing(null)} />
        )}
      </Leaving>
    </View>
  );
}

function EraseSheet({
  company,
  onClose,
}: {
  company: Company;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { request } = useSession();
  const queries = useQueryClient();
  const [cnpj, setCnpj] = useState("");
  const erase = useMutation({
    mutationFn: () =>
      request(`/companies/${company.id}/erase`, {
        body: { cnpj: cleanCnpj(cnpj) },
      }),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: ["me"] });
      onClose();
    },
  });
  return (
    <Sheet
      open
      title={t("settings.deleteForever")}
      onClose={onClose}
      footer={
        <Button
          kind="danger"
          roomy
          label={t("settings.deleteForever")}
          disabled={cleanCnpj(cnpj) !== company.cnpj}
          busy={erase.isPending}
          onPress={() => erase.mutate()}
        />
      }
    >
      <Text>{t("settings.eraseText", { name: company.name })}</Text>
      <Field
        label={t("settings.writeCnpj", { cnpj: showCnpj(company.cnpj) })}
        autoCapitalize="characters"
        value={showCnpj(cnpj)}
        onChangeText={setCnpj}
      />
      <Failed error={erase.error} />
    </Sheet>
  );
}

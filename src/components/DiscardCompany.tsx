import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCompany } from "@/lib/company";
import { useSession } from "@/lib/session";
import type { Company } from "@/lib/types";
import { Failed } from "./Toasts";
import { Button, ConfirmSheet } from "./ui";

/** One that was never paid. There is nothing in it besides what was filled in. */
export function DiscardCompany({ company }: { company?: Company }) {
  const { t } = useTranslation();
  const current = useCompany();
  const { id, name } = company ?? current;
  const { request } = useSession();
  const queries = useQueryClient();
  const [asks, setAsks] = useState(false);
  const discard = useMutation({
    mutationFn: () => request(`/companies/${id}/discard`, { method: "POST" }),
    onSuccess: () => setAsks(false),
    // Also when it was paid meanwhile
    onSettled: () => queries.invalidateQueries({ queryKey: ["me"] }),
  });
  return (
    <>
      <Button label={t("company.discard")} onPress={() => setAsks(true)} />
      <Failed error={discard.error} />
      <ConfirmSheet
        open={asks}
        title={t("company.discardTitle", { name })}
        message={t("company.discardText")}
        action={t("company.discard")}
        busy={discard.isPending}
        onConfirm={() => discard.mutate()}
        onClose={() => setAsks(false)}
      />
    </>
  );
}

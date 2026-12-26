import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useCompanies } from "@/lib/company";
import { useMe } from "@/lib/me";
import { useSession } from "@/lib/session";
import type { Invitation } from "@/lib/types";
import { AuthScreen, TextLink } from "./auth/AuthScreen";
import { CompanyForm } from "./CompanyForm";
import { DeletedCompanies } from "./DeletedCompanies";
import { Button, Panel, Text } from "./ui";
import { Failed } from "./Toasts";

/** Someone who isn't in a company yet: an invitation, or a company of their own. */
export function FirstCompany() {
  const { t } = useTranslation();
  const { logout } = useSession();
  const user = useMe().data!;
  return (
    <AuthScreen
      title={t("company.first")}
      subtitle={t("company.firstText", { name: user.name.split(" ")[0] })}
    >
      {user.is_admin && (
        <Button
          icon="globe"
          label={t("nav.platform")}
          onPress={() => router.navigate("/platform")}
        />
      )}
      <Invitations />
      <DeletedCompanies />
      <CompanyForm />
      <TextLink label={t("nav.logOut")} onPress={logout} />
    </AuthScreen>
  );
}

/** The ones that were sent to the email of this person. */
export function Invitations() {
  const { t } = useTranslation();
  const { request } = useSession();
  const { open } = useCompanies();
  const queries = useQueryClient();
  const invitations = useMe().data?.invitations ?? [];
  const accept = useMutation({
    mutationFn: ({ id }: Invitation) =>
      request<{ company_id: string }>(`/invitations/${id}/accept`, {
        method: "POST",
      }),
    onSuccess: async ({ company_id }) => {
      await queries.invalidateQueries({ queryKey: ["me"] });
      open(company_id);
    },
  });
  return (
    <>
      {invitations.map((one) => (
        <Panel key={one.id}>
          <Text kind="strong">
            {t("invite.from", {
              name: one.invited_by,
              company: one.company_name,
            })}
          </Text>
          <Text tone="muted">
            {t(`roles.${one.role}Text` as "roles.staffText")}
          </Text>
          <Failed error={accept.error} />
          <Button
            kind="main"
            label={t("invite.accept")}
            busy={accept.isPending}
            onPress={() => accept.mutate(one)}
          />
        </Panel>
      ))}
    </>
  );
}

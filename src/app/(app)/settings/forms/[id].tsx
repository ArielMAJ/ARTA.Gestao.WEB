import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FormEditor } from "@/components/FormEditor";
import { SkeletonList } from "@/components/Marks";
import { Empty, Fetched, Screen } from "@/components/ui";
import { useRights } from "@/lib/company";
import { useForms, useSaveForm } from "@/lib/data";
import { pick } from "@/lib/picked";
import { forgetProposed, proposedFor, savedProposed } from "@/lib/proposed";
import type { FormIn } from "@/lib/types";
import { goBackTo } from "@/lib/way-back";

const EMPTY = { name: "", icon: "clipboard", fields: [], lines: [] };

/** What is written about one type of service, and how its price is made. */
export default function FormPage() {
  const { t } = useTranslation();
  const { id, then } = useLocalSearchParams<{ id: string; then?: string }>();
  const { seesSettings, isAdmin } = useRights();
  const forms = useForms();
  const isNew = id === "new";
  const save = useSaveForm(isNew ? undefined : id);
  const form = forms.data?.find((one) => one.id === id);
  const page = `forms/${id}`;
  // What an assistant prepared, to be corrected here
  const [proposed] = useState(() => proposedFor<FormIn>(page));
  useEffect(() => () => void forgetProposed(page), [page]);
  if (!seesSettings) return <Redirect href="/" />;
  return (
    <Screen
      title={isNew ? t("forms.add") : (form?.name ?? t("settings.forms"))}
      tip={{ title: t("settings.forms"), text: t("forms.subtitle") }}
    >
      <Fetched query={forms} placeholder={<SkeletonList height={150} />}>
        {() =>
          isNew || form ? (
            <FormEditor
              key={id}
              form={form ?? EMPTY}
              proposed={proposed}
              draftId={`form.${id}`}
              canEdit={isAdmin}
              isSaving={save.isPending}
              error={save.error}
              onSave={(body, forget) =>
                save.mutate(body, {
                  onSuccess: (saved) => {
                    forget();
                    if (savedProposed(page)) return goBackTo("/capture");
                    if (then !== "back") return router.replace("/settings");
                    pick("form", saved.id);
                    goBackTo("/services/new");
                  },
                })
              }
            />
          ) : (
            <Empty message={t("notHere.text")} />
          )
        }
      </Fetched>
    </Screen>
  );
}

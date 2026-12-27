import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AdjustWithAi, FillWithAi } from "@/components/AdjustWithAi";
import { FormEditor } from "@/components/FormEditor";
import { SkeletonList } from "@/components/Marks";
import { Empty, Fetched, Screen } from "@/components/ui";
import { useRights } from "@/lib/company";
import { useForms, useSaveForm } from "@/lib/data";
import { pick } from "@/lib/picked";
import { forgetProposed, proposedFor, savedProposed } from "@/lib/proposed";
import type { FormIn } from "@/lib/types";
import { goBackTo, leaveTo } from "@/lib/way-back";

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
  const [proposed, setProposed] = useState(() => proposedFor<FormIn>(page));
  /** What the AI filled in, or saved, is another beginning of the page */
  const [count, setCount] = useState(0);
  const begin = (value?: FormIn) => {
    setProposed(value);
    setCount(count + 1);
  };
  useEffect(() => () => void forgetProposed(page), [page]);
  if (!seesSettings) return <Redirect href="/settings" />;
  return (
    <Screen
      title={isNew ? t("forms.add") : (form?.name ?? t("settings.areas.forms"))}
      tip={{ title: t("settings.areas.forms"), text: t("forms.subtitle") }}
    >
      <Fetched query={forms} placeholder={<SkeletonList height={150} />}>
        {() =>
          isNew || form ? (
            <FormEditor
              key={`${id}.${count}`}
              form={form ?? EMPTY}
              proposed={proposed}
              draftId={`form.${id}`}
              canEdit={isAdmin}
              isSaving={save.isPending}
              error={save.error}
              aside={(hasUnsaved, current) =>
                form ? (
                  <AdjustWithAi
                    isShort
                    about={`forms/${form.id}`}
                    name={form.name}
                    hasUnsaved={hasUnsaved}
                    onReview={({ fields }) => begin(fields.form)}
                    onSaved={(kind) =>
                      kind === "remove" ? leaveTo("/settings/forms") : begin()
                    }
                  />
                ) : (
                  <FillWithAi
                    isShort
                    kind="form"
                    current={() => ({ form: current() })}
                    onFill={({ draft }) => begin(draft.fields.form)}
                    onSaved={() => leaveTo("/settings/forms")}
                  />
                )
              }
              onSave={(body, forget) =>
                save.mutate(body, {
                  onSuccess: (saved) => {
                    forget();
                    if (savedProposed(page, body)) return goBackTo("/capture");
                    if (then !== "back") return leaveTo("/settings/forms");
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

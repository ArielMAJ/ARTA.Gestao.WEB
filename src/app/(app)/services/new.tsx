import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FillWithAi } from "@/components/AdjustWithAi";
import { toService } from "@/components/Drafts";
import { SkeletonList } from "@/components/Marks";
import { ServiceEditor } from "@/components/ServiceEditor";
import { Fetched, Screen } from "@/components/ui";
import { useForms, usePartners, useSaveService } from "@/lib/data";
import type { Filled } from "@/lib/place";

const NOTHING = {};

export default function NewService() {
  const { t } = useTranslation();
  const forms = useForms();
  // Their prices fill the form in
  const partners = usePartners();
  const save = useSaveService();
  const [filled, setFilled] = useState<Filled | null>(null);
  return (
    <Screen title={t("services.add")}>
      <Fetched query={forms} placeholder={<SkeletonList height={150} />}>
        {(all) =>
          partners.isPending ? (
            <SkeletonList height={150} />
          ) : (
            <ServiceEditor
              key={filled?.capture.id}
              forms={all}
              service={NOTHING}
              filled={
                filled
                  ? toService(
                      filled,
                      all.find(
                        ({ id }) => id === filled.draft.fields.form_id
                      ) ?? all[0]
                    )
                  : undefined
              }
              unsure={filled?.draft.unsure}
              capture={filled?.capture}
              aside={(_, current) => (
                <FillWithAi
                  isShort
                  kind="service"
                  current={current}
                  onFill={setFilled}
                  onSaved={(kind) =>
                    router.replace(
                      kind === "expense" ? "/expenses" : "/services"
                    )
                  }
                />
              )}
              draftId="new-service"
              isSaving={save.isPending}
              error={save.error}
              onSave={(service, forget) =>
                save.mutate(service, {
                  onSuccess: ({ id }) => {
                    forget();
                    router.replace(`/services/${id}`);
                  },
                })
              }
            />
          )
        }
      </Fetched>
    </Screen>
  );
}

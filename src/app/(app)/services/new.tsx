import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { SkeletonList } from "@/components/Marks";
import { ServiceEditor } from "@/components/ServiceEditor";
import { Fetched, Screen } from "@/components/ui";
import { useForms, usePartners, useSaveService } from "@/lib/data";

const NOTHING = {};

export default function NewService() {
  const { t } = useTranslation();
  const forms = useForms();
  // Their prices fill the form in
  const partners = usePartners();
  const save = useSaveService();
  return (
    <Screen title={t("services.add")}>
      <Fetched query={forms} placeholder={<SkeletonList height={150} />}>
        {(all) =>
          partners.isPending ? (
            <SkeletonList height={150} />
          ) : (
            <ServiceEditor
              forms={all}
              service={NOTHING}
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

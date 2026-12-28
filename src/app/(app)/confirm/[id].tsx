import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Drafts } from "@/components/Drafts";
import { SkeletonList } from "@/components/Marks";
import { Fetched, Screen } from "@/components/ui";
import { useLiveChats } from "@/lib/chats";
import { useDraft } from "@/lib/data";

/** What an integration prepared about who has access, which is only confirmed here. It
 * gives the link to the person. */
export default function ConfirmPage() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const draft = useDraft(id);
  const { settle } = useLiveChats();
  return (
    <Screen
      narrow="form"
      title={t("confirm.title")}
      subtitle={t("confirm.subtitle")}
    >
      <Fetched query={draft} placeholder={<SkeletonList rows={1} />}>
        {({ capture_id, drafts, settled }) => (
          <Drafts
            readings={drafts.map((draft, position) => ({
              captureId: capture_id,
              position,
              draft,
              settled: settled[position],
            }))}
            onDone={({ captureId, position }, how, draft) =>
              settle(captureId, position, how, draft)
            }
          />
        )}
      </Fetched>
    </Screen>
  );
}

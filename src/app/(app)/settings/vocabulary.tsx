import { Redirect } from "expo-router";
import { useTranslation } from "react-i18next";
import { AskAi } from "@/components/AdjustWithAi";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import { Failed } from "@/components/Toasts";
import {
  Button,
  Fetched,
  Field,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { useSaveSettings, useSettings } from "@/lib/data";
import { useFollow } from "@/lib/follow";
import type { Settings } from "@/lib/types";

/** How the company writes, which the AI reads before each photo. */
export default function Vocabulary() {
  const { t } = useTranslation();
  const { seesSettings } = useRights();
  const settings = useSettings(seesSettings);
  if (!seesSettings) return <Redirect href="/settings" />;
  return (
    <Screen narrow="form" title={t("settings.areas.vocabulary")}>
      <Fetched
        query={settings}
        placeholder={<SkeletonList rows={1} height={310} />}
      >
        {(data) => <VocabularyPanel settings={data} />}
      </Fetched>
    </Screen>
  );
}

function VocabularyPanel({ settings }: { settings: Settings }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const [text, setText, settle] = useFollow(settings.vocabulary);
  const save = useSaveSettings();
  return (
    <Panel>
      <Row gap={12}>
        <Text tone="muted" style={{ flex: 1 }}>
          {t("settings.vocabularyText")}
        </Text>
        {isAdmin && (
          <AskAi
            isShort
            about="vocabulary"
            onSaved={() => settle()}
            hasUnsaved={text.trim() !== settings.vocabulary}
          />
        )}
      </Row>
      <Field
        name={t("settings.areas.vocabulary")}
        multiline
        editable={isAdmin}
        value={text}
        maxLength={4000}
        onChangeText={setText}
        style={{ minHeight: 220, textAlignVertical: "top" }}
      />
      <Failed error={save.error} />
      <Reveal open={text.trim() !== settings.vocabulary} gap={12}>
        <Button
          kind="main"
          label={t("common.save")}
          busy={save.isPending}
          onPress={() =>
            save.mutate(
              { ...settings, vocabulary: text.trim() },
              { onSuccess: () => settle(text) }
            )
          }
        />
      </Reveal>
    </Panel>
  );
}

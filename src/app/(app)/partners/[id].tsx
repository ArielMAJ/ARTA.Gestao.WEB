import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { FieldInput } from "@/components/FieldInput";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import {
  Button,
  Empty,
  Fetched,
  Field,
  Notice,
  Panel,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { useArchive, useForms, usePartners, useSavePartner } from "@/lib/data";
import { writeNumber } from "@/lib/money";
import { useIsWide } from "@/lib/theme";
import type { Form, Partner, PartnerIn } from "@/lib/types";
import { type Written, readWritten } from "@/lib/values";

export default function PartnerPage() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const partners = usePartners();
  const forms = useForms();
  const isNew = id === "new";
  const partner = partners.data?.find((one) => one.id === id);
  return (
    <Screen
      title={isNew ? t("partners.add") : (partner?.name ?? t("nav.partners"))}
    >
      <Fetched query={partners} placeholder={<SkeletonList height={150} />}>
        {() => (
          <Fetched query={forms} placeholder={<SkeletonList height={150} />}>
            {(all) =>
              isNew || partner ? (
                <PartnerForm
                  key={id}
                  partner={partner}
                  forms={all.filter(({ archived }) => !archived)}
                />
              ) : (
                <Empty message={t("notHere.text")} />
              )
            }
          </Fetched>
        )}
      </Fetched>
    </Screen>
  );
}

function PartnerForm({ partner, forms }: { partner?: Partner; forms: Form[] }) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const { changesAll } = useRights();
  const [name, setName] = useState(partner?.name ?? "");
  const [contact, setContact] = useState(partner?.contact ?? "");
  const [notes, setNotes] = useState(partner?.notes ?? "");
  const [written, setWritten] = useState<Record<string, Written>>(() =>
    Object.fromEntries(
      forms.map((form) => [
        form.id,
        Object.fromEntries(
          Object.entries(partner?.rates[form.id] ?? {}).map(([key, value]) => [
            key,
            writeNumber(
              value,
              form.fields.find((one) => one.key === key)?.type === "money"
            ),
          ])
        ),
      ])
    )
  );
  const save = useSavePartner(partner?.id);
  const archive = useArchive("partners");
  const agreed = forms.map((form) => {
    const fields = form.fields.filter(
      ({ from_partner, archived }) => from_partner && !archived
    );
    return { form, fields, ...readWritten(fields, written[form.id] ?? {}) };
  });
  const isRight =
    !!name.trim() &&
    agreed.every(({ problems }) => !Object.keys(problems).length);
  const submit = () => {
    const body: PartnerIn = {
      name: name.trim(),
      contact: contact.trim(),
      notes: notes.trim(),
      rates: {
        // What belongs to forms that were put away stays
        ...partner?.rates,
        ...Object.fromEntries(
          agreed.map(({ form, values }) => [
            form.id,
            Object.fromEntries(
              Object.entries(values).filter(([, value]) => value !== "")
            ) as Record<string, string>,
          ])
        ),
      },
    };
    save.mutate(body, { onSuccess: () => router.replace("/partners") });
  };
  return (
    <View style={{ maxWidth: 760, gap: 14 }}>
      <Panel>
        <Field
          label={t("partners.name")}
          value={name}
          editable={changesAll}
          maxLength={80}
          onChangeText={setName}
        />
        <Field
          label={t("partners.contact")}
          value={contact}
          editable={changesAll}
          maxLength={120}
          onChangeText={setContact}
        />
        <Field
          label={t("service.notes")}
          multiline
          value={notes}
          editable={changesAll}
          maxLength={500}
          onChangeText={setNotes}
        />
      </Panel>
      <Text tone="muted">{t("partners.pricesText")}</Text>
      {agreed.map(
        ({ form, fields, problems }) =>
          fields.length > 0 && (
            <Panel key={form.id}>
              <Text kind="heading">{form.name}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                {fields.map((field) => (
                  <View
                    key={field.key}
                    style={{ flexGrow: 1, flexBasis: wide ? "30%" : "44%" }}
                  >
                    <FieldInput
                      field={{ ...field, required: false }}
                      value={written[form.id]?.[field.key]}
                      problem={problems[field.key]}
                      disabled={!changesAll}
                      onChange={(value) =>
                        setWritten({
                          ...written,
                          [form.id]: {
                            ...written[form.id],
                            [field.key]: value,
                          },
                        })
                      }
                    />
                  </View>
                ))}
              </View>
            </Panel>
          )
      )}
      <Reveal open={!!(save.error ?? archive.error)} gap={14}>
        <Notice>{(save.error ?? archive.error)?.message}</Notice>
      </Reveal>
      {changesAll && (
        <>
          <Button
            kind="main"
            roomy
            icon="check"
            label={t("common.save")}
            disabled={!isRight}
            busy={save.isPending}
            onPress={submit}
          />
          {partner && (
            <Button
              icon="archive"
              label={t(
                partner.archived_at ? "common.unarchive" : "common.archive"
              )}
              busy={archive.isPending}
              onPress={() =>
                archive.mutate(
                  { id: partner.id, archived: !partner.archived_at },
                  { onSuccess: () => router.replace("/partners") }
                )
              }
            />
          )}
        </>
      )}
    </View>
  );
}

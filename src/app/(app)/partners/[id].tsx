import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { AdjustWithAi, FillWithAi } from "@/components/AdjustWithAi";
import { FieldInput } from "@/components/FieldInput";
import { partnerOf } from "@/components/SetupCard";
import { SkeletonList } from "@/components/Marks";
import { SaveBar } from "@/components/SaveBar";
import {
  Label,
  Button,
  Empty,
  Fetched,
  Field,
  Panel,
  Screen,
  Text,
} from "@/components/ui";
import { sayError } from "@/lib/api";
import { useRights } from "@/lib/company";
import { useArchive, useForms, usePartners, useSavePartner } from "@/lib/data";
import { writeNumber } from "@/lib/money";
import { showFirstProblem } from "@/lib/in-sight";
import { pick } from "@/lib/picked";
import { forgetProposed, proposedFor, savedProposed } from "@/lib/proposed";
import { useIsWide } from "@/lib/theme";
import { goBackTo, leaveTo } from "@/lib/way-back";
import type { Form, Partner, PartnerIn } from "@/lib/types";
import { type Written, readWritten } from "@/lib/values";
import { Failed } from "@/components/Toasts";

export default function PartnerPage() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const partners = usePartners();
  const forms = useForms();
  const isNew = id === "new";
  const partner = partners.data?.find((one) => one.id === id);
  const page = `partners/${id}`;
  useEffect(() => () => void forgetProposed(page), [page]);
  // What the AI filled in, or saved, is another beginning of the page
  const [filled, setFilled] = useState<{ value?: PartnerIn; count: number }>({
    count: 0,
  });
  const begin = (value?: PartnerIn) =>
    setFilled(({ count }) => ({ value, count: count + 1 }));
  return (
    <Screen
      narrow="form"
      title={
        isNew
          ? t("partners.add")
          : (partner?.name ?? t("settings.areas.partners"))
      }
    >
      <Fetched query={partners} placeholder={<SkeletonList height={150} />}>
        {() => (
          <Fetched query={forms} placeholder={<SkeletonList height={150} />}>
            {(all) =>
              isNew || partner ? (
                <PartnerForm
                  key={`${id}.${filled.count}`}
                  partner={partner}
                  filled={filled.value}
                  onBegin={begin}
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

function PartnerForm({
  partner,
  filled,
  forms,
  onBegin,
}: {
  partner?: Partner;
  filled?: PartnerIn;
  forms: Form[];
  onBegin: (value?: PartnerIn) => void;
}) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const { changesAll } = useRights();
  const { then } = useLocalSearchParams<{ then?: string }>();
  const page = `partners/${partner?.id ?? "new"}`;
  // What an assistant prepared, to be corrected here
  const [start] = useState(
    () => filled ?? proposedFor<PartnerIn>(page) ?? partner
  );
  const [name, setName] = useState(start?.name ?? "");
  const [contact, setContact] = useState(start?.contact ?? "");
  const [notes, setNotes] = useState(start?.notes ?? "");
  const [written, setWritten] = useState<Record<string, Written>>(() =>
    Object.fromEntries(
      forms.map((form) => [
        form.id,
        Object.fromEntries(
          Object.entries(start?.rates[form.id] ?? {}).map(([key, value]) => [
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
  const [shows, setShows] = useState(false);
  /** What is written now, also when something is missing */
  const current = (): PartnerIn => ({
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
  });
  const [first] = useState(() => JSON.stringify(current()));
  const submit = () => {
    setShows(true);
    if (!isRight) return showFirstProblem();
    const partner = current();
    save.mutate(partner, {
      onSuccess: ({ id }) => {
        if (savedProposed(page, partner)) return goBackTo("/capture");
        if (then !== "back") return leaveTo("/partners");
        pick("partner", id);
        goBackTo("/services/new");
      },
    });
  };
  return (
    <View style={{ gap: 14 }}>
      <Panel>
        <Field
          label={t("partners.name")}
          value={name}
          error={shows && !name.trim() ? sayError("MISSING") : undefined}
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
      <Label
        kind="heading"
        tip={{ title: t("partners.prices"), text: t("partners.pricesText") }}
      >
        {t("partners.prices")}
      </Label>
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
                      problem={
                        problems[field.key] && sayError(problems[field.key])
                      }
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
      <Failed error={save.error ?? archive.error} />
      {changesAll && (
        <>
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
                  { onSuccess: () => leaveTo("/partners") }
                )
              }
            />
          )}
          <SaveBar
            label={t("common.save")}
            busy={save.isPending}
            onPress={submit}
            aside={
              partner ? (
                <AdjustWithAi
                  isShort
                  about={`partners/${partner.id}`}
                  name={partner.name}
                  details={partner.contact}
                  hasUnsaved={!!filled || JSON.stringify(current()) !== first}
                  onReview={({ fields }) => onBegin(partnerOf(fields))}
                  onSaved={(kind) =>
                    kind === "remove" ? leaveTo("/partners") : onBegin()
                  }
                />
              ) : (
                <FillWithAi
                  isShort
                  kind="partner"
                  current={current}
                  onFill={({ draft }) => onBegin(partnerOf(draft.fields))}
                  onSaved={() => leaveTo("/partners")}
                />
              )
            }
          />
        </>
      )}
    </View>
  );
}

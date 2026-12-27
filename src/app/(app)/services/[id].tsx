import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import { AdjustWithAi } from "@/components/AdjustWithAi";
import { Bill } from "@/components/Bill";
import { ShareButton } from "@/components/CopyLink";
import { Plate, SkeletonList, StatusMark } from "@/components/Marks";
import { useHasAssistant } from "@/components/Places";
import { ServiceEditor } from "@/components/ServiceEditor";
import { WhoSees } from "@/components/ShareService";
import {
  Button,
  Choice,
  Fetched,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useCompany, useRights } from "@/lib/company";
import {
  useChangeStatus,
  useDelete,
  useForms,
  useSaveService,
  useService,
} from "@/lib/data";
import { dateAndTime, fullDay, longDay } from "@/lib/dates";
import { money, number } from "@/lib/money";
import { useIsWide } from "@/lib/theme";
import type { Draft, Form, FormField, Service, Status } from "@/lib/types";
import { Failed } from "@/components/Toasts";

export default function ServicePage() {
  const { t } = useTranslation();
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const company = useCompany();
  const hasAssistant = useHasAssistant();
  const service = useService(id);
  const forms = useForms();
  // In the address, so that someone who goes to add a payer comes back to the same place
  const isEditing = edit === "yes";
  const setIsEditing = (on: boolean) =>
    router.setParams({ edit: on ? "yes" : undefined });
  const save = useSaveService(id);
  const remove = useDelete("services");
  const data = service.data;
  const adjusted = (kind: Draft["kind"]) => {
    if (kind === "remove") router.replace("/services");
    else setIsEditing(false);
  };
  const known = {
    about: `services/${id}` as const,
    name: [data?.form_name, data?.partner_name].filter(Boolean).join(" · "),
    details: data && `${fullDay(data.date)} · ${money(data.total)}`,
    onSaved: adjusted,
  };
  return (
    <Screen
      title={t("services.one")}
      subtitle={
        data && [data.form_name, longDay(data.date)].filter(Boolean).join(" · ")
      }
      actions={
        data &&
        (isEditing ? (
          <Button
            label={t("common.cancel")}
            onPress={() => setIsEditing(false)}
          />
        ) : (
          <>
            <ShareButton
              iconOnly
              path={`/services/${id}`}
              text={t("share.seeService", { company: company.name })}
            />
            {data.can_edit && (
              <Button
                iconOnly
                icon="trash-2"
                kind="danger"
                label={t("common.delete")}
                busy={remove.isPending}
                onPress={() =>
                  remove.mutate(id, {
                    onSuccess: () => router.replace("/services"),
                  })
                }
              />
            )}
          </>
        ))
      }
      main={
        data?.can_edit && !isEditing
          ? {
              icon: "edit-2",
              label: t("common.edit"),
              onPress: () => setIsEditing(true),
            }
          : undefined
      }
    >
      {hasAssistant && data?.can_edit && !isEditing && (
        <AdjustWithAi {...known} />
      )}
      <Fetched query={service} placeholder={<SkeletonList height={150} />}>
        {(one) => (
          <Fetched query={forms} placeholder={<SkeletonList height={150} />}>
            {(all) =>
              isEditing ? (
                <ServiceEditor
                  forms={all}
                  service={one}
                  draftId={`service.${id}`}
                  isSaving={save.isPending}
                  error={save.error}
                  aside={(hasUnsaved) => (
                    <AdjustWithAi isShort hasUnsaved={hasUnsaved} {...known} />
                  )}
                  onSave={(body, forget) =>
                    save.mutate(body, {
                      onSuccess: () => {
                        forget();
                        setIsEditing(false);
                      },
                    })
                  }
                />
              ) : (
                <Details
                  service={one}
                  form={all.find((form) => form.id === one.form_id)}
                />
              )
            }
          </Fetched>
        )}
      </Fetched>
      <Failed error={remove.error} />
    </Screen>
  );
}

const STEPS: Status[] = ["done", "billed", "paid"];

function Details({ service, form }: { service: Service; form?: Form }) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const change = useChangeStatus();
  const { changesAll } = useRights();
  const fields = (form?.fields ?? []).filter(
    ({ key }) => service.values[key] !== undefined
  );
  const isPrice = ({ key }: FormField) =>
    form?.lines.some((line) =>
      [line.amount, line.quantity, line.rate, line.included].includes(key)
    );
  return (
    <View
      style={{
        flexDirection: wide ? "row" : "column",
        alignItems: wide ? "flex-start" : "stretch",
        gap: 14,
      }}
    >
      <View style={{ flex: wide ? 1.4 : undefined, gap: 14 }}>
        <Panel>
          <Row wrap style={{ justifyContent: "space-between" }}>
            <Text kind="heading">
              {service.partner_name || t("service.noPartner")}
            </Text>
            <StatusMark status={service.status} />
          </Row>
          {service.can_edit && STEPS.includes(service.status) && (
            <Choice
              name={t("service.status")}
              options={STEPS.map((value) => ({
                value,
                label: t(`status.${value}`),
              }))}
              value={service.status}
              onChange={(status) => change.mutate({ id: service.id, status })}
            />
          )}
          <Failed error={change.error} />
        </Panel>
        {fields.some((field) => !isPrice(field)) && (
          <Panel>
            <View
              style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 14 }}
            >
              {fields
                .filter((field) => !isPrice(field))
                .map((field) => (
                  <View
                    key={field.key}
                    style={{
                      width:
                        field.type === "place" || field.type === "long_text"
                          ? "100%"
                          : "50%",
                      paddingRight: 10,
                      gap: 3,
                    }}
                  >
                    <Text kind="small" tone="muted">
                      {field.label}
                    </Text>
                    <Value field={field} value={service.values[field.key]} />
                  </View>
                ))}
            </View>
          </Panel>
        )}
        {!!service.notes && (
          <Panel>
            <Text kind="small" tone="muted">
              {t("service.notes")}
            </Text>
            <Text selectable>{service.notes}</Text>
          </Panel>
        )}
      </View>
      <View style={{ flex: wide ? 1 : undefined, gap: 14 }}>
        <Panel>
          <Text kind="heading">{t("service.price")}</Text>
          <Bill lines={service.lines} total={service.total} />
        </Panel>
        {changesAll && <WhoSees service={service} />}
        <Text kind="small" tone="muted">
          {t(`services.from.${service.source}`, {
            name: service.created_by_name,
            date: dateAndTime(service.created_at),
          })}
        </Text>
      </View>
    </View>
  );
}

function Value({
  field,
  value,
}: {
  field: FormField;
  value: string | boolean;
}) {
  const { t } = useTranslation();
  if (value === true) return <Text>{t("common.yes")}</Text>;
  const text = String(value);
  if (field.type === "plate") return <Plate>{text}</Plate>;
  if (field.type === "money") return <Text kind="figure">{money(text)}</Text>;
  if (field.type === "number") {
    return <Text kind="figure">{`${number(text)} ${field.unit}`}</Text>;
  }
  if (field.type === "date") return <Text>{fullDay(text)}</Text>;
  const digits = text.replace(/\D/g, "");
  if (field.type === "phone" && digits.length >= 10) {
    const phone = digits.length <= 11 ? `55${digits}` : digits;
    return (
      <Text
        accessibilityRole="link"
        tone="accent"
        onPress={() => Linking.openURL(`https://wa.me/${phone}`)}
      >
        {text}
      </Text>
    );
  }
  if (field.type === "place") {
    const place = encodeURIComponent(text);
    return (
      <Text
        accessibilityRole="link"
        tone="accent"
        onPress={() =>
          Linking.openURL(
            `https://www.google.com/maps/search/?api=1&query=${place}`
          )
        }
      >
        {text}
      </Text>
    );
  }
  return <Text selectable>{text}</Text>;
}

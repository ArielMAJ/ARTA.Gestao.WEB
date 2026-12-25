import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import { Bill } from "@/components/Bill";
import { CopyLink } from "@/components/CopyLink";
import { Plate, SkeletonList, StatusMark } from "@/components/Marks";
import { ServiceEditor } from "@/components/ServiceEditor";
import { ShareService } from "@/components/ShareService";
import {
  Button,
  Choice,
  ConfirmSheet,
  Fetched,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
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
import type { Form, FormField, Service, Status } from "@/lib/types";
import { Failed } from "@/components/Toasts";

export default function ServicePage() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const service = useService(id);
  const forms = useForms();
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const save = useSaveService(id);
  const remove = useDelete("services");
  const { changesAll } = useRights();
  const data = service.data;
  return (
    <Screen
      title={data?.form_name || t("services.one")}
      subtitle={data && longDay(data.date)}
      actions={
        data && (
          <>
            <CopyLink path={`/services/${id}`} />
            {changesAll && <ShareService service={data} />}
            {data.can_edit && !isEditing && (
              <>
                <Button
                  iconOnly
                  icon="trash-2"
                  kind="danger"
                  label={t("common.delete")}
                  onPress={() => setIsDeleting(true)}
                />
                <Button
                  kind="main"
                  icon="edit-2"
                  label={t("common.edit")}
                  onPress={() => setIsEditing(true)}
                />
              </>
            )}
            {isEditing && (
              <Button
                label={t("common.cancel")}
                onPress={() => setIsEditing(false)}
              />
            )}
          </>
        )
      }
    >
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
      <ConfirmSheet
        open={isDeleting}
        title={t("services.deleteOne")}
        message={t("services.deleteText")}
        action={t("common.delete")}
        busy={remove.isPending}
        onConfirm={() =>
          remove.mutate(id, { onSuccess: () => router.replace("/services") })
        }
        onClose={() => setIsDeleting(false)}
      />
    </Screen>
  );
}

const STEPS: Status[] = ["done", "billed", "paid"];

function Details({ service, form }: { service: Service; form?: Form }) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const change = useChangeStatus();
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
              value={
                change.isPending ? change.variables.status : service.status
              }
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

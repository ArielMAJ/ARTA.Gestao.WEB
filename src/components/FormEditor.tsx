import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useDraft, useKeepDraft } from "@/lib/drafts";
import { readNumber, writeNumber } from "@/lib/money";
import { priceOf } from "@/lib/price";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import type {
  FieldType,
  FormField,
  FormIn,
  FormLine,
  LineKind,
} from "@/lib/types";
import { type Written, isNumeric, keyFrom, readWritten } from "@/lib/values";
import { Bill } from "./Bill";
import { DraftNotice } from "./DraftNotice";
import { FieldInput } from "./FieldInput";
import { Reveal } from "./motion";
import {
  Button,
  Field,
  Icon,
  type IconName,
  Notice,
  Panel,
  Row,
  Select,
  Text,
  Toggle,
} from "./ui";

const TYPES: FieldType[] = [
  "text",
  "number",
  "money",
  "place",
  "phone",
  "plate",
  "date",
  "choice",
  "yes_no",
  "long_text",
];
const KINDS: LineKind[] = ["fixed", "per_unit", "percent"];
const ICONS: IconName[] = [
  "truck",
  "navigation",
  "life-buoy",
  "tool",
  "home",
  "package",
  "scissors",
  "zap",
  "droplet",
  "camera",
  "monitor",
  "coffee",
  "map-pin",
  "heart",
  "clipboard",
];

interface Props {
  form: FormIn;
  draftId: string;
  canEdit: boolean;
  isSaving: boolean;
  error: Error | null;
  onSave: (form: FormIn, forget: () => void) => void;
}

const only = ({ name, icon, fields, lines }: FormIn): FormIn => ({
  name,
  icon,
  fields,
  lines,
});

export function FormEditor(props: Props) {
  const base = JSON.stringify(only(props.form));
  const kept = useDraft<FormIn>(props.draftId, base);
  if (kept === undefined) return null;
  return <Editor {...props} base={base} kept={kept} />;
}

function Editor({
  form,
  draftId,
  canEdit,
  isSaving,
  error,
  onSave,
  base,
  kept,
}: Props & { base: string; kept: FormIn | null }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const [start] = useState(() => only(form));
  const [page, setPage] = useState(kept ?? start);
  const [wasKept, setWasKept] = useState(!!kept);
  const [open, setOpen] = useState<string | null>(null);
  const isChanged = JSON.stringify(page) !== JSON.stringify(start);
  const { forget } = useKeepDraft(draftId, base, isChanged ? page : null);
  const set = (next: Partial<FormIn>) => setPage({ ...page, ...next });

  const active = page.fields.filter(({ archived }) => !archived);
  const numbers = active.filter(isNumeric);
  /** The type of what already has services can't change */
  const isOld = (key: string) => start.fields.some((one) => one.key === key);

  const changeField = (key: string, next: Partial<FormField>) =>
    set({
      fields: page.fields.map((one) =>
        one.key === key ? { ...one, ...next } : one
      ),
    });
  const removeField = (key: string) =>
    set({
      fields: isOld(key)
        ? page.fields.map((one) =>
            one.key === key ? { ...one, archived: true, required: false } : one
          )
        : page.fields.filter((one) => one.key !== key),
      // A price can't use what isn't there
      lines: page.lines.filter(
        ({ amount, quantity, rate, included }) =>
          ![amount, quantity, rate, included].includes(key)
      ),
    });
  const addField = () => {
    const taken = page.fields.map(({ key }) => key);
    const label = t("forms.newField");
    const key = keyFrom(`${label} ${taken.length + 1}`, taken);
    const field: FormField = {
      key,
      label,
      type: "text",
      unit: "",
      help: "",
      options: [],
      default: "",
      required: false,
      in_list: false,
      from_partner: false,
      archived: false,
    };
    set({ fields: [...page.fields, field] });
    setOpen(key);
  };
  const moveField = (key: string, by: -1 | 1) => {
    const at = active.findIndex((one) => one.key === key);
    const other = active[at + by];
    if (!other) return;
    const fields = [...page.fields];
    const from = fields.findIndex((one) => one.key === key);
    const to = fields.findIndex((one) => one.key === other.key);
    [fields[from], fields[to]] = [fields[to], fields[from]];
    set({ fields });
  };

  const changeLine = (index: number, next: Partial<FormLine>) =>
    set({
      lines: page.lines.map((one, at) =>
        at === index ? { ...one, ...next } : one
      ),
    });
  const moveLine = (index: number) => {
    const lines = [...page.lines];
    [lines[index - 1], lines[index]] = [lines[index], lines[index - 1]];
    set({ lines });
  };
  const isComplete = ({ kind, label, amount, quantity, rate }: FormLine) =>
    !!label.trim() &&
    (kind === "fixed"
      ? !!amount
      : kind === "percent"
        ? !!rate
        : !!quantity && !!rate);
  const isRight =
    !!page.name.trim() &&
    active.length > 0 &&
    active.every(
      ({ label, type, options }) =>
        label.trim() && (type !== "choice" || options.length > 0)
    ) &&
    page.lines.every(isComplete);

  const small = (icon: IconName, label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 38,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.5 : 1,
      })}
    >
      <Icon name={icon} size={17} color={theme.muted} />
    </Pressable>
  );

  const fieldsPanel = (
    <Panel>
      <Text kind="heading">{t("forms.fields")}</Text>
      <Text tone="muted">{t("forms.fieldsText")}</Text>
      <View>
        {active.map((field, index) => (
          <View
            key={field.key}
            style={{ borderTopWidth: 1, borderColor: theme.edge }}
          >
            <Row gap={0}>
              <Pressable
                accessibilityRole="button"
                aria-expanded={open === field.key}
                onPress={() => setOpen(open === field.key ? null : field.key)}
                style={{ flex: 1, minHeight: 54, justifyContent: "center" }}
              >
                <Text kind="strong">{field.label || "…"}</Text>
                <Text kind="small" tone="muted" numberOfLines={1}>
                  {[
                    t(`forms.types.${field.type}`),
                    field.required && t("forms.required"),
                    field.from_partner && t("forms.fromPartner"),
                    field.default &&
                      t("forms.usual", {
                        value: writeNumber(
                          field.default,
                          field.type === "money"
                        ),
                      }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </Pressable>
              {canEdit &&
                index > 0 &&
                small("arrow-up", t("forms.up", { name: field.label }), () =>
                  moveField(field.key, -1)
                )}
              {canEdit &&
                small(
                  open === field.key ? "chevron-up" : "edit-2",
                  t("forms.change", { name: field.label }),
                  () => setOpen(open === field.key ? null : field.key)
                )}
            </Row>
            <Reveal open={canEdit && open === field.key}>
              <FieldSettings
                field={field}
                isOld={isOld(field.key)}
                onChange={(next) => changeField(field.key, next)}
                onRemove={() => {
                  setOpen(null);
                  removeField(field.key);
                }}
              />
            </Reveal>
          </View>
        ))}
      </View>
      {canEdit && (
        <Row>
          <Button icon="plus" label={t("forms.addField")} onPress={addField} />
        </Row>
      )}
    </Panel>
  );

  const numberSelect = (
    label: string,
    value: string | null,
    onChange: (key: string | null) => void,
    isOptional?: boolean
  ) => (
    <View style={{ flexGrow: 1, flexBasis: wide ? "30%" : "100%" }}>
      <Select
        label={label}
        options={[
          ...(isOptional ? [{ value: "", label: t("forms.nothing") }] : []),
          ...numbers.map(({ key, label }) => ({ value: key, label })),
        ]}
        value={value ?? (isOptional ? "" : null)}
        onChange={(key) => onChange(key || null)}
      />
    </View>
  );

  const linesPanel = (
    <Panel>
      <Text kind="heading">{t("forms.price")}</Text>
      <Text tone="muted">{t("forms.priceText")}</Text>
      {page.lines.map((line, index) => (
        <View
          key={index}
          style={{
            gap: 10,
            padding: 12,
            borderRadius: RADIUS.control,
            backgroundColor: theme.sunken,
          }}
          pointerEvents={canEdit ? "auto" : "none"}
        >
          <Row gap={4}>
            <View style={{ flex: 1 }}>
              <Field
                name={t("forms.lineName")}
                placeholder={t("forms.lineName")}
                value={line.label}
                maxLength={60}
                onChangeText={(label) => changeLine(index, { label })}
                style={{ backgroundColor: theme.surface }}
              />
            </View>
            {index > 0 &&
              small("arrow-up", t("forms.up", { name: line.label }), () =>
                moveLine(index)
              )}
            {small("trash-2", t("forms.removeLine", { name: line.label }), () =>
              set({ lines: page.lines.filter((_, at) => at !== index) })
            )}
          </Row>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            <View style={{ flexGrow: 1, flexBasis: wide ? "30%" : "100%" }}>
              <Select
                label={t("forms.kind")}
                options={KINDS.map((kind) => ({
                  value: kind,
                  label: t(`forms.kinds.${kind}`),
                }))}
                value={line.kind}
                onChange={(kind) =>
                  changeLine(index, {
                    kind,
                    amount: null,
                    quantity: null,
                    rate: null,
                    included: null,
                  })
                }
              />
            </View>
            {line.kind === "fixed" &&
              numberSelect(t("forms.amount"), line.amount, (amount) =>
                changeLine(index, { amount })
              )}
            {line.kind === "per_unit" && (
              <>
                {numberSelect(t("forms.quantity"), line.quantity, (quantity) =>
                  changeLine(index, { quantity })
                )}
                {numberSelect(t("forms.rate"), line.rate, (rate) =>
                  changeLine(index, { rate })
                )}
                {numberSelect(
                  t("forms.included"),
                  line.included,
                  (included) => changeLine(index, { included }),
                  true
                )}
              </>
            )}
            {line.kind === "percent" &&
              numberSelect(t("forms.percent"), line.rate, (rate) =>
                changeLine(index, { rate })
              )}
          </View>
          <Text kind="small" tone="muted">
            {t(`forms.kindTexts.${line.kind}`)}
          </Text>
          <Toggle
            label={t("forms.subtract")}
            value={line.subtract}
            onChange={(subtract) => changeLine(index, { subtract })}
          />
        </View>
      ))}
      {canEdit && (
        <Row wrap>
          <Button
            icon="plus"
            label={t("forms.addLine")}
            disabled={!numbers.length || page.lines.length >= 20}
            onPress={() =>
              set({
                lines: [
                  ...page.lines,
                  {
                    kind: "fixed",
                    label: "",
                    amount: null,
                    quantity: null,
                    rate: null,
                    included: null,
                    subtract: false,
                  },
                ],
              })
            }
          />
          {!numbers.length && (
            <Text kind="small" tone="muted">
              {t("forms.needsNumbers")}
            </Text>
          )}
        </Row>
      )}
    </Panel>
  );

  return (
    <View style={{ gap: 14 }}>
      <DraftNotice
        open={wasKept}
        onDiscard={() => {
          setPage(start);
          setWasKept(false);
        }}
      />
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          alignItems: wide ? "flex-start" : "stretch",
          gap: 14,
        }}
      >
        <View style={{ flex: wide ? 1.5 : undefined, gap: 14 }}>
          <Panel>
            <Field
              label={t("forms.name")}
              editable={canEdit}
              value={page.name}
              maxLength={40}
              onChangeText={(name) => set({ name })}
            />
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={t("forms.icon")}
              pointerEvents={canEdit ? "auto" : "none"}
              style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}
            >
              {ICONS.map((icon) => (
                <Pressable
                  key={icon}
                  accessibilityRole="radio"
                  accessibilityLabel={icon}
                  aria-checked={page.icon === icon}
                  onPress={() => set({ icon })}
                  style={{
                    width: 44,
                    height: 44,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: RADIUS.control,
                    backgroundColor:
                      page.icon === icon ? theme.accent : "transparent",
                  }}
                >
                  <Icon
                    name={icon}
                    size={20}
                    color={page.icon === icon ? theme.onAccent : theme.muted}
                  />
                </Pressable>
              ))}
            </View>
          </Panel>
          {fieldsPanel}
          {linesPanel}
        </View>
        <View style={{ flex: wide ? 1 : undefined, gap: 14 }}>
          <TryIt form={page} />
          <Reveal open={!!error} gap={14}>
            <Notice>{error?.message}</Notice>
          </Reveal>
          {canEdit && (
            <>
              <Button
                kind="main"
                roomy
                icon="check"
                label={t("common.save")}
                disabled={!isRight || !isChanged}
                busy={isSaving}
                onPress={() =>
                  onSave(
                    {
                      ...page,
                      name: page.name.trim(),
                      fields: page.fields.map((one) => ({
                        ...one,
                        label: one.label.trim(),
                      })),
                      lines: page.lines.map((one) => ({
                        ...one,
                        label: one.label.trim(),
                      })),
                    },
                    forget
                  )
                }
              />
              <Text kind="small" tone="muted">
                {t("forms.pastText")}
              </Text>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

/** Puts numbers in the form as it is now, to see the price before saving it. */
function TryIt({ form }: { form: FormIn }) {
  const { t } = useTranslation();
  const used = new Set(
    form.lines.flatMap(({ amount, quantity, rate, included }) => [
      amount,
      quantity,
      rate,
      included,
    ])
  );
  const fields = form.fields.filter(({ key }) => used.has(key));
  const [written, setWritten] = useState<Written>({});
  const all: Written = Object.fromEntries(
    fields.map((field) => [
      field.key,
      written[field.key] ?? writeNumber(field.default, field.type === "money"),
    ])
  );
  const { values } = readWritten(fields, all);
  const { lines, total } = priceOf(form, values, [], null);
  return (
    <Panel>
      <Text kind="heading">{t("forms.try")}</Text>
      <Text tone="muted">{t("forms.tryText")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {fields.map((field) => (
          <View key={field.key} style={{ flexGrow: 1, flexBasis: "44%" }}>
            <FieldInput
              field={{ ...field, required: false }}
              value={all[field.key]}
              onChange={(value) =>
                setWritten({ ...written, [field.key]: value })
              }
            />
          </View>
        ))}
      </View>
      <Bill lines={lines} total={total} />
    </Panel>
  );
}

function FieldSettings({
  field,
  isOld,
  onChange,
  onRemove,
}: {
  field: FormField;
  isOld: boolean;
  onChange: (next: Partial<FormField>) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const isNumber = isNumeric(field);
  const [usual, setUsual] = useState(
    writeNumber(field.default, field.type === "money")
  );
  const [options, setOptions] = useState(field.options.join("\n"));
  return (
    <View style={{ gap: 12, paddingBottom: 16 }}>
      <Field
        label={t("forms.label")}
        value={field.label}
        maxLength={60}
        onChangeText={(label) => onChange({ label })}
      />
      {isOld ? (
        <Text kind="small" tone="muted">
          {t("forms.typeStays", { type: t(`forms.types.${field.type}`) })}
        </Text>
      ) : (
        <Select
          label={t("forms.type")}
          options={TYPES.map((type) => ({
            value: type,
            label: t(`forms.types.${type}`),
          }))}
          value={field.type}
          onChange={(type) => {
            setUsual("");
            onChange({
              type,
              default: "",
              unit: "",
              from_partner: false,
            });
          }}
        />
      )}
      {field.type === "choice" && (
        <Field
          label={t("forms.options")}
          hint={t("forms.optionsHint")}
          multiline
          value={options}
          onChangeText={(text) => {
            setOptions(text);
            const all = text
              .split("\n")
              .map((one) => one.trim().slice(0, 60))
              .filter(Boolean);
            onChange({ options: [...new Set(all)].slice(0, 50) });
          }}
          style={{ minHeight: 90, textAlignVertical: "top" }}
        />
      )}
      {field.type === "number" && (
        <Field
          label={t("forms.unit")}
          placeholder="km, h, un"
          value={field.unit}
          maxLength={10}
          onChangeText={(unit) => onChange({ unit })}
        />
      )}
      {isNumber && (
        <Field
          label={t("forms.usualValue")}
          hint={t("forms.usualHint")}
          keyboardType="decimal-pad"
          value={usual}
          onChangeText={(text) => {
            setUsual(text);
            const value = readNumber(text, field.type === "money" ? 2 : 3);
            if (value !== null) onChange({ default: value });
          }}
        />
      )}
      <Field
        label={t("forms.help")}
        hint={t("forms.helpHint")}
        value={field.help}
        maxLength={200}
        onChangeText={(help) => onChange({ help })}
      />
      {isNumber && (
        <Toggle
          label={t("forms.fromPartner")}
          hint={t("forms.fromPartnerHint")}
          value={field.from_partner}
          onChange={(from_partner) => onChange({ from_partner })}
        />
      )}
      <Toggle
        label={t("forms.required")}
        value={field.required}
        onChange={(required) => onChange({ required })}
      />
      <Toggle
        label={t("forms.inList")}
        value={field.in_list}
        onChange={(in_list) => onChange({ in_list })}
      />
      <Row>
        <Button
          kind="danger"
          icon="trash-2"
          label={t("forms.removeField")}
          onPress={onRemove}
        />
      </Row>
      {isOld && (
        <Text kind="small" tone="muted">
          {t("forms.removeText")}
        </Text>
      )}
    </View>
  );
}

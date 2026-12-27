import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import {
  useCategories,
  useForms,
  usePartners,
  useSaveExpense,
  useSavePartner,
  useSaveService,
} from "@/lib/data";
import { useRights } from "@/lib/company";
import { fullDay, today } from "@/lib/dates";
import { money, number } from "@/lib/money";
import { priceOf } from "@/lib/price";
import { type Job, changeOf } from "@/lib/jobs";
import { useReadings } from "@/lib/readings";
import { useTheme } from "@/lib/theme";
import type { Draft, ExpenseIn, Form, ServiceIn } from "@/lib/types";
import { ExpenseForm } from "./ExpenseForm";
import { Plate, StatusMark, aligned } from "./Marks";
import { Reveal } from "./motion";
import { ServiceEditor } from "./ServiceEditor";
import { SetupCard, isSetup } from "./SetupCard";
import { What } from "./What";
import { AdjustDraft, type AskForChange } from "./AdjustWithAi";
import { Pulse } from "./MediaButtons";
import { Button, Icon, type IconName, Notice, Panel, Row, Text } from "./ui";
import { Failed } from "./Toasts";

export interface Reading {
  captureId: string;
  position: number;
  draft: Draft;
  /** In another visit */
  settled?: "saved" | "left";
}

/** What was saved or left out in this visit, for when the person comes back to this page
 * after correcting one of them in another */
const settled: Record<string, "saved" | "left"> = {};

const keyOf = ({ captureId, position }: Reading) => `${captureId}.${position}`;

export const toService = (
  { draft }: Pick<Reading, "draft">,
  form: Form
): ServiceIn => ({
  form_id: form.id,
  status: draft.fields.status ?? "done",
  date: draft.fields.date ?? today(),
  partner_id: draft.fields.partner_id ?? null,
  values: draft.fields.values ?? {},
  extras: draft.fields.extras ?? [],
  agreed_total: draft.fields.agreed_total ?? null,
  notes: draft.fields.notes ?? "",
});

/** With what the AI changed since then, or what it was asked to change */
function newest(reading: Reading, change?: Job): Reading {
  if (!change?.replaces) return reading;
  const drafts = change.found?.drafts ?? [];
  // It can also have only answered
  const position = drafts.findIndex(({ kind }) => kind !== "reply");
  return position < 0
    ? { ...reading, draft: change.replaces.draft }
    : { captureId: change.id, position, draft: drafts[position] };
}

const toExpense = ({ draft }: Reading): ExpenseIn => ({
  category: draft.fields.category ?? "",
  date: draft.fields.date ?? today(),
  amount: draft.fields.amount ?? "",
  description: draft.fields.description ?? "",
  supplier: draft.fields.supplier ?? "",
  paid: draft.fields.paid ?? true,
});

/** Nothing to look at: every number agrees and all of it was easy to read */
const isSure = ({ draft }: Reading) =>
  !isSetup(draft) && !draft.problems.length && !draft.unsure.length;

/**
 * What the AI read, to confirm one by one or all at once. Nothing is in the company until
 * someone presses save.
 */
export function Drafts({
  readings: given,
  onDone,
  onAllDone,
  onReview,
}: {
  readings: Reading[];
  /** Of each one that was saved or left out */
  onDone?: (reading: Reading, how: "saved" | "left") => void;
  onAllDone?: (kind: Draft["kind"], how: "saved" | "left") => void;
  /** Where the page to correct it is the one that is open */
  onReview?: (draft: Draft) => void;
}) {
  const { t } = useTranslation();
  const forms = useForms().data;
  const [done, setDone] = useState(() => ({
    ...Object.fromEntries(
      given.flatMap((one) => (one.settled ? [[keyOf(one), one.settled]] : []))
    ),
    ...settled,
  }));
  // One that took the place of another can come later
  const gone = given.filter((one) => one.settled && !done[keyOf(one)]);
  if (gone.length) {
    setDone({
      ...done,
      ...Object.fromEntries(gone.map((one) => [keyOf(one), one.settled!])),
    });
  }
  const [open, setOpen] = useState<string | null>(null);
  const [failed, setFailed] = useState<Record<string, string>>({});
  const { jobs, start, forget } = useReadings();
  const [isSavingAll, setIsSavingAll] = useState(false);
  const saveService = useSaveService();
  const saveExpense = useSaveExpense();
  if (!forms) return null;

  const readings = given.map((original) => {
    const key = keyOf(original);
    const change = changeOf(jobs, key);
    return { ...newest(original, change), key, original, change };
  });
  type Item = (typeof readings)[number];
  const left = readings.filter(({ key }) => !done[key]);
  const sure = left.filter(
    (one) => isSure(one) && one.change?.state !== "reading"
  );
  const replies = left.filter(({ draft }) => draft.kind === "reply").length;
  const isAnswer = left.every(({ draft }) =>
    ["reply", "found"].includes(draft.kind)
  );
  const saved = readings.filter(({ key }) => done[key] === "saved").length;
  const finish = (item: Item, how: "saved" | "left") => {
    settled[item.key] = how;
    setDone((now) => ({ ...now, [item.key]: how }));
    setOpen(null);
    if (item.change) forget(item.change.id);
    onDone?.(item.original, how);
    if (left.length === 1) onAllDone?.(item.draft.kind, how);
  };
  const ask =
    ({ key }: Item): AskForChange =>
    (draft, media, note) => {
      setOpen(null);
      start(media, note, { replaces: { key, draft } });
    };
  const formOf = ({ draft }: Reading) =>
    forms.find(({ id }) => id === draft.fields.form_id) ??
    forms.find(({ archived }) => !archived)!;

  const saveAll = async () => {
    setIsSavingAll(true);
    for (const reading of sure) {
      const { captureId, position, draft } = reading;
      const { id } = draft.fields;
      // What the AI got right is only counted in what is new
      const capture = id ? undefined : { id: captureId, position };
      try {
        if (draft.kind === "expense") {
          await saveExpense.mutateAsync({
            id,
            expense: { ...toExpense(reading), capture },
          });
        } else {
          await saveService.mutateAsync({
            id,
            ...toService(reading, formOf(reading)),
            capture,
          });
        }
        finish(reading, "saved");
      } catch (error) {
        setFailed((now) => ({
          ...now,
          [reading.key]: (error as Error).message,
        }));
      }
    }
    setIsSavingAll(false);
  };

  return (
    <View style={{ gap: 12 }}>
      <Row wrap style={{ justifyContent: "space-between" }}>
        <Text kind="heading" accessibilityLiveRegion="polite">
          {left.length
            ? // An answer has nothing to review
              t(isAnswer ? "capture.results" : "capture.found", {
                count: left.length - (isAnswer ? replies : 0) || left.length,
              })
            : t("capture.saved", { count: saved })}
        </Text>
        {sure.length > 1 && (
          <Button
            kind="main"
            icon="check"
            label={t("capture.saveSure", { count: sure.length })}
            busy={isSavingAll}
            onPress={saveAll}
          />
        )}
      </Row>
      {readings.map((reading) => {
        const { key, change } = reading;
        const isChanging = change?.state === "reading";
        // Another one, and not the same with something written
        const version = `${change?.id}.${change?.state}`;
        return (
          <Reveal key={key} open={!done[key]} gap={12}>
            {change && (
              <View style={{ marginBottom: 10 }}>
                <ChangeState job={change} />
              </View>
            )}
            <View
              pointerEvents={isChanging ? "none" : "auto"}
              style={{ opacity: isChanging ? 0.5 : 1 }}
            >
              {isSetup(reading.draft) ? (
                <SetupCard
                  key={version}
                  draft={reading.draft}
                  onAsk={ask(reading)}
                  onDone={(how) => finish(reading, how)}
                  onReview={onReview}
                />
              ) : (
                <DraftCard
                  key={version}
                  onAsk={ask(reading)}
                  reading={reading}
                  form={formOf(reading)}
                  forms={forms}
                  isOpen={open === key}
                  problem={failed[key]}
                  onToggle={() => setOpen(open === key ? null : key)}
                  onDone={(how) => finish(reading, how)}
                />
              )}
            </View>
          </Reveal>
        );
      })}
    </View>
  );
}

/** What happened with the change that was asked */
function ChangeState({ job }: { job: Job }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { retry, canRetry } = useReadings();
  if (job.state === "reading") {
    return (
      <Row gap={10}>
        <Pulse color={theme.accent} />
        <Text kind="strong" accessibilityLiveRegion="polite">
          {t("adjust.working")}
        </Text>
      </Row>
    );
  }
  if (job.state === "failed") {
    return (
      <View style={{ gap: 8 }}>
        <Notice tone="late">{job.problem ?? ""}</Notice>
        {canRetry(job.id) && (
          <Row style={{ justifyContent: "flex-end" }}>
            <Button
              icon="refresh-cw"
              label={t("common.tryAgain")}
              onPress={() => retry(job.id)}
            />
          </Row>
        )}
      </View>
    );
  }
  const answer = job.found?.drafts.find(({ kind }) => kind === "reply");
  return answer ? (
    <Notice tone="late">{answer.fields.text ?? ""}</Notice>
  ) : null;
}

function DraftCard({
  reading,
  form,
  forms,
  isOpen,
  problem,
  onToggle,
  onAsk,
  onDone,
}: {
  reading: Reading;
  form: Form;
  forms: Form[];
  isOpen: boolean;
  problem?: string;
  onToggle: () => void;
  onAsk: AskForChange;
  onDone: (how: "saved" | "left") => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { changesAll } = useRights();
  const { draft, captureId, position } = reading;
  const { id } = draft.fields;
  const capture = id ? undefined : { id: captureId, position };
  const partners = usePartners().data ?? [];
  const categories = useCategories().data ?? [];
  const saveService = useSaveService(id);
  const saveExpense = useSaveExpense();
  const addPartner = useSavePartner();
  const [partnerId, setPartnerId] = useState<string | null>(null);

  const isExpense = draft.kind === "expense";
  const service = toService(reading, form);
  if (partnerId) service.partner_id = partnerId;
  const total = isExpense
    ? (draft.fields.amount ?? "0")
    : priceOf(form, service.values, service.extras, service.agreed_total).total;
  const values = form.fields.filter(({ key }) => service.values[key]);
  const plate = values.find(({ type }) => type === "plate");
  const places = values.filter(({ type }) => type === "place");
  const others = values
    .filter((field) => field !== plate && field.type !== "place")
    .map(({ key, label, type, unit }) => {
      const value = service.values[key];
      if (value === true) return label;
      if (type === "money") return `${label}: ${money(String(value))}`;
      if (type === "number") {
        return `${label}: ${number(String(value))} ${unit}`.trim();
      }
      return `${label}: ${value}`;
    });
  const partner =
    partners.find(({ id }) => id === service.partner_id)?.name ??
    draft.partner_name;
  const category = categories.find(({ key }) => key === draft.fields.category);
  const adjust = (current: () => Draft["fields"]) => (
    <AdjustDraft
      onAsk={onAsk}
      current={() => ({ ...draft, fields: { ...draft.fields, ...current() } })}
    />
  );
  const looks = draft.problems.length > 0 || draft.unsure.length > 0;

  return (
    <Panel style={{ borderColor: looks ? theme.late : theme.edge }}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={isOpen}
        onPress={onToggle}
        style={{ flexDirection: "row", gap: 12 }}
      >
        <Icon
          name={(isExpense ? "shopping-bag" : form.icon) as IconName}
          size={20}
          color={theme.accent}
        />
        <View style={{ flex: 1, gap: 5 }}>
          {!!id && (
            <Text kind="small" tone="muted">
              {t(isExpense ? "setup.changeExpense" : "setup.changeService")}
            </Text>
          )}
          <Text kind="strong">
            {[
              isExpense ? (category?.label ?? t("expense.one")) : form.name,
              isExpense ? draft.fields.supplier : partner,
              fullDay(service.date),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          {places.length > 0 && !isExpense && (
            <Text>
              {places.map(({ key }) => service.values[key]).join(" → ")}
            </Text>
          )}
          {isExpense && !!draft.fields.description && (
            <Text>{draft.fields.description}</Text>
          )}
          {!isExpense && (
            <Row wrap>
              {plate && <Plate>{String(service.values[plate.key])}</Plate>}
              <StatusMark status={service.status} />
            </Row>
          )}
          {draft.changes?.map((one) => (
            <What key={one.field + one.label} change={one} />
          ))}
          {!id && !isExpense && others.length > 0 && (
            <Text kind="small" tone="muted">
              {others.join(" · ")}
            </Text>
          )}
        </View>
        <Text kind="figure" style={[{ fontSize: 20 }, aligned]}>
          {money(total)}
        </Text>
      </Pressable>

      {looks && (
        <View style={{ gap: 4 }}>
          {draft.problems.map((code) => (
            <Row key={code} gap={6}>
              <Icon name="alert-triangle" size={14} color={theme.late} />
              <Text kind="small" style={{ flex: 1 }}>
                {t(`capture.problems.${code as "NO_DATE"}`, {
                  written: money(draft.written_total ?? 0),
                  calculated: money(total),
                })}
              </Text>
            </Row>
          ))}
          {!draft.problems.length && (
            <Row gap={6}>
              <Icon name="eye" size={14} color={theme.late} />
              <Text kind="small" style={{ flex: 1 }}>
                {t("capture.unsureOf", {
                  what: draft.unsure
                    .map(
                      (key) =>
                        form.fields.find((field) => field.key === key)?.label ??
                        t(`capture.names.${key as "total"}`, {
                          defaultValue: key,
                        })
                    )
                    .join(", "),
                })}
              </Text>
            </Row>
          )}
        </View>
      )}
      {!!draft.partner_name && !partnerId && changesAll && !isExpense && (
        <Row wrap>
          <Text kind="small" tone="muted" style={{ flexShrink: 1 }}>
            {t("capture.newPartner", { name: draft.partner_name })}
          </Text>
          <Button
            icon="plus"
            label={t("common.register")}
            busy={addPartner.isPending}
            onPress={() =>
              addPartner.mutate(
                { name: draft.partner_name, contact: "", notes: "", rates: {} },
                { onSuccess: ({ id }) => setPartnerId(id) }
              )
            }
          />
        </Row>
      )}
      {!!problem && <Notice>{problem}</Notice>}

      <Reveal open={!isOpen} gap={12}>
        <Row wrap style={{ justifyContent: "flex-end" }}>
          <Button
            label={t("capture.leaveOut")}
            onPress={() => onDone("left")}
          />
          <Button icon="edit-2" label={t("common.review")} onPress={onToggle} />
          {!looks && (
            <Button
              kind="main"
              icon="check"
              label={t("common.save")}
              busy={saveService.isPending || saveExpense.isPending}
              onPress={() =>
                isExpense
                  ? saveExpense.mutate(
                      { id, expense: { ...toExpense(reading), capture } },
                      { onSuccess: () => onDone("saved") }
                    )
                  : saveService.mutate(
                      { ...service, capture },
                      { onSuccess: () => onDone("saved") }
                    )
              }
            />
          )}
        </Row>
      </Reveal>
      <Failed
        error={isOpen ? null : (saveService.error ?? saveExpense.error)}
      />
      {isOpen &&
        (isExpense ? (
          <ExpenseForm
            expense={toExpense(reading)}
            isSaving={saveExpense.isPending}
            error={saveExpense.error}
            aside={adjust}
            onSave={(expense) =>
              saveExpense.mutate(
                { id, expense: { ...expense, capture } },
                { onSuccess: () => onDone("saved") }
              )
            }
          />
        ) : (
          <ServiceEditor
            key={partnerId}
            forms={forms}
            service={service}
            unsure={draft.unsure}
            capture={capture}
            isSaving={saveService.isPending}
            error={saveService.error}
            aside={(_, current) => adjust(current)}
            onSave={(body) =>
              saveService.mutate(body, { onSuccess: () => onDone("saved") })
            }
          />
        ))}
    </Panel>
  );
}

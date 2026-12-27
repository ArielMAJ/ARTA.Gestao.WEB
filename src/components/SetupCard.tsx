import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useCompany, useRights } from "@/lib/company";
import {
  useForms,
  useSaveForm,
  useSavePartner,
  useSaveSettings,
  useSettings,
} from "@/lib/data";
import { fullDay } from "@/lib/dates";
import { money, number } from "@/lib/money";
import { propose } from "@/lib/proposed";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import { type How, withCorrections } from "@/lib/ended";
import type { Draft, FormIn, PartnerIn, Setup, SetupKind } from "@/lib/types";
import { keyFrom } from "@/lib/values";
import { EndedMark } from "./EndedMark";
import { StatusMark } from "./Marks";
import { Reveal } from "./motion";
import { ShareButton } from "./CopyLink";
import { RoleSelect } from "./RoleSelect";
import { Failed } from "./Toasts";
import { AdjustDraft, type AskForChange } from "./AdjustWithAi";
import { What } from "./What";
import { Button, Field, Icon, type IconName, Panel, Row, Text } from "./ui";

const ICONS: Record<SetupKind, IconName> = {
  partner: "briefcase",
  category: "tag",
  form: "clipboard",
  field: "edit-3",
  glossary: "book-open",
  company: "home",
  remove: "trash-2",
  restore: "rotate-ccw",
  invite: "user-plus",
  uninvite: "user-x",
  role: "shield",
  leave: "user-minus",
  reply: "message-circle",
  found: "search",
};
/** Who has access, and what is deleted, isn't something to describe better */
const WITH_AI: SetupKind[] = [
  "partner",
  "category",
  "form",
  "field",
  "glossary",
  "company",
];
const REMOVES: SetupKind[] = ["remove", "uninvite", "leave"];

export const isSetup = (draft: Draft): draft is Draft & { kind: SetupKind } =>
  draft.kind in ICONS;

/**
 * What isn't a service or an expense: something to register, change or delete, or an
 * answer. The short ones are corrected here, and the others in their own page.
 */
export function SetupCard({
  draft,
  ended,
  isKept = false,
  onAsk,
  onDone,
  onReview,
}: {
  draft: Draft & { kind: SetupKind };
  /** In a conversation, where it stays */
  ended?: How;
  /** An answer that can't be closed */
  isKept?: boolean;
  onAsk: AskForChange;
  onDone: OnDone;
  /** Where the page to correct it is the one that is open */
  onReview?: (draft: Draft) => void;
}) {
  const { kind } = draft;
  if (kind === "found") {
    return (
      <FoundCard
        fields={draft.fields}
        onClose={isKept ? undefined : () => onDone("left")}
      />
    );
  }
  return (
    <ToConfirm
      draft={{ ...draft, kind }}
      ended={ended}
      isKept={isKept}
      onAsk={onAsk}
      onDone={onDone}
      onReview={onReview}
    />
  );
}

type Changing = Exclude<SetupKind, "found">;
type OnDone = (how: How, final?: Partial<Draft>) => void;

function ToConfirm({
  draft,
  ended,
  isKept,
  onAsk,
  onDone,
  onReview,
}: {
  draft: Draft & { kind: Changing };
  ended?: How;
  isKept: boolean;
  onAsk: AskForChange;
  onDone: OnDone;
  onReview?: (draft: Draft) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { kind } = draft;
  const [written, setFields] = useState(draft.fields);
  // Also what was corrected in its own page
  const fields = ended ? draft.fields : written;
  const [isOpen, setIsOpen] = useState(false);
  const [invitation, setInvitation] = useState<string | null>(null);
  const company = useCompany();
  const { isAdmin } = useRights();
  const save = useApply(draft.kind, fields);
  const set = (next: Partial<Setup>) => setFields({ ...fields, ...next });

  const isNew = !fields.id;
  const about = useAbout(kind, fields, isNew);
  const name =
    kind === "invite"
      ? fields.email
      : kind === "glossary" || kind === "reply"
        ? ""
        : draft.name ||
          (fields.label ?? fields.form?.name ?? fields.name ?? "");
  const title =
    !isNew && (kind === "partner" || kind === "category")
      ? t(`setup.${kind}Change`)
      : t(`setup.${kind}`);

  const finish = (how: How) =>
    onDone(how, { fields, changes: withCorrections(draft, fields) });
  const confirm = () =>
    save.mutate(undefined, {
      onSuccess: (link) => {
        toast.show(t("setup.done"), "info");
        // It is only shown once
        if (link) setInvitation(link);
        else finish("saved");
      },
    });
  /** The ones with many fields are corrected where they always are */
  const page =
    kind === "partner"
      ? (`partners/${fields.id ?? "new"}` as const)
      : kind === "form" || kind === "field"
        ? (`forms/${fields.id ?? "new"}` as const)
        : null;
  const isShort = [
    "category",
    "glossary",
    "company",
    "invite",
    "role",
  ].includes(kind);
  const edit = () => {
    if (!page) return setIsOpen(!isOpen);
    if (onReview) return onReview({ ...draft, fields });
    propose(
      page,
      kind === "partner" ? partnerOf(fields) : fields.form,
      (saved) => {
        const now =
          kind === "partner"
            ? { ...fields, ...(saved as PartnerIn) }
            : { ...fields, form: saved as FormIn };
        onDone("saved", {
          fields: now,
          changes: withCorrections(draft, now),
        });
      }
    );
    router.navigate(
      (page[0] === "p" ? `/${page}` : `/settings/${page}`) as "/"
    );
  };

  if (kind === "reply") {
    return (
      <Panel>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Icon name={ICONS.reply} size={20} color={theme.accent} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text kind="small" tone="muted">
              {title}
            </Text>
            {draft.problems.includes("NOT_DONE") && (
              <Text tone="danger">{t("setup.askAgain")}</Text>
            )}
            <Text selectable>
              {fields.text?.replace(/\*\*(.+?)\*\*/g, "$1")}
            </Text>
          </View>
        </View>
        {!isKept && (
          <Row style={{ justifyContent: "flex-end" }}>
            <Button label={t("common.close")} onPress={() => onDone("left")} />
          </Row>
        )}
      </Panel>
    );
  }
  const showsEditor = isOpen && !ended;
  return (
    <Panel style={ended && { backgroundColor: "transparent" }}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Icon
          name={ICONS[kind]}
          size={20}
          color={
            ended
              ? theme.muted
              : REMOVES.includes(kind)
                ? theme.danger
                : theme.accent
          }
        />
        <View style={{ flex: 1, gap: 4 }}>
          <Text kind="small" tone="muted">
            {title}
          </Text>
          {!!name && <Text kind="heading">{name}</Text>}
          {!showsEditor &&
            draft.changes?.map((one) => (
              <What key={one.field + one.label + one.before} change={one} />
            ))}
          {about.filter(Boolean).map((line) => (
            <Text key={line}>{line}</Text>
          ))}
          {(kind === "remove" || kind === "leave") && (
            <Reveal open={!ended} gap={4}>
              <Text kind="small" tone="muted">
                {t(`setup.${kind}Text`)}
              </Text>
            </Reveal>
          )}
        </View>
      </View>
      {showsEditor && (
        <View style={{ gap: 10 }}>
          {kind === "category" && (
            <Field
              label={t("history.fields.name")}
              value={fields.label ?? ""}
              maxLength={40}
              onChangeText={(label) => set({ label })}
            />
          )}
          {kind === "glossary" && (
            <Field
              label={t("history.fields.vocabulary")}
              multiline
              value={fields.text ?? ""}
              maxLength={4000}
              onChangeText={(text) => set({ text })}
            />
          )}
          {kind === "company" &&
            (["name", "phone", "city"] as const).map((key) => (
              <Field
                key={key}
                label={t(`history.fields.${key}`)}
                value={fields[key] ?? ""}
                maxLength={key === "name" ? 120 : key === "city" ? 80 : 30}
                onChangeText={(text) => set({ [key]: text })}
              />
            ))}
          {kind === "invite" && (
            <Field
              label={t("common.email")}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              value={fields.email ?? ""}
              onChangeText={(email) => set({ email: email.trim() })}
            />
          )}
          {(kind === "invite" || kind === "role") && (
            <RoleSelect
              value={fields.role ?? "staff"}
              roles={isAdmin ? ["staff", "manager", "admin"] : ["staff"]}
              onChange={(role) => set({ role })}
            />
          )}
        </View>
      )}
      <Failed error={save.error} />
      <Reveal open={!!ended} gap={12}>
        {ended && <EndedMark how={ended} kind={kind} isNew={isNew} />}
      </Reveal>
      <Reveal open={!ended} gap={12}>
        {invitation ? (
          <View style={{ gap: 12 }}>
            <Text kind="small" tone="muted">
              {t("team.linkText", { email: fields.email })}
            </Text>
            <Row wrap style={{ justifyContent: "flex-end" }}>
              <ShareButton
                kind="main"
                link={invitation}
                text={t("team.shareText", { company: company.name })}
                label={t("team.share")}
              />
              <Button
                label={t("setup.finish")}
                onPress={() => finish("saved")}
              />
            </Row>
          </View>
        ) : (
          <Row wrap style={{ justifyContent: "flex-end" }}>
            <Button
              label={t("capture.leaveOut")}
              onPress={() => finish("left")}
            />
            {WITH_AI.includes(kind) && (
              <AdjustDraft
                onAsk={onAsk}
                current={() => ({ ...draft, fields })}
              />
            )}
            {(!!page || isShort) && !isOpen && (
              <Button icon="edit-2" label={t("common.review")} onPress={edit} />
            )}
            <Button
              kind={REMOVES.includes(kind) ? "danger" : "main"}
              icon="check"
              label={t(
                isNew && kind !== "invite" ? "common.save" : "setup.confirm"
              )}
              disabled={!save.isReady}
              busy={save.isPending}
              onPress={confirm}
            />
          </Row>
        )}
      </Reveal>
    </Panel>
  );
}

const FOUND: Partial<Record<Setup["module"], IconName>> = {
  services: "clipboard",
  expenses: "shopping-bag",
  partners: "briefcase",
};

/** What someone was looking for. Pressing it opens it. */
function FoundCard({
  fields,
  onClose,
}: {
  fields: Draft["fields"];
  /** Without it, it stays: it is part of the conversation */
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { module = "services", id, name, date, total, status, paid } = fields;
  const about = [
    date && fullDay(date),
    total && money(total),
    paid !== undefined && t(paid ? "expense.paid" : "expense.toPay"),
    fields.contact,
  ];
  return (
    <Panel style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.navigate(`/${module}/${id}` as "/")}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          minHeight: 44,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon
          name={FOUND[module] ?? ICONS.found}
          size={20}
          color={theme.accent}
        />
        <View style={{ flex: 1, gap: 3 }}>
          <Text kind="strong" tone="accent">
            {name}
          </Text>
          <Text kind="small" tone="muted">
            {about.filter(Boolean).join(" · ")}
          </Text>
          {status && <StatusMark status={status} />}
        </View>
      </Pressable>
      {onClose && (
        <Button iconOnly icon="x" label={t("common.close")} onPress={onClose} />
      )}
    </Panel>
  );
}

export const partnerOf = (fields: Partial<Setup>) => ({
  name: fields.name ?? "",
  contact: fields.contact ?? "",
  notes: fields.notes ?? "",
  rates: fields.rates ?? {},
});

/** What tells this one from the others, besides its name. */
function useAbout(kind: SetupKind, fields: Draft["fields"], isNew: boolean) {
  const { t } = useTranslation();
  const forms = useForms().data ?? [];
  if (kind === "invite") return [t(`roles.${fields.role ?? "staff"}`)];
  if (kind === "remove" || kind === "restore") {
    return [
      [fields.date && fullDay(fields.date), fields.total && money(fields.total)]
        .filter(Boolean)
        .join(" · "),
    ];
  }
  if (kind === "form") {
    return [fields.form?.fields.map(({ label }) => label).join(", ")];
  }
  if (kind === "field") return [fields.new?.join(", ")];
  if (kind !== "partner" || !isNew) return [];
  const rates = Object.entries(fields.rates ?? {}).flatMap(([id, prices]) => {
    const form = forms.find((one) => one.id === id);
    const found = (form?.fields ?? [])
      .filter(({ key }) => prices[key])
      .map(({ key, label, type }) =>
        [
          label,
          type === "money" ? money(prices[key]) : number(prices[key]),
        ].join(" ")
      );
    return found.length ? [`${form!.name}: ${found.join(", ")}`] : [];
  });
  return [fields.contact, ...rates];
}

/** Saves it as its own page does. An invitation answers with its link. */
function useApply(kind: SetupKind, fields: Draft["fields"]) {
  const { id: company } = useCompany();
  const { request } = useSession();
  const queries = useQueryClient();
  const isSetting =
    kind === "category" ||
    kind === "glossary" ||
    (kind === "remove" && fields.module === "categories");
  const settings = useSettings(isSetting).data;
  const savePartner = useSavePartner(fields.id);
  const saveForm = useSaveForm(fields.id);
  const saveSettings = useSaveSettings();
  const at = (path: string) => `/companies/${company}${path}`;

  const apply = async (): Promise<string | void> => {
    const id = fields.id;
    if (isSetting && settings) {
      const { categories, vocabulary } = settings;
      if (kind === "glossary") {
        await saveSettings.mutateAsync({
          categories,
          vocabulary: fields.text ?? "",
        });
        return;
      }
      const label = (fields.label ?? "").trim();
      const old =
        id ?? categories.find((one) => one.label === label)?.key ?? null;
      const next = {
        key: keyFrom(
          label,
          categories.map((one) => one.key)
        ),
        label,
        archived: false,
      };
      await saveSettings.mutateAsync({
        vocabulary,
        categories: old
          ? categories.map((one) =>
              one.key !== old
                ? one
                : kind === "remove"
                  ? { ...one, archived: true }
                  : { ...one, label, archived: false }
            )
          : [...categories, next],
      });
      return;
    }
    switch (kind) {
      case "partner":
        await savePartner.mutateAsync(partnerOf(fields));
        return;
      case "form":
      case "field":
        await saveForm.mutateAsync(fields.form!);
        return;
      case "company": {
        const { name, phone, city, color, currency } = fields;
        await request(at(""), {
          method: "PUT",
          body: { name, phone, city, color, currency },
        });
        return;
      }
      case "invite": {
        const { email, role } = fields;
        const made = await request<{ link: string }>(at("/invitations"), {
          body: { email, role },
        });
        return made.link;
      }
      case "uninvite":
        await request(at(`/invitations/${id}`), { method: "DELETE" });
        return;
      case "role":
        await request(at(`/team/${id}`), {
          method: "PUT",
          body: { role: fields.role },
        });
        return;
      case "leave":
        await request(at(`/team/${id}`), { method: "DELETE" });
        return;
      case "remove":
      case "restore": {
        const path = `/${fields.module}/${id}`;
        const isRemoved = kind === "remove";
        if (fields.module === "partners" || fields.module === "forms") {
          await request(at(`${path}/archive`), {
            method: "POST",
            query: { archived: isRemoved },
          });
        } else if (isRemoved) {
          await request(at(path), { method: "DELETE" });
        } else {
          await request(at(`${path}/restore`), { method: "POST" });
        }
      }
    }
  };
  const change = useMutation({
    mutationFn: apply,
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ["company", company] });
      if (kind === "company") {
        void queries.invalidateQueries({ queryKey: ["me"] });
      }
    },
  });
  return { ...change, isReady: !isSetting || !!settings };
}

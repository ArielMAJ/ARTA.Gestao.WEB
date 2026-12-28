import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useCompany } from "@/lib/company";
import { plainDay, sameDay } from "@/lib/dates";
import type { How } from "@/lib/ended";
import { newId } from "@/lib/new-id";
import { usePagePath } from "@/lib/page";
import {
  begun,
  isOver,
  isToConfirm,
  useClose,
  useHasSupport,
  useOpenTicket,
  useReopen,
  useSupport,
} from "@/lib/support";
import { useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { Draft, Ticket } from "@/lib/types";
import { EndedMark } from "./EndedMark";
import { MediaButtons } from "./MediaButtons";
import { Leaving, Reveal, softPress } from "./motion";
import { Failed } from "./Toasts";
import { Button, Field, Icon, Panel, Row, Sheet, Text } from "./ui";

/** There is something that the person didn't read yet */
export function NewsDot({ onSide }: { onSide?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      role="img"
      accessibilityLabel={t("support.news")}
      style={{
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: onSide ? theme.onSide : theme.accent,
      }}
    />
  );
}
export const useHasNews = () =>
  !!useSupport().data?.tickets.some(({ has_news }) => has_news);

/** Small, at the end of the menu: it is there for who looks for it, and with a dot when
 * the team answered. Questions are for the assistant. */
export function SupportLink({ onSide }: { onSide?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const hasNews = useHasNews();
  if (!useHasSupport()) return null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t("nav.support")}
      hitSlop={{ top: 6, left: 20, right: 20 }}
      onPress={() => router.navigate("/support" as "/")}
      style={({ pressed }) => ({
        alignSelf: "center",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 32,
        paddingHorizontal: 4,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text
        kind="small"
        tone="muted"
        style={onSide && { color: theme.onSideQuiet }}
      >
        {t("nav.support")}
      </Text>
      {hasNews && <NewsDot onSide={onSide} />}
    </Pressable>
  );
}

export function StageMark({ status }: Pick<Ticket, "status">) {
  const { t } = useTranslation();
  const theme = useTheme();
  const color =
    status === "solved"
      ? theme.income
      : status === "working"
        ? theme.accent
        : theme.muted;
  return (
    <View
      style={{
        alignSelf: "flex-start",
        paddingHorizontal: 9,
        paddingVertical: 2,
        borderRadius: 11,
        backgroundColor: `${color}1F`,
      }}
    >
      <Text kind="small" style={{ color }}>
        {t(`support.stages.${status}`)}
      </Text>
    </View>
  );
}

export function TicketRow({ ticket }: { ticket: Ticket }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { id, title, status, updated_at, solved_at, has_news } = ticket;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${title}, ${t(`support.stages.${status}`)}`}
      onPress={() => router.navigate(`/support/${id}` as "/")}
      style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }, softPress]}
    >
      <Panel style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1, gap: 7 }}>
          <Text kind="strong" numberOfLines={2}>
            {title}
          </Text>
          <Row wrap gap={10}>
            <StageMark status={status} />
            <Text kind="small" tone="muted">
              {isOver(ticket)
                ? plainDay(solved_at ?? updated_at)
                : sameDay(updated_at)}
            </Text>
          </Row>
        </View>
        {has_news && <NewsDot />}
        <Icon name="chevron-right" color={theme.muted} />
      </Panel>
    </Pressable>
  );
}

/** What was sent, and what they know with it. It is also in the card of the assistant */
function AlsoSent() {
  const { t } = useTranslation();
  return (
    <Text kind="small" tone="muted">
      {t("support.alsoSent")}
    </Text>
  );
}

/** Says what happened, by hand. */
export function NewTicketSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Leaving>{open && <NewTicketForm key="new" onClose={onClose} />}</Leaving>
  );
}

function NewTicketForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { id: company } = useCompany();
  const [ticket, setTicket] = useState(() => begun.of(company));
  const send = useOpenTicket();
  const change = (next: Partial<typeof ticket>) => {
    const now = { ...ticket, ...next };
    begun.keep(company, now);
    setTicket(now);
  };
  const { text, media } = ticket;
  return (
    <Sheet
      open
      title={t("support.open")}
      onClose={onClose}
      footer={
        <Button
          kind="main"
          roomy
          label={t("support.send")}
          busy={send.isPending}
          disabled={!text.trim() && !media.length}
          onPress={() =>
            send.mutate(
              { ...ticket, text: text.trim() },
              {
                onSuccess: () => {
                  begun.forget(company);
                  toast.show(t("support.sent"), "info");
                  onClose();
                },
              }
            )
          }
        />
      }
    >
      <Field
        label={t("support.what")}
        placeholder={t("support.example")}
        multiline
        value={text}
        maxLength={5000}
        onChangeText={(next) => change({ text: next })}
        style={{ minHeight: 110, textAlignVertical: "top" }}
      />
      <MediaButtons
        media={media}
        onChange={(next) => change({ media: next })}
        onProblem={toast.show}
      />
      <AlsoSent />
      <Failed error={send.error} />
    </Sheet>
  );
}

/** A ticket that the assistant prepared. It only goes when the person presses the button. */
export function TicketCard({
  draft,
  ended,
  onDone,
}: {
  draft: Draft;
  /** In a conversation, where it stays */
  ended?: How;
  onDone: (how: How, final?: Partial<Draft>) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const days = useSupport().data?.days;
  const [isOpen, setIsOpen] = useState(false);
  const [written, setFields] = useState(draft.fields);
  const [id] = useState(newId);
  const send = useOpenTicket();
  const fields = ended ? draft.fields : written;
  const { title = "", text = "", file_ids, kinds = [] } = fields;
  const link = ended === "saved" && draft.saved_id;
  const about = [
    ...new Set(kinds.map((kind) => t(`support.with.${kind}`))),
    !ended && days && t("support.within", { count: days }),
  ].filter(Boolean);
  return (
    <Panel style={ended && { backgroundColor: "transparent" }}>
      <Pressable
        disabled={!link}
        accessibilityRole={link ? "link" : undefined}
        onPress={() => router.navigate(`/support/${draft.saved_id}` as "/")}
        style={{ flexDirection: "row", gap: 12 }}
      >
        <Icon
          name="life-buoy"
          size={20}
          color={ended ? theme.muted : theme.accent}
        />
        <View style={{ flex: 1, gap: 4 }}>
          <Text kind="small" tone="muted">
            {t("support.one")}
          </Text>
          {(!isOpen || !!ended) && (
            <>
              <Text kind="heading" tone={link ? "accent" : undefined}>
                {title}
              </Text>
              <Text>{text}</Text>
            </>
          )}
          {about.length > 0 && (
            <Text kind="small" tone="muted">
              {about.join(" · ")}
            </Text>
          )}
        </View>
      </Pressable>
      <Reveal open={isOpen && !ended} gap={12}>
        <View style={{ gap: 10 }}>
          <Field
            label={t("support.title")}
            value={title}
            maxLength={120}
            onChangeText={(next) => setFields({ ...fields, title: next })}
          />
          <Field
            label={t("support.what")}
            multiline
            value={text}
            maxLength={5000}
            onChangeText={(next) => setFields({ ...fields, text: next })}
            style={{ minHeight: 96, textAlignVertical: "top" }}
          />
        </View>
      </Reveal>
      <Failed error={send.error} />
      <Reveal open={!!ended} gap={12}>
        {ended && <EndedMark how={ended} kind="ticket" />}
      </Reveal>
      <Reveal open={!ended} gap={12}>
        <View style={{ gap: 12 }}>
          <AlsoSent />
          <Row wrap style={{ justifyContent: "flex-end" }}>
            <Button
              label={t("capture.leaveOut")}
              onPress={() => onDone("left", { fields })}
            />
            {!isOpen && (
              <Button
                icon="edit-2"
                label={t("support.adjust")}
                onPress={() => setIsOpen(true)}
              />
            )}
            <Button
              kind="main"
              label={t("support.send")}
              busy={send.isPending}
              disabled={!title.trim() || !text.trim()}
              onPress={() =>
                send.mutate(
                  { id, title: title.trim(), text: text.trim(), file_ids },
                  {
                    onSuccess: () => onDone("saved", { fields, saved_id: id }),
                  }
                )
              }
            />
          </Row>
        </View>
      </Reveal>
    </Panel>
  );
}

/** Closed without an answer. It is offered again in the next visit */
const later = new Set<string>();

/** When someone comes back and something that they asked for is ready. Only over the first
 * page, where nothing is in the middle of being done. */
export function SolvedNotice() {
  const { t } = useTranslation();
  const isHome = usePagePath() === "/";
  const tickets = useSupport().data?.tickets;
  const [, setCount] = useState(0);
  const close = useClose();
  const reopen = useReopen();
  const ticket = isHome
    ? tickets?.find((one) => isToConfirm(one) && !later.has(one.id))
    : undefined;
  const leave = () => {
    if (ticket) later.add(ticket.id);
    setCount((count) => count + 1);
  };
  return (
    <Leaving>
      {ticket && (
        <Sheet
          key={ticket.id}
          open
          title={t("support.solved.title")}
          onClose={leave}
          footer={
            <>
              <Button
                kind="main"
                roomy
                label={t("support.solved.yes")}
                onPress={() => close(ticket.id)}
              />
              <Button
                roomy
                label={t("support.solved.no")}
                busy={reopen.isPending}
                onPress={() =>
                  reopen.mutate(ticket.id, {
                    onSuccess: () =>
                      router.navigate(`/support/${ticket.id}` as "/"),
                  })
                }
              />
            </>
          }
        >
          <Text kind="strong">{ticket.title}</Text>
          {!!ticket.answer && <Text>{ticket.answer}</Text>}
          <Failed error={reopen.error} />
        </Sheet>
      )}
    </Leaving>
  );
}

import { Redirect, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Actions } from "@/components/Actions";
import { Bubble, DayChip } from "@/components/Bubble";
import { SkeletonList } from "@/components/Marks";
import { useMediaInput } from "@/components/MediaButtons";
import { MessageBox } from "@/components/MessageBox";
import { Failed } from "@/components/Toasts";
import { Fetched, Icon, Panel, Row, Screen, Text } from "@/components/ui";
import { isNewDay, saidAt, sameDay } from "@/lib/dates";
import { useLimits } from "@/lib/me";
import type { Media } from "@/lib/media";
import { newId } from "@/lib/new-id";
import {
  isToConfirm,
  useClose,
  useHasSupport,
  useReopen,
  useReply,
  useTicket,
} from "@/lib/support";
import { useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { TicketMessage, WholeTicket } from "@/lib/types";

/** One ticket: how far it is, what was said, and where to answer. */
export default function TicketPage() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const has = useHasSupport();
  const ticket = useTicket(id);
  if (!has) return <Redirect href="/" />;
  return (
    <Screen
      title={ticket.data?.title ?? t("support.one")}
      narrow="panels"
      endsAt={ticket.data?.messages.length}
      footer={
        ticket.data &&
        !ticket.data.is_closed && <ReplyBox key={id} ticket={id} />
      }
    >
      <Fetched
        query={ticket}
        placeholder={<SkeletonList rows={3} height={90} />}
      >
        {(whole) => (
          <>
            <Steps ticket={whole} />
            {isToConfirm(whole) && <Confirm ticket={whole.id} />}
            {whole.messages.map((message, index) => (
              <Message
                key={message.id}
                message={message}
                before={whole.messages[index - 1]}
              />
            ))}
            {whole.is_closed && (
              <Text
                kind="small"
                tone="muted"
                style={{ textAlign: "center", paddingVertical: 8 }}
              >
                {t("support.ended")}
              </Text>
            )}
          </>
        )}
      </Fetched>
    </Screen>
  );
}

function Steps({
  ticket: { status, created_at, working_at, solved_at },
}: {
  ticket: WholeTicket;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isSolved = status === "solved";
  const steps = [
    { stage: "open", isDone: true, when: sameDay(created_at) },
    {
      stage: "working",
      isDone: status !== "open",
      when: working_at ? sameDay(working_at) : "",
    },
    {
      stage: "solved",
      isDone: isSolved,
      when: solved_at ? sameDay(solved_at) : t("support.willTell"),
    },
  ] as const;
  return (
    <Panel style={{ gap: 0 }}>
      {steps.map(({ stage, isDone, when }, index) => (
        <View key={stage} style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ alignItems: "center", width: 22 }}>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: isDone ? 0 : 2,
                borderColor: theme.line,
                backgroundColor: isDone ? theme.fill : "transparent",
              }}
            >
              {isDone && <Icon name="check" size={13} color={theme.onFill} />}
            </View>
            {index < steps.length - 1 && (
              <View
                style={{
                  flex: 1,
                  width: 2,
                  minHeight: 14,
                  backgroundColor: steps[index + 1].isDone
                    ? theme.fill
                    : theme.line,
                }}
              />
            )}
          </View>
          <Row
            style={{
              flex: 1,
              alignItems: "flex-start",
              justifyContent: "space-between",
              paddingBottom: index < steps.length - 1 ? 14 : 0,
            }}
          >
            <Text kind="strong" tone={isDone ? "ink" : "muted"}>
              {t(`support.stages.${stage}`)}
            </Text>
            <Text kind="small" tone="muted" style={{ flexShrink: 1 }}>
              {when}
            </Text>
          </Row>
        </View>
      ))}
    </Panel>
  );
}

/** The same question of the notice, for who came here first */
function Confirm({ ticket }: { ticket: string }) {
  const { t } = useTranslation();
  const close = useClose();
  const reopen = useReopen();
  return (
    <>
      <Actions
        start
        main={{
          label: t("support.solved.yes"),
          onPress: () => close(ticket),
        }}
        others={[
          {
            label: t("support.solved.no"),
            busy: reopen.isPending,
            onPress: () => reopen.mutate(ticket),
          },
        ]}
      />
      <Failed error={reopen.error} />
    </>
  );
}

function Message({
  message: { author, text, files, created_at },
  before,
}: {
  message: TicketMessage;
  before?: TicketMessage;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isTheirs = author !== "person";
  const isNew = isNewDay(created_at, before?.created_at);
  const isFirst = isNew || before?.author !== author;
  return (
    // The ones of the same person stay together
    <View style={{ gap: 12, marginTop: isFirst ? 0 : -8 }}>
      {isNew && <DayChip day={created_at} />}
      <Bubble
        text={text}
        when={created_at}
        isTheirs={isTheirs}
        isFirst={isFirst}
        label={t(`support.from.${author}`, { when: saidAt(created_at) })}
      >
        {isTheirs && isFirst && (
          <Text kind="small" style={{ color: theme.accent, fontWeight: "600" }}>
            {t("support.team")}
          </Text>
        )}
        {files.map((kind, index) => (
          <Row key={index} gap={6}>
            <Icon
              name={kind === "audio" ? "mic" : "image"}
              size={14}
              color={theme.muted}
            />
            <Text kind="small" tone="muted">
              {t(`support.with.${kind}`)}
            </Text>
          </Row>
        ))}
      </Bubble>
    </View>
  );
}

function ReplyBox({ ticket }: { ticket: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { files: most } = useLimits();
  const [text, setText] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  /** The same one until it arrives, so that trying again doesn't say it twice */
  const id = useRef(newId());
  const reply = useReply();
  const send = (files: Media[]) => {
    if (reply.isPending || (!text.trim() && !files.length)) return;
    reply.mutate(
      { ticket, id: id.current, text: text.trim(), media: files },
      {
        onSuccess: () => {
          id.current = newId();
          setText("");
          setMedia([]);
        },
      }
    );
  };
  const voice = useMediaInput({
    room: most - media.length,
    onAdd: (more) => setMedia([...media, ...more].slice(0, most)),
    onProblem: toast.show,
  });
  return (
    <View
      style={{
        alignItems: "center",
        padding: 10,
        paddingTop: 4,
        backgroundColor: theme.ground,
      }}
    >
      <Failed error={reply.error} />
      <View style={{ width: "100%", maxWidth: 560 }}>
        <MessageBox
          label={t("support.write")}
          text={text}
          onChangeText={setText}
          media={media}
          onChangeMedia={setMedia}
          busy={reply.isPending}
          onSend={() => send(media)}
          voice={voice}
        />
      </View>
    </View>
  );
}

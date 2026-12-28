import { Fragment, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { sayError } from "@/lib/api";
import { answered, useLiveChats } from "@/lib/chats";
import { useChat } from "@/lib/data";
import { isNewDay, saidAt } from "@/lib/dates";
import { useLimits } from "@/lib/me";
import type { Media } from "@/lib/media";
import { newId } from "@/lib/new-id";
import type { Place } from "@/lib/place";
import { type Stopped, planLimit } from "@/lib/plan-limit";
import { useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { ChatMessage, Draft } from "@/lib/types";
import { Actions } from "./Actions";
import { Bubble, DayChip, TAIL } from "./Bubble";
import { Drafts } from "./Drafts";
import { SkeletonList } from "./Marks";
import { Pulse, useMediaInput } from "./MediaButtons";
import { MessageBox } from "./MessageBox";
import { useTyped } from "./Typed";
import { Fetched, Notice, Row, Text } from "./ui";

/** Answers whose draft already went to a form. They don't offer it again beside it */
const filled = new Set<string>();

/** What someone writes, says and reads in one conversation, wherever it shows. */
export function useConversation({
  chat,
  place,
  onBegin,
  onSend,
  onFilled,
}: {
  /** Null until the first message */
  chat: string | null;
  /** What is open now, where it began */
  place?: () => Place | null;
  onBegin: (chat: string) => void;
  onSend?: () => void;
  onFilled?: () => void;
}) {
  const { live, say } = useLiveChats();
  const now = chat ? live[chat] : undefined;
  const kept = useChat(chat, !!now);
  const [text, setText] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  const focus = useRef<() => void>(null);
  const messages = now ? answered(kept.data?.messages) : kept.data?.messages;
  const last = kept.data?.messages.at(-1);
  const isBusy = now ? !now.problem : last?.state === "writing";

  /** For the server to know what is open. What is in the form goes each time */
  const from = () => {
    const open = place?.();
    if (!open) return undefined;
    const [module, kind] = open.about.split("/");
    return {
      about: open.about,
      name: open.name,
      draft:
        module === "new" && open.current
          ? { kind: kind as Draft["kind"], fields: open.current() }
          : undefined,
    };
  };
  const send = (words: string, files: Media[]) => {
    if ((!words.trim() && !files.length) || isBusy) return;
    const id = chat ?? newId();
    onSend?.();
    toast.clear();
    say(id, words.trim(), files, from());
    setText("");
    setMedia([]);
    if (!chat) onBegin(id);
  };

  // What was just prepared for a form goes to it, and is reviewed there
  const waits = useRef(false);
  if (now) waits.current = true;
  useEffect(() => {
    if (now || !waits.current || last?.state !== "done") return;
    waits.current = false;
    const { id, capture_id, drafts } = last;
    const onFill = place?.()?.onFill;
    if (!capture_id || !onFill) return;
    const found = drafts.map((draft, position) => ({
      draft,
      capture: { id: capture_id, position },
    }));
    if (!onFill(found)) return;
    filled.add(id);
    onFilled?.();
  }, [now, last]); // eslint-disable-line

  const { files: most } = useLimits();
  const voice = useMediaInput({
    room: most - media.length,
    // What was said is already everything. It goes with what was written before
    onAdd: (more) => {
      const all = [...media, ...more].slice(0, most);
      if (isBusy) setMedia(all);
      else send(text, all);
    },
    onProblem: toast.show,
  });
  return {
    chat,
    now,
    kept,
    messages,
    isBusy,
    text,
    setText,
    media,
    setMedia,
    send,
    voice,
    focus,
  };
}
type Conversation = ReturnType<typeof useConversation>;

/** Everything that was said, and what is being answered. */
export function Messages({
  of: { chat, now, kept, messages, send, setText, setMedia },
  place,
}: {
  of: Conversation;
  place?: Place | null;
}) {
  const { t } = useTranslation();
  const { say, drop } = useLiveChats();
  if (!chat) return null;
  return (
    <>
      {!now && !messages && (
        <Fetched query={kept} placeholder={<SkeletonList rows={3} />}>
          {() => null}
        </Fetched>
      )}
      {messages?.map((message, index) => (
        <Fragment key={index}>
          {isNewDay(message.created_at, messages[index - 1]?.created_at) && (
            <DayChip day={message.created_at} />
          )}
          {message.role === "user" ? (
            <Question
              text={message.text}
              files={message.files}
              when={message.created_at}
            />
          ) : (
            <Answer
              message={message}
              isFilled={!!place && filled.has(message.id)}
              place={place}
              onAgain={(isSame) => {
                const asked = messages[index - 1];
                if (isSame && !asked.files) return send(asked.text, []);
                setText(asked.text);
                if (asked.files) toast.show(t("assistant.filesAgain"));
              }}
            />
          )}
        </Fragment>
      ))}
      {now && (
        <>
          <Question
            key={messages?.length ?? 0}
            text={now.said}
            files={now.media.length}
            // The server has it when it begins to answer
            isSent={!!now.text || !!now.tools.length}
            after={messages?.at(-1)?.created_at}
          />
          <Answer
            key={(messages?.length ?? 0) + 1}
            message={{
              text: now.text,
              used: now.tools,
              state: now.problem ? "failed" : "writing",
            }}
            problem={now.problem}
            stopped={now.stopped}
            onAgain={(isSame) => {
              if (isSame) return say(chat, now.said, now.media, now.from);
              setText(now.said);
              setMedia(now.media);
              drop(chat);
            }}
          />
        </>
      )}
    </>
  );
}

export function ConversationBox({ of }: { of: Conversation }) {
  const { text, setText, media, setMedia, isBusy, send, voice, focus } = of;
  return (
    <MessageBox
      text={text}
      onChangeText={setText}
      media={media}
      onChangeMedia={setMedia}
      busy={isBusy}
      onSend={() => send(text, media)}
      voice={voice}
      focus={focus}
    />
  );
}

function Question({
  text,
  files,
  when,
  isSent,
  after,
}: {
  text: string;
  files: number;
  /** Nothing for what was said now */
  when?: string;
  isSent?: boolean;
  /** When the message before it was, for what was said now */
  after?: string;
}) {
  const { t } = useTranslation();
  const [now] = useState(() => new Date().toISOString());
  const at = when ?? now;
  return (
    <>
      {!when && isNewDay(at, after) && <DayChip day={at} />}
      <Bubble
        text={text}
        when={at}
        isSent={isSent}
        label={t("assistant.from.person", { when: saidAt(at) })}
      >
        {!!files && (
          <Text kind="small" tone="muted">
            {t("assistant.files", { count: files })}
          </Text>
        )}
      </Bubble>
    </>
  );
}

function Answer({
  message,
  problem = sayError(message.problem ?? "UNEXPECTED"),
  stopped,
  isFilled,
  place,
  onAgain,
}: {
  message: Pick<ChatMessage, "text" | "used" | "state"> & Partial<ChatMessage>;
  problem?: string;
  /** A limit of the plan. Trying again only helps after it renews */
  stopped?: Stopped;
  /** What it prepared went to the form of the page */
  isFilled?: boolean;
  place?: Place | null;
  /** The same thing, or to write it in another way */
  onAgain: (isSame: boolean) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settle } = useLiveChats();
  const { state, used, capture_id, settled = {} } = message;
  const isWriting = state === "writing";
  const when = isWriting ? undefined : message.created_at;
  // Models like to write in bold, which here would only show the marks
  const whole = message.text.replace(/\*\*/g, "");
  const typed = useTyped(
    whole ||
      (state !== "done"
        ? ""
        : t(isFilled ? "assistant.filled" : "assistant.ready"))
  );
  const sources = used
    .map((name) =>
      t(`assistant.tools.${name as "search_services"}`, { defaultValue: name })
    )
    .join(", ");
  if (state === "failed") {
    const again = {
      label: t("common.tryAgain"),
      onPress: () => onAgain(true),
    };
    return (
      <View style={{ gap: 10 }}>
        <Notice tone="late">{problem}</Notice>
        <Actions
          main={
            stopped
              ? {
                  label: t("limits.options"),
                  onPress: () => planLimit.show(stopped),
                }
              : again
          }
          others={[
            { label: t("common.edit"), onPress: () => onAgain(false) },
            stopped && again,
          ]}
        />
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <View aria-busy={isWriting}>
        <Bubble
          isTheirs
          text={typed}
          when={when}
          label={
            when
              ? t("assistant.from.assistant", { when: saidAt(when) })
              : t("nav.assistant")
          }
          // Read once, and not at each word
          isRead={!isWriting}
        >
          {isWriting && !typed && (
            <Row gap={10}>
              <Pulse color={theme.accent} />
              <Text tone="muted" accessibilityLiveRegion="polite">
                {sources
                  ? t("assistant.looking", { tools: sources })
                  : t("assistant.thinking")}
              </Text>
            </Row>
          )}
        </Bubble>
      </View>
      {capture_id && !isFilled && (
        <Drafts
          onReview={place?.onReview}
          onAllDone={(kind, how) => how === "saved" && place?.onSaved?.(kind)}
          readings={(message.drafts ?? []).map((draft, position) => ({
            captureId: capture_id,
            position,
            draft,
            settled: settled[position],
          }))}
          onDone={({ captureId, position }, how, draft) =>
            settle(captureId, position, how, draft)
          }
        />
      )}
      {!isWriting && !!sources && (
        <Text kind="small" tone="muted" style={{ marginHorizontal: TAIL }}>
          {t("assistant.used", { tools: sources })}
        </Text>
      )}
    </View>
  );
}

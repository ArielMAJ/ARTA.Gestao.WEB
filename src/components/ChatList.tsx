import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { PLACES, kindOf } from "@/lib/ai-places";
import { type Age, byAge } from "@/lib/chat-events";
import { useLiveChats } from "@/lib/chats";
import { itemsOf, useChats, useDeleteChat, useRenameChat } from "@/lib/data";
import { shortDay, timeOf } from "@/lib/dates";
import { RADIUS, useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { ChatSummary } from "@/lib/types";
import { More } from "./LongList";
import { SkeletonList } from "./Marks";
import { Pulse } from "./MediaButtons";
import { Reveal, softColor } from "./motion";
import { Button, Fetched, Field, Icon, Row, Text } from "./ui";

/** Every conversation, to go on with one, give it another name or delete it. */
export function ChatList({
  open,
  onOpen,
  onDeleted,
}: {
  open: string | null;
  onOpen: (chat: string) => void;
  onDeleted: (chat: string) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [changing, setChanging] = useState<string | null>(null);
  const chats = useChats(search.trim());
  return (
    <View style={{ gap: 14 }}>
      <Field
        name={t("chats.search")}
        placeholder={t("chats.search")}
        value={search}
        onChangeText={setSearch}
        returnKeyType="search"
      />
      <Fetched
        query={chats}
        placeholder={<SkeletonList rows={4} height={44} />}
      >
        {(data) => {
          const all = itemsOf(data);
          if (!all.length) {
            return (
              <Text tone="muted">
                {t(search.trim() ? "chats.notFound" : "chats.none")}
              </Text>
            );
          }
          return (
            <View style={{ gap: 14 }}>
              {byAge(all).map(({ age, chats }) => (
                <View key={age} style={{ gap: 2 }}>
                  <Text kind="small" tone="muted" style={{ paddingLeft: 10 }}>
                    {t(`chats.${age}`)}
                  </Text>
                  {chats.map((chat) => (
                    <ChatRow
                      key={chat.id}
                      chat={chat}
                      age={age}
                      isOpen={chat.id === open}
                      isChanging={chat.id === changing}
                      onOpen={() => onOpen(chat.id)}
                      onChange={() =>
                        setChanging(chat.id === changing ? null : chat.id)
                      }
                      onDeleted={() => onDeleted(chat.id)}
                    />
                  ))}
                </View>
              ))}
              <More pages={chats} count={all.length} height={44} />
            </View>
          );
        }}
      </Fetched>
    </View>
  );
}

function ChatRow({
  chat,
  age,
  isOpen,
  isChanging,
  onOpen,
  onChange,
  onDeleted,
}: {
  chat: ChatSummary;
  age: Age;
  isOpen: boolean;
  isChanging: boolean;
  onOpen: () => void;
  onChange: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View>
      <Row gap={2}>
        <ChatLink chat={chat} age={age} isOpen={isOpen} onPress={onOpen} />
        <Button
          iconOnly
          round
          icon={isChanging ? "x" : "more-horizontal"}
          label={isChanging ? t("common.close") : t("chats.options")}
          spoken={
            isChanging
              ? t("common.close")
              : t("chats.optionsOf", {
                  title: chat.title || t("chats.untitled"),
                })
          }
          onPress={onChange}
        />
      </Row>
      <Reveal open={isChanging}>
        <Options chat={chat} onDone={onChange} onDeleted={onDeleted} />
      </Reveal>
    </View>
  );
}

/** Opens a conversation, and says if its answer is still being written. */
export function ChatLink({
  chat,
  age,
  isOpen = false,
  onPress,
}: {
  chat: ChatSummary;
  age: Age;
  isOpen?: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { live } = useLiveChats();
  const kind = kindOf(chat.about ?? "");
  const origin = kind && PLACES[kind];
  const isWriting =
    chat.is_writing || (!!live[chat.id] && !live[chat.id].problem);
  return (
    <Pressable
      accessibilityRole="link"
      aria-current={isOpen ? "page" : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        {
          flex: 1,
          minWidth: 0,
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 10,
          borderRadius: RADIUS.control,
          backgroundColor: isOpen || pressed ? theme.accentSoft : "transparent",
        },
        softColor,
      ]}
    >
      <View style={{ width: 16, alignItems: "center" }}>
        {isWriting ? (
          <Pulse color={theme.accent} />
        ) : (
          <Icon
            name={origin?.icon ?? "message-circle"}
            size={16}
            color={theme.muted}
          />
        )}
      </View>
      <View style={{ flex: 1, paddingVertical: 6 }}>
        <Text numberOfLines={1}>{chat.title || t("chats.untitled")}</Text>
        {origin && (
          <Text kind="small" tone="muted" numberOfLines={1}>
            {`${t(`place.types.${origin.type}`)} · ${chat.about_name}`}
          </Text>
        )}
      </View>
      <Text kind="small" tone="muted">
        {isWriting
          ? t("chats.writing")
          : age === "today" || age === "yesterday"
            ? timeOf(chat.updated_at)
            : shortDay(chat.updated_at.slice(0, 10))}
      </Text>
    </Pressable>
  );
}

function Options({
  chat,
  onDone,
  onDeleted,
}: {
  chat: ChatSummary;
  onDone: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(chat.title);
  const [isSure, setIsSure] = useState(false);
  const rename = useRenameChat();
  const remove = useDeleteChat();
  const save = () => {
    if (!title.trim() || rename.isPending) return;
    rename.mutate(
      { id: chat.id, title: title.trim() },
      { onSuccess: onDone, onError: ({ message }) => toast.show(message) }
    );
  };
  return (
    <View style={{ gap: 10, padding: 10 }}>
      {isSure ? (
        <>
          <Text>{t("chats.sure")}</Text>
          <Row style={{ justifyContent: "flex-end" }}>
            <Button
              label={t("common.keepIt")}
              onPress={() => setIsSure(false)}
            />
            <Button
              kind="danger"
              icon="trash-2"
              label={t("common.delete")}
              busy={remove.isPending}
              onPress={() =>
                remove.mutate(chat.id, {
                  onSuccess: onDeleted,
                  onError: ({ message }) => toast.show(message),
                })
              }
            />
          </Row>
        </>
      ) : (
        <>
          <Field
            label={t("chats.name")}
            value={title}
            maxLength={80}
            onChangeText={setTitle}
            onSubmitEditing={save}
            returnKeyType="done"
          />
          <Row style={{ justifyContent: "space-between" }}>
            <Button
              kind="danger"
              icon="trash-2"
              label={t("common.delete")}
              onPress={() => setIsSure(true)}
            />
            <Button
              kind="main"
              icon="check"
              label={t("common.save")}
              disabled={!title.trim() || title.trim() === chat.title}
              busy={rename.isPending}
              onPress={save}
            />
          </Row>
        </>
      )}
    </View>
  );
}

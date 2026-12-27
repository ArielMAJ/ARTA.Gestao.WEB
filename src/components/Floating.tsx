import { type ComponentRef, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRenameChat } from "@/lib/data";
import { useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import { stayInPlace, useIsTyping } from "@/lib/typing";
import { softPress } from "./motion";
import { Button, Field, Icon, type IconName, Row, Sheet, Text } from "./ui";

const SIZE = 44;

/** Over a conversation, which has the whole page on a phone. */
export function Floating({
  title,
  onList,
  onName,
  onNew,
}: {
  /** Null in one that hasn't begun */
  title: string | null;
  onList: () => void;
  onName: () => void;
  onNew: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // They stay there while a phone moves the page to show the keyboard
  const isTyping = useIsTyping();
  const whole = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    if (isTyping) stayInPlace(whole.current);
  }, [isTyping]);
  return (
    <View
      ref={whole}
      {...{ dataSet: { floats: "" } }}
      pointerEvents="box-none"
      style={{
        position: "absolute",
        zIndex: 1,
        top: 10 + insets.top,
        left: 12,
        right: 12,
        flexDirection: "row",
        justifyContent: "space-between",
        gap: 10,
      }}
    >
      <Pill icon="menu" label={t("chats.title")} onPress={onList} />
      {title && (
        <Pill
          text={title}
          label={t("chats.rename", { title })}
          onPress={onName}
        />
      )}
      <Pill
        icon="edit"
        label={t("chats.new")}
        disabled={!title}
        onPress={onNew}
      />
    </View>
  );
}

function Pill({
  icon,
  text,
  label,
  disabled,
  onPress,
}: {
  icon?: IconName;
  text?: string;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: SIZE,
          minWidth: SIZE,
          flexShrink: text ? 1 : 0,
          paddingHorizontal: text ? 16 : 0,
          borderRadius: SIZE / 2,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: pressed ? theme.sunken : theme.surface,
          boxShadow: "0 2px 10px rgba(12, 18, 24, 0.18)",
        },
        softPress,
      ]}
    >
      {icon && (
        <Icon
          name={icon}
          size={19}
          color={disabled ? theme.waiting : theme.ink}
        />
      )}
      {text && (
        <Text kind="strong" numberOfLines={1}>
          {text}
        </Text>
      )}
    </Pressable>
  );
}

export function NameSheet({
  open,
  chat,
  title,
  onClose,
}: {
  open: boolean;
  chat: string;
  title: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(title);
  const rename = useRenameChat();
  const next = name.trim();
  const save = () => {
    if (!next || rename.isPending) return;
    rename.mutate(
      { id: chat, title: next },
      { onSuccess: onClose, onError: ({ message }) => toast.show(message) }
    );
  };
  return (
    <Sheet
      open={open}
      title={t("chats.name")}
      onClose={onClose}
      footer={
        <Row style={{ justifyContent: "flex-end" }}>
          <Button
            kind="main"
            icon="check"
            label={t("common.save")}
            disabled={!next || next === title}
            busy={rename.isPending}
            onPress={save}
          />
        </Row>
      }
    >
      <Field
        name={t("chats.name")}
        value={name}
        maxLength={80}
        onChangeText={setName}
        onSubmitEditing={save}
        returnKeyType="done"
      />
    </Sheet>
  );
}

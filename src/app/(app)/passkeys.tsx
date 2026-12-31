import { Redirect } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ConfirmIt } from "@/components/auth/ConfirmIt";
import { KeyButton } from "@/components/auth/KeyButton";
import { FaceIcon } from "@/components/FaceIcon";
import { SkeletonList } from "@/components/Marks";
import { Failed } from "@/components/Toasts";
import {
  Button,
  ConfirmSheet,
  Fetched,
  Icon,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { saidAt } from "@/lib/dates";
import { deviceKey } from "@/lib/device-key";
import { isPhone } from "@/lib/devices";
import { useMe } from "@/lib/me";
import {
  type Passkey,
  isToConfirm,
  useAddPasskey,
  useKeyOfHere,
  usePasskeys,
  useRemovePasskey,
} from "@/lib/passkeys";
import { RADIUS, useTheme } from "@/lib/theme";

/** Where the account opens with a face or a finger, to add another or remove one. */
export default function Passkeys() {
  const { t } = useTranslation();
  const { email } = useMe().data!;
  const { isOn, ...passkeys } = usePasskeys();
  const here = useKeyOfHere();
  const add = useAddPasskey();
  const remove = useRemovePasskey();
  const [isConfirming, setIsConfirming] = useState(false);
  const [leaving, setLeaving] = useState<Passkey | null>(null);
  if (!isOn) return <Redirect href="/account" />;
  const kind = deviceKey.kind();
  const nameOf = (one: Passkey) => one.device ?? t("passkeys.another");
  const ask = () =>
    add.mutate(undefined, {
      onError: (error) => setIsConfirming(isToConfirm(error)),
    });
  return (
    <Screen
      narrow="panels"
      title={t(`passkeys.name.${kind}` as "passkeys.name.iphone")}
    >
      <Fetched query={passkeys} placeholder={<SkeletonList />}>
        {(all) => (
          <>
            <Text tone="muted">
              {t(all.length ? "passkeys.about" : "passkeys.none")}
            </Text>
            {all.length > 0 && (
              <Panel style={{ gap: 0, paddingVertical: 4 }}>
                {all.map((one, index) => (
                  <Line
                    key={one.id}
                    one={one}
                    name={nameOf(one)}
                    isHere={one.id === here}
                    isFirst={!index}
                    onRemove={() => setLeaving(one)}
                  />
                ))}
              </Panel>
            )}
            <Failed error={remove.error} />
            <Failed error={isToConfirm(add.error) ? null : add.error} />
            {deviceKey.isPossible() && (
              <KeyButton
                kind={all.length ? undefined : "main"}
                label={
                  all.length
                    ? t("passkeys.addAnother")
                    : t(
                        `passkeys.activate.${kind}` as "passkeys.activate.iphone"
                      )
                }
                busy={add.isPending}
                onPress={ask}
              />
            )}
            <Text kind="small" tone="muted">
              {t("passkeys.synced")}
            </Text>
          </>
        )}
      </Fetched>
      <ConfirmIt
        open={isConfirming}
        why={t("passkeys.toAdd", { email })}
        onDone={() => {
          setIsConfirming(false);
          ask();
        }}
        onClose={() => setIsConfirming(false)}
      />
      <ConfirmSheet
        open={!!leaving}
        title={t("passkeys.removeAsk", { name: leaving && nameOf(leaving) })}
        message={t("passkeys.removeText")}
        action={t("common.remove")}
        busy={remove.isPending}
        onConfirm={() =>
          leaving &&
          remove.mutate(leaving.id, { onSettled: () => setLeaving(null) })
        }
        onClose={() => setLeaving(null)}
      />
    </Screen>
  );
}

function Line({
  one,
  name,
  isHere,
  isFirst,
  onRemove,
}: {
  one: Passkey;
  name: string;
  isHere: boolean;
  isFirst: boolean;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const created = saidAt(one.created_at);
  const state = isHere
    ? t("passkeys.here", { when: created })
    : one.used_at
      ? t("devices.used", { when: saidAt(one.used_at) })
      : t("passkeys.created", { when: created });
  return (
    <Row
      gap={12}
      style={{
        paddingVertical: 12,
        borderTopWidth: isFirst ? 0 : 1,
        borderColor: theme.edge,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: RADIUS.control,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.accentSoft,
        }}
      >
        {isHere ? (
          <FaceIcon size={20} color={theme.accent} />
        ) : (
          <Icon
            name={!one.device || isPhone(one) ? "smartphone" : "monitor"}
            size={19}
            color={theme.accent}
          />
        )}
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text kind="strong">{name}</Text>
        <Text kind="small" tone="muted">
          {state}
        </Text>
      </View>
      <Button
        label={t("common.remove")}
        spoken={t("passkeys.removeOf", { name })}
        onPress={onRemove}
      />
    </Row>
  );
}

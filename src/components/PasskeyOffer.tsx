import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { deviceKey } from "@/lib/device-key";
import { useMe } from "@/lib/me";
import {
  lastHadIt,
  offer,
  useAddPasskey,
  useHasPasskeys,
} from "@/lib/passkeys";
import { useSession } from "@/lib/session";
import { RADIUS, useTheme } from "@/lib/theme";
import { FaceIcon } from "./FaceIcon";
import { Failed } from "./Toasts";
import { Button, Sheet, Text } from "./ui";

/** Once in each device, right after logging in: the next time without a password. */
export function PasskeyOffer() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { account } = useSession();
  const me = useMe().data;
  // Nobody is here for a moment, while someone leaves
  const isUser = !!me && !me.visit;
  const has = useHasPasskeys();
  const add = useAddPasskey();
  const [isOpen, setIsOpen] = useState(false);
  const kind = deviceKey.kind();

  useEffect(() => {
    if (isUser) lastHadIt.save(has ? "yes" : "no");
  }, [has, isUser]);
  useEffect(() => {
    if (!has) return setIsOpen(false);
    let isHere = true;
    void offer
      .isDue(account)
      .then((isDue) => isHere && isDue && setIsOpen(true));
    return () => void (isHere = false);
  }, [has, account]);

  const close = () => {
    setIsOpen(false);
    void offer.done(account);
  };
  return (
    <Sheet
      open={isOpen}
      title={t(`passkeys.offer.${kind}` as "passkeys.offer.iphone")}
      onClose={close}
    >
      <View
        style={{
          alignSelf: "center",
          width: 64,
          height: 64,
          borderRadius: RADIUS.control + 8,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.accentSoft,
        }}
      >
        <FaceIcon size={36} color={theme.accent} />
      </View>
      <Text tone="muted" style={{ textAlign: "center" }}>
        {t(`passkeys.offerText.${kind}` as "passkeys.offerText.iphone")}
      </Text>
      <Failed error={add.error} />
      <Button
        kind="main"
        roomy
        label={t(`passkeys.activate.${kind}` as "passkeys.activate.iphone")}
        busy={add.isPending}
        onPress={() =>
          add.mutate(undefined, { onSuccess: (isAdded) => isAdded && close() })
        }
      />
      <Button roomy label={t("passkeys.notNow")} onPress={close} />
    </Sheet>
  );
}

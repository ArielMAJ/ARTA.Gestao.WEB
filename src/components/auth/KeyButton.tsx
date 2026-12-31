import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { FaceIcon } from "@/components/FaceIcon";
import { Button } from "@/components/ui";
import { deviceKey } from "@/lib/device-key";
import { useTheme } from "@/lib/theme";

/** Opens the window of the device. On a computer it says where to go on. */
export function KeyButton({
  label,
  kind,
  busy,
  ...props
}: Pick<
  ComponentProps<typeof Button>,
  "label" | "kind" | "busy" | "disabled" | "onPress" | "roomy"
>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isAway = busy && deviceKey.kind() === "computer";
  return (
    <Button
      {...props}
      kind={kind}
      busy={busy}
      label={isAway ? t("passkeys.inWindow") : label}
      mark={<FaceIcon color={kind === "main" ? theme.onFill : theme.ink} />}
    />
  );
}

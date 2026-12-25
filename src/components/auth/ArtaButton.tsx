import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Button, Notice } from "@/components/ui";
import { type ArtaLogin, goToArta } from "@/lib/arta";

/** Goes to the page of ARTA, to log in or to connect the account of who is here. */
export function ArtaButton({
  arta,
  label,
  connecting = null,
  roomy,
}: {
  arta: ArtaLogin;
  label: string;
  connecting?: string | null;
  roomy?: boolean;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const go = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await goToArta(arta, connecting);
    } catch {
      setFailed(true);
      setBusy(false);
    }
    // Coming back with the button of the browser shows this same page
    setTimeout(() => setBusy(false), 8000);
  };
  return (
    <View style={{ gap: 10 }}>
      <Button
        icon="log-in"
        roomy={roomy}
        label={label}
        busy={busy}
        onPress={go}
      />
      {failed && <Notice>{t("arta.cantOpen")}</Notice>}
    </View>
  );
}

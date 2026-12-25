import AntDesign from "@expo/vector-icons/AntDesign";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui";
import { type ArtaLogin, goToArta } from "@/lib/arta";
import { toast } from "@/lib/toasts";
import { NAMES, type Provider } from "@/lib/providers";
import { useTheme } from "@/lib/theme";

/** Goes to Google, Apple or ARTA, to log in or to connect the account of who is here. */
export function ProviderButton({
  provider,
  login,
  label,
  connecting = null,
  roomy,
}: {
  provider: Provider;
  login: ArtaLogin;
  label: string;
  connecting?: string | null;
  roomy?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await goToArta(provider, login, connecting);
    } catch {
      toast.show(t("arta.cantOpen", { who: NAMES[provider] }));
      setBusy(false);
    }
    // Coming back with the button of the browser shows this same page
    setTimeout(() => setBusy(false), 8000);
  };
  return (
    <Button
      icon="log-in"
      mark={
        provider === "arta" ? undefined : (
          <AntDesign name={provider} size={18} color={theme.ink} />
        )
      }
      roomy={roomy}
      label={label}
      busy={busy}
      onPress={go}
    />
  );
}

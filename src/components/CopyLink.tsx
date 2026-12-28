import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Share } from "react-native";
import { toast } from "@/lib/toasts";
import { Button } from "./ui";

const SITE = "https://gestao.artadevs.tech";

export async function copyText(text: string): Promise<boolean> {
  try {
    if (Platform.OS === "web") await navigator.clipboard.writeText(text);
    else await Share.share({ message: text });
    return true;
  } catch {
    // Without permission, it is still on the screen
    return false;
  }
}

/** Copies a text, and says that it did. */
export function CopyButton({
  text,
  label,
  iconOnly,
}: {
  text: string;
  label: string;
  iconOnly?: boolean;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <Button
      iconOnly={iconOnly}
      icon={copied ? "check" : "copy"}
      label={copied ? t("common.copied") : label}
      onPress={async () => setCopied(await copyText(text))}
    />
  );
}

const siteOf = () => (Platform.OS === "web" ? window.location.origin : SITE);

/**
 * Opens what the device has to send something: WhatsApp, email, and also copying. Where
 * there is nothing for it, the text is copied with the link.
 */
export function ShareButton({
  path,
  link = siteOf() + path,
  text,
  label,
  kind,
  iconOnly,
  roomy,
  small,
}: {
  /** Of a page. It only opens for who can see it, so it can be sent to anyone */
  path?: string;
  link?: string;
  text: string;
  label?: string;
  kind?: "main";
  iconOnly?: boolean;
  roomy?: boolean;
  small?: boolean;
}) {
  const { t } = useTranslation();
  const send = async () => {
    try {
      if (Platform.OS !== "web") {
        await Share.share({ message: `${text} ${link}` });
        return;
      }
      if (navigator.share) {
        await navigator.share({ text, url: link });
        return;
      }
    } catch (error) {
      // Closed without choosing anyone
      if ((error as Error).name === "AbortError") return;
    }
    if (await copyText(`${text} ${link}`)) {
      toast.show(t("share.copied"), "info");
    }
  };
  return (
    <Button
      kind={kind}
      roomy={roomy}
      small={small}
      iconOnly={iconOnly}
      icon="share-2"
      label={label ?? t("share.title")}
      onPress={send}
    />
  );
}

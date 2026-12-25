import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Share } from "react-native";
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

/** The address only opens for who can see it, so it can be sent to anyone. */
export function CopyLink({ path }: { path: string }) {
  const { t } = useTranslation();
  const site = Platform.OS === "web" ? window.location.origin : SITE;
  return (
    <CopyButton iconOnly text={site + path} label={t("common.copyLink")} />
  );
}

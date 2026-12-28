import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { useCompany } from "@/lib/company";
import { lastDay } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { Button } from "./ui";

type Listed = "services" | "expenses";

/** Everything of the month in a file for spreadsheets. */
export function Download({ kind, month }: { kind: Listed; month: string }) {
  return (
    <DownloadButton
      kind={kind}
      start={`${month}-01`}
      end={lastDay(month)}
      name={month}
    />
  );
}

/** Everything that the company has of it. */
export function DownloadAll({ kind }: { kind: Listed }) {
  const { t } = useTranslation();
  return (
    <DownloadButton
      kind={kind}
      start="2000-01-01"
      end="2099-12-31"
      label={t(`nav.${kind}`)}
    />
  );
}

function DownloadButton({
  kind,
  start,
  end,
  name = "",
  label,
}: {
  kind: Listed;
  start: string;
  end: string;
  name?: string;
  label?: string;
}) {
  const { t } = useTranslation();
  const { id } = useCompany();
  const { download } = useSession();
  const get = useMutation({
    mutationFn: async () => {
      const response = await download(`/companies/${id}/export/${kind}.csv`, {
        query: { start, end },
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = `${`${t(`nav.${kind}`)} ${name}`.trim()}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
    },
  });
  // Phones have nowhere obvious to put it
  if (Platform.OS !== "web") return null;
  return (
    <Button
      icon="download"
      label={get.error ? t("common.tryAgain") : (label ?? t("common.download"))}
      busy={get.isPending}
      onPress={() => get.mutate()}
    />
  );
}

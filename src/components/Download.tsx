import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { useCompany } from "@/lib/company";
import { lastDay } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { Button } from "./ui";

/** Everything of the month in a file for spreadsheets. */
export function Download({
  kind,
  month,
}: {
  kind: "services" | "expenses";
  month: string;
}) {
  const { t } = useTranslation();
  const { id } = useCompany();
  const { download } = useSession();
  const get = useMutation({
    mutationFn: async () => {
      const response = await download(`/companies/${id}/export/${kind}.csv`, {
        query: { start: `${month}-01`, end: lastDay(month) },
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = `${t(`nav.${kind}`)} ${month}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
    },
  });
  // Phones have nowhere obvious to put it
  if (Platform.OS !== "web") return null;
  return (
    <Button
      icon="download"
      label={get.error ? t("common.tryAgain") : t("common.download")}
      busy={get.isPending}
      onPress={() => get.mutate()}
    />
  );
}

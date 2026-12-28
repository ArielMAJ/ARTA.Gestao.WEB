import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useSupport } from "@/lib/support";
import { useTheme } from "@/lib/theme";

/** There is something that the person didn't read yet */
export function NewsDot({ onSide }: { onSide?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      role="img"
      accessibilityLabel={t("support.news")}
      style={{
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: onSide ? theme.onSide : theme.accent,
      }}
    />
  );
}
export const useHasNews = () =>
  !!useSupport().data?.tickets.some(({ has_news }) => has_news);

/** Shows the way to what the team answered */
export const SupportNews = ({ onSide }: { onSide?: boolean }) =>
  useHasNews() ? <NewsDot onSide={onSide} /> : null;

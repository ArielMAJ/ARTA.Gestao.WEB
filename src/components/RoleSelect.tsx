import { useTranslation } from "react-i18next";
import { Select } from "./ui";

export type Given = "admin" | "manager" | "staff";

export function RoleSelect({
  value,
  roles,
  onChange,
  label,
}: {
  value: Given;
  roles: Given[];
  onChange: (role: Given) => void;
  label?: string;
}) {
  const { t } = useTranslation();
  return (
    <Select
      label={label ?? t("team.access")}
      tip={{
        title: t("team.access"),
        // What each one can do, to choose without having to try
        text: roles
          .map((role) => `${t(`roles.${role}`)}: ${t(`roles.${role}Text`)}`)
          .join("\n\n"),
      }}
      options={roles.map((role) => ({
        value: role,
        label: t(`roles.${role}`),
      }))}
      value={value}
      onChange={onChange}
    />
  );
}

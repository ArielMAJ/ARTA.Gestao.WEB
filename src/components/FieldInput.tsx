import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { sayError } from "@/lib/api";
import type { FormField } from "@/lib/types";
import { isNumeric } from "@/lib/values";
import { DateField } from "./DateField";
import { MoneyField } from "./MoneyField";
import { Choice, Field, Icon, Select, Text, Toggle } from "./ui";

/** One field of the form that the company made. */
export function FieldInput({
  field,
  value,
  problem,
  unsure,
  disabled,
  onChange,
}: {
  field: FormField;
  value: string | boolean | undefined;
  /** The code of what is wrong with it */
  problem?: string;
  /** The AI wasn't sure of what it read */
  unsure?: boolean;
  disabled?: boolean;
  onChange: (value: string | boolean) => void;
}) {
  const { t } = useTranslation();
  // "Km rodado" already says what it is
  const isSaid = field.label
    .toLowerCase()
    .split(/\s+/)
    .includes(field.unit.toLowerCase());
  const unit = field.unit && !isSaid ? ` (${field.unit})` : "";
  const label = `${field.label}${unit}${field.required ? " *" : ""}`;
  const text = typeof value === "string" ? value : "";
  const error = problem && sayError(problem);
  const tip = field.help ? { title: field.label, text: field.help } : undefined;

  const input = () => {
    if (field.type === "yes_no") {
      return (
        <Toggle
          label={label}
          tip={tip}
          value={value === true}
          onChange={(on) => !disabled && onChange(on)}
        />
      );
    }
    if (field.type === "choice") {
      const options = field.options.map((one) => ({ value: one, label: one }));
      const isShort =
        options.length <= 3 && field.options.join("").length <= 30;
      return isShort && field.required ? (
        <Choice
          label={label}
          tip={tip}
          options={options}
          value={text}
          onChange={onChange}
        />
      ) : (
        <Select
          label={label}
          tip={tip}
          options={[{ value: "", label: t("common.none") }, ...options]}
          value={text}
          onChange={onChange}
        />
      );
    }
    const same = { label, tip, value: text, editable: !disabled, error };
    if (field.type === "money") {
      return <MoneyField {...same} onChange={onChange} />;
    }
    if (field.type === "date") {
      return <DateField {...same} onChange={onChange} />;
    }
    return (
      <Field
        {...same}
        onChangeText={onChange}
        multiline={field.type === "long_text"}
        autoCapitalize={field.type === "plate" ? "characters" : "sentences"}
        autoCorrect={field.type !== "plate" && !isNumeric(field)}
        keyboardType={
          isNumeric(field)
            ? "decimal-pad"
            : field.type === "phone"
              ? "phone-pad"
              : "default"
        }
        style={
          field.type === "long_text"
            ? { minHeight: 88, textAlignVertical: "top" }
            : undefined
        }
      />
    );
  };
  return (
    <View style={{ gap: 4 }}>
      {input()}
      {unsure && !error && <Unsure />}
    </View>
  );
}

/** Asks the person to look at what the AI wasn't sure of. */
export function Unsure() {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <Icon name="eye" size={13} />
      <Text kind="small">{t("capture.lookAgain")}</Text>
    </View>
  );
}

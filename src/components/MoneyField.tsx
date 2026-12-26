import type { ComponentProps } from "react";
import { figure, maskMoney, symbol } from "@/lib/money";
import { Field } from "./ui";

/** Money, written like in a bank: the numbers come in from the right. */
export function MoneyField({
  onChange,
  ...props
}: Omit<ComponentProps<typeof Field>, "onChange" | "onChangeText"> & {
  onChange: (text: string) => void;
}) {
  return (
    <Field
      inputMode="numeric"
      placeholder={maskMoney("0") || figure(0)}
      before={symbol()}
      {...props}
      onChangeText={(text) => onChange(maskMoney(text))}
    />
  );
}

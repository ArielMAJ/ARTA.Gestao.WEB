import type { TextInputProps } from "react-native";

export interface PlainFieldProps {
  field: React.Ref<unknown>;
  text: string;
  onChangeText: (text: string) => void;
  onEnter: () => void;
  onFocus: () => void;
  onBlur: () => void;
  label: string;
  maxLength: number;
  style: TextInputProps["style"];
}

/** Only for a browser that asks for passwords and cards in every field */
export const needsPlainField = (): boolean => false;
export const PlainField = (_props: PlainFieldProps) => null;

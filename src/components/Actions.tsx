import { type ComponentProps, type ReactElement, isValidElement } from "react";
import { View } from "react-native";
import { Button } from "./ui";

type Action = Omit<
  ComponentProps<typeof Button>,
  "small" | "roomy" | "round" | "brand" | "iconOnly"
>;

/** How far the text of a small button is from its side */
const INSET = 12;

/**
 * What can be done with something, such as a card or a sheet. At most one is filled, and
 * the others are only words in the same line, so that it is clear which one is expected.
 */
export function Actions({
  main,
  others = [],
  start,
}: {
  /** Or a button of its own, which has to be `small` */
  main?: Action | ReactElement | false;
  others?: (Action | false | null | undefined)[];
  /** In line with a text, instead of at the end of a card */
  start?: boolean;
}) {
  const words = others.filter((one) => !!one);
  const filled =
    !main || isValidElement(main) ? (
      main || null
    ) : (
      <Button kind="main" {...(main as Action)} small />
    );
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: start ? "flex-start" : "flex-end",
        columnGap: 2,
        rowGap: 6,
        // The words are in line with what is over them, and not their space around
        marginLeft: start && !filled ? -INSET : 0,
        marginRight: !start && filled ? 0 : -INSET,
      }}
    >
      {start && filled}
      {words.map((one) => (
        <Button key={one.label} {...one} small />
      ))}
      {!start && filled}
    </View>
  );
}

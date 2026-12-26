import { type ComponentProps, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import {
  daysFrom,
  fullDay,
  longDay,
  maskDay,
  monthName,
  monthsFrom,
  readDay,
  thisMonth,
  today,
  weekDays,
  weeksOf,
} from "@/lib/dates";
import { useControlHeight, useTheme } from "@/lib/theme";
import { Swap, Leaving } from "./motion";
import { Button, Field, Icon, Row, Sheet, Text } from "./ui";

/** A date that can be written, or chosen in a calendar. */
export function DateField({
  value,
  onChange,
  ...props
}: Omit<ComponentProps<typeof Field>, "onChange" | "onChangeText"> & {
  value: string;
  onChange: (text: string) => void;
}) {
  const { t } = useTranslation();
  const size = useControlHeight();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const off = props.editable === false;
  return (
    <>
      <Field
        inputMode="numeric"
        placeholder={t("fields.dateExample")}
        maxLength={10}
        {...props}
        value={value}
        onChangeText={(text) => onChange(maskDay(text, value))}
        after={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("calendar.open", {
              name: props.name ?? props.label,
            })}
            disabled={off}
            onPress={() => setOpen(true)}
            style={{
              width: 38,
              height: size,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="calendar" size={18} color={theme.accent} />
          </Pressable>
        }
      />
      <Leaving>
        {open && (
          <Calendar
            title={props.label ?? t("calendar.title")}
            day={readDay(value) ?? today()}
            onChoose={(day) => {
              onChange(fullDay(day));
              setOpen(false);
            }}
            onClose={() => setOpen(false)}
          />
        )}
      </Leaving>
    </>
  );
}

function Calendar({
  title,
  day,
  onChoose,
  onClose,
}: {
  title: string;
  day: string;
  onChoose: (day: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [month, setMonth] = useState(day.slice(0, 7));
  const now = today();
  return (
    <Sheet
      open
      title={title}
      onClose={onClose}
      footer={
        <Row>
          {(["yesterday", "today"] as const).map((name) => (
            <View key={name} style={{ flex: 1 }}>
              <Button
                roomy
                label={t(`calendar.${name}`)}
                onPress={() =>
                  onChoose(name === "today" ? now : daysFrom(now, -1))
                }
              />
            </View>
          ))}
        </Row>
      }
    >
      <Row style={{ justifyContent: "space-between" }}>
        <Button
          iconOnly
          icon="chevron-left"
          label={t("month.before")}
          onPress={() => setMonth(monthsFrom(month, -1))}
        />
        <Swap text={monthName(month)}>
          {(name) => <Text kind="heading">{name}</Text>}
        </Swap>
        <Button
          iconOnly
          icon="chevron-right"
          label={t("month.after")}
          disabled={month >= monthsFrom(thisMonth(), 12)}
          onPress={() => setMonth(monthsFrom(month, 1))}
        />
      </Row>
      <View>
        <View style={{ flexDirection: "row" }}>
          {weekDays().map(({ short, long }) => (
            <Text
              key={long}
              kind="small"
              tone="muted"
              accessibilityLabel={long}
              style={{ flex: 1, textAlign: "center" }}
            >
              {short}
            </Text>
          ))}
        </View>
        {/* Always six, so that the buttons don't move from a month to another */}
        <View style={{ minHeight: 6 * 44 }}>
          {weeksOf(month).map((week, index) => (
            <View key={index} style={{ flexDirection: "row" }}>
              {week.map((one, at) =>
                one ? (
                  <Pressable
                    key={one}
                    accessibilityRole="button"
                    accessibilityLabel={longDay(one)}
                    aria-selected={one === day}
                    onPress={() => onChoose(one)}
                    style={{
                      flex: 1,
                      height: 44,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: one === now ? 1.5 : 0,
                        borderColor: theme.accent,
                        backgroundColor:
                          one === day ? theme.fill : "transparent",
                      }}
                    >
                      <Text
                        kind={one === day ? "strong" : "body"}
                        tone={one === day ? "onFill" : "ink"}
                      >
                        {Number(one.slice(8))}
                      </Text>
                    </View>
                  </Pressable>
                ) : (
                  <View key={at} style={{ flex: 1 }} />
                )
              )}
            </View>
          ))}
        </View>
      </View>
    </Sheet>
  );
}

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useChange, useTeam } from "@/lib/data";
import type { Service } from "@/lib/types";
import { Button, Fetched, Sheet, Text, Toggle } from "./ui";
import { Failed } from "./Toasts";

/** Lets someone of the staff see a service that they didn't write. */
export function ShareService({ service }: { service: Service }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const team = useTeam(open);
  const [chosen, setChosen] = useState<number[]>([]);
  const share = useChange<number[], Service>((people) => [
    `services/${service.id}/shares`,
    { method: "PUT", body: { people } },
  ]);
  return (
    <>
      <Button
        icon="share-2"
        label={t("share.title")}
        onPress={() => {
          setChosen(service.shared_with ?? []);
          setOpen(true);
        }}
      />
      <Sheet
        open={open}
        title={t("share.title")}
        onClose={() => setOpen(false)}
        footer={
          <Button
            kind="main"
            label={t("common.save")}
            busy={share.isPending}
            onPress={() =>
              share.mutate(chosen, { onSuccess: () => setOpen(false) })
            }
          />
        }
      >
        <Text tone="muted">{t("share.text")}</Text>
        <Fetched query={team}>
          {({ people }) => {
            const staff = people.filter(({ role }) => role === "staff");
            return staff.length ? (
              <>
                {staff.map(({ id, name, email }) => (
                  <Toggle
                    key={id}
                    label={name}
                    hint={email}
                    value={chosen.includes(id)}
                    onChange={(on) =>
                      setChosen(
                        on
                          ? [...chosen, id]
                          : chosen.filter((other) => other !== id)
                      )
                    }
                  />
                ))}
              </>
            ) : (
              <Text>{t("share.nobody")}</Text>
            );
          }}
        </Fetched>
        <Failed error={share.error} />
      </Sheet>
    </>
  );
}

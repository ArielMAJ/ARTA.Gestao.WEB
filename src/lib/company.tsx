import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Platform } from "react-native";
import { COLOR_NAMES, type Color } from "./colors";
import { useMe } from "./me";
import { setCurrency } from "./money";
import { rightsOf } from "./rights";
import { useSession } from "./session";
import { settings } from "./settings-storage";
import { ColorContext } from "./theme";
import type { Company, Kind } from "./types";

interface Current {
  /** Null while it is found out, or for who has none yet */
  company: Company | null;
  isReady: boolean;
  open: (id: string) => void;
  /** Someone who takes care of the platform looks at a company that isn't theirs */
  visit: (company: Company | null) => void;
}

const CompanyContext = createContext<Current | null>(null);

const colorOf = (company: Company | null): Color =>
  COLOR_NAMES.find((color) => color === company?.color) ?? "blue";

/**
 * Which company is open. The app takes its name and its color: people are in their
 * company, and not in a product of someone else.
 */
export function CompanyProvider({ children }: { children: ReactNode }) {
  const { account } = useSession();
  const me = useMe();
  /** undefined until it is read */
  const [saved, setSaved] = useState<string | null>();
  const [visited, setVisited] = useState<Company | null>(null);
  const key = `gestao.company.${account}`;
  useEffect(() => {
    setVisited(null);
    setSaved(undefined);
    settings
      .read(key)
      .catch(() => null)
      .then(setSaved);
  }, [key]);

  const mine = me.data?.companies;
  const company =
    visited ?? mine?.find(({ id }) => id === saved) ?? mine?.[0] ?? null;
  const name = company?.name;
  // Before the pages inside of it are drawn
  setCurrency(company?.currency ?? "BRL");
  useEffect(() => {
    if (Platform.OS === "web") {
      document.title = name ?? "ARTA Gestão de Empresas";
    }
  }, [name]);

  const isReady = !!me.data && saved !== undefined;
  const current = useMemo(
    () => ({
      company: isReady ? company : null,
      isReady,
      open: (id: string) => {
        setVisited(null);
        setSaved(id);
        settings.save(key, id).catch(() => null);
      },
      visit: setVisited,
    }),
    [company, isReady, key]
  );
  return (
    <CompanyContext.Provider value={current}>
      <ColorContext.Provider value={colorOf(company)}>
        {children}
      </ColorContext.Provider>
    </CompanyContext.Provider>
  );
}

export function useCompanies(): Current {
  const current = useContext(CompanyContext);
  if (!current) throw new Error("useCompanies needs a CompanyProvider");
  return current;
}

/** Inside of the pages that only open with a company. */
export function useCompany(): Company {
  const { company } = useCompanies();
  if (!company) throw new Error("This page needs a company");
  return company;
}

/** For the texts that change in a space of one person: `t("nav.company", useWords())`. */
export function useWords(): { context?: "personal" } {
  return wordsOf(useCompanies().company?.kind);
}

export const wordsOf = (kind?: Kind): { context?: "personal" } =>
  kind === "personal" ? { context: kind } : {};

export function useRights() {
  return rightsOf(useCompany().role);
}

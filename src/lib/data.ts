import {
  type InfiniteData,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { Request } from "./api";
import { useCompany } from "./company";
import { useSession } from "./session";
import type {
  AdminCompany,
  AdminCredits,
  AiQuality,
  Category,
  Connection,
  CreditLine,
  CreditRules,
  Credits,
  Expense,
  ExpenseIn,
  Feature,
  FeatureRules,
  Form,
  FormIn,
  Overview,
  Page,
  Partner,
  PartnerIn,
  Service,
  ServiceIn,
  Settings,
  Status,
  Team,
} from "./types";

/** What was already seen shows at once, and is asked again after this */
const FRESH_MS = 30_000;

/** Something of the company that is open. */
function useOf<T>(
  name: string,
  query?: Request["query"],
  options: { enabled?: boolean; keep?: boolean } = {}
) {
  const { id } = useCompany();
  const { request } = useSession();
  return useQuery({
    queryKey: ["company", id, name, query ?? {}],
    enabled: options.enabled,
    staleTime: FRESH_MS,
    placeholderData: options.keep ? keepPreviousData : undefined,
    queryFn: () => request<T>(`/companies/${id}/${name}`, { query }),
  });
}

/** Changes something of the company, and asks again for what could be different. */
export function useChange<Input, Output = void>(
  toRequest: (input: Input) => [path: string, request?: Request]
) {
  const { id } = useCompany();
  const { request } = useSession();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => {
      const [path, options] = toRequest(input);
      return request<Output>(`/companies/${id}/${path}`, options);
    },
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ["company", id] });
    },
    // Someone else of the company may have used the last ones
    onError: () => {
      void queries.invalidateQueries({ queryKey: ["company", id, "credits"] });
    },
  });
}

export const useOverview = (month: string) =>
  useOf<Overview>("overview", { month }, { keep: true });
export const useForms = () => useOf<Form[]>("forms");
export const useCategories = () => useOf<Category[]>("categories");
export const usePartners = () => useOf<Partner[]>("partners");
export const useTeam = (enabled = true) =>
  useOf<Team>("team", undefined, { enabled });
export const useSettings = () => useOf<Settings>("settings");
export const useVisitsOfPlatform = () =>
  useOf<{ name: string; day: string }[]>("visits");
export const useConnections = () =>
  useOf<{ address: string; connections: Connection[] }>("connections");
export const useCredits = () => useOf<Credits>("credits");
export const useCreditHistory = () => useOf<CreditLine[]>("credits/history");
export const useService = (id: string) => useOf<Service>(`services/${id}`);

export interface ServiceFilters {
  search?: string;
  status?: Status | "";
  start?: string;
  end?: string;
  partner_id?: string;
  form_id?: string;
}

export interface ExpenseFilters {
  search?: string;
  category?: string;
  start?: string;
  end?: string;
  paid?: boolean;
}

function usePages<T>(name: string, filters: Request["query"]) {
  const { id } = useCompany();
  const { request } = useSession();
  return useInfiniteQuery({
    queryKey: ["company", id, name, filters],
    staleTime: FRESH_MS,
    placeholderData: keepPreviousData,
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      request<Page<T>>(`/companies/${id}/${name}`, {
        query: { ...filters, offset: pageParam },
      }),
    getNextPageParam: (last, all) => {
      const seen = all.reduce((sum, { items }) => sum + items.length, 0);
      return last.items.length && seen < last.count ? seen : undefined;
    },
  });
}

export const itemsOf = <T>(data: InfiniteData<Page<T>> | undefined): T[] =>
  data?.pages.flatMap(({ items }) => items) ?? [];

export const useServices = (filters: ServiceFilters) =>
  usePages<Service>("services", { ...filters });
export const useExpenses = (filters: ExpenseFilters) =>
  usePages<Expense>("expenses", { ...filters });

export const useSaveService = (id?: string) =>
  useChange<ServiceIn, Service>((body) =>
    id ? [`services/${id}`, { method: "PUT", body }] : ["services", { body }]
  );
export const useChangeStatus = () =>
  useChange<{ id: string; status: Status }, Service>(({ id, status }) => [
    `services/${id}/status`,
    { method: "PUT", body: { status } },
  ]);
export const useDelete = (kind: "services" | "expenses") =>
  useChange<string>((id) => [`${kind}/${id}`, { method: "DELETE" }]);
export const useSaveExpense = () =>
  useChange<{ id?: string; expense: ExpenseIn }, Expense>(({ id, expense }) =>
    id
      ? [`expenses/${id}`, { method: "PUT", body: expense }]
      : ["expenses", { body: expense }]
  );
export const useSavePartner = (id?: string) =>
  useChange<PartnerIn, Partner>((body) =>
    id ? [`partners/${id}`, { method: "PUT", body }] : ["partners", { body }]
  );
export const useSaveForm = (id?: string) =>
  useChange<FormIn, Form>((body) =>
    id ? [`forms/${id}`, { method: "PUT", body }] : ["forms", { body }]
  );
export const useArchive = (kind: "forms" | "partners") =>
  useChange<{ id: string; archived: boolean }>(({ id, archived }) => [
    `${kind}/${id}/archive`,
    { method: "POST", query: { archived } },
  ]);

// Who takes care of the whole platform

function useAdmin<T>(name: string, query?: Request["query"]) {
  const { request } = useSession();
  return useQuery({
    queryKey: ["admin", name, query ?? {}],
    staleTime: FRESH_MS,
    placeholderData: keepPreviousData,
    queryFn: () => request<T>(`/admin/${name}`, { query }),
  });
}

export interface Totals {
  companies: number;
  people: number;
  active_people: number;
  services: number;
  services_by_ai: number;
}

export const useTotals = () => useAdmin<Totals>("totals");
export const useAiQuality = () => useAdmin<AiQuality>("ai");
export const useAllCompanies = (search: string) =>
  useAdmin<AdminCompany[]>("companies", { search });
export const useCreditRules = () =>
  useAdmin<{ rules: CreditRules; used_today: number }>("credits");
export const useCompanyCredits = (id: string) =>
  useAdmin<AdminCredits>(`companies/${id}/credits`);
export const useFeatures = () => useAdmin<Feature[]>("features");
export const useFeatureChanges = (key: string) =>
  useAdmin<Feature[]>(`features/${key}/changes`);

export function useAdminChange<Input>(
  toRequest: (input: Input) => [path: string, request?: Request]
) {
  const { request } = useSession();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => {
      const [path, options] = toRequest(input);
      return request(`/admin/${path}`, options);
    },
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ["admin"] });
      void queries.invalidateQueries({ queryKey: ["company"] });
      void queries.invalidateQueries({ queryKey: ["me"] });
      void queries.invalidateQueries({ queryKey: ["features"] });
    },
  });
}

export const useChangeFeature = () =>
  useAdminChange<{ key: string; rules: FeatureRules }>(({ key, rules }) => [
    `features/${key}`,
    { method: "PUT", body: rules },
  ]);

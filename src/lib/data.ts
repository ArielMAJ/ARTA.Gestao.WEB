import {
  type InfiniteData,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { ApiError, Request } from "./api";
import { askAgain } from "./ask-again";
import { useCompanies, useCompany } from "./company";
import { useSession } from "./session";
import { nextOf, onlyOnce } from "./parts";
import { toast } from "./toasts";
import type {
  Action,
  Category,
  Chat,
  ChatSummary,
  Connection,
  CreditLine,
  CreditUsage,
  Credits,
  Expense,
  ExpenseIn,
  Form,
  FormIn,
  HistoryEvent,
  Kept,
  Module,
  Overview,
  Page,
  Deleted,
  MyPlan,
  Partner,
  PartnerIn,
  Payment,
  Plans,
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
  options: {
    enabled?: boolean;
    keep?: boolean;
    again?: (data?: T) => number | false;
  } = {}
) {
  const { id } = useCompany();
  const { request } = useSession();
  return useQuery({
    queryKey: ["company", id, name, query ?? {}],
    enabled: options.enabled,
    staleTime: FRESH_MS,
    placeholderData: options.keep ? keepPreviousData : undefined,
    queryFn: () => request<T>(`/companies/${id}/${name}`, { query }),
    refetchInterval: ({ state }) => options.again?.(state.data as T) ?? false,
  });
}

/** Changes something of the company, and asks again for what could be different. */
export function useChange<Input, Output = void>(
  toRequest: (input: Input) => [path: string, request?: Request],
  /** Puts the answer in a list at once, without waiting for it to be asked again */
  keepIn?: "partners" | "forms"
) {
  const { id } = useCompany();
  const { request } = useSession();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => {
      const [path, options] = toRequest(input);
      return request<Output>(`/companies/${id}/${path}`, options);
    },
    onSuccess: (output) => {
      if (keepIn) {
        const saved = output as { id: string };
        queries.setQueryData<{ id: string }[]>(
          ["company", id, keepIn, {}],
          (all) => all && [...all.filter((one) => one.id !== saved.id), saved]
        );
      }
      void askAgain(queries, ["company", id]);
    },
    // Someone else of the company may have used the last ones, or the trial
    onError: () => {
      void queries.invalidateQueries({ queryKey: ["company", id, "credits"] });
      void queries.invalidateQueries({ queryKey: ["company", id, "plan"] });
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
export const useSettings = (enabled = true) =>
  useOf<Settings>("settings", undefined, { enabled });
export const useDeleted = () => useOf<Deleted[]>("deleted");
/** Asked again while the payment that was just made isn't known here */
export const usePlan = (enabled = true, isWaiting = false) =>
  useOf<MyPlan>("plan", undefined, {
    enabled,
    again: (plan) =>
      isWaiting && plan?.status === "free" && !plan.refused_trial
        ? 2500
        : false,
  });
export const usePayments = (enabled: boolean) =>
  useOf<Payment[]>("plan/payments", undefined, { enabled });
/** In the currency of the plan of the company, or of where the person is. */
export function usePlans(enabled = true) {
  const { request } = useSession();
  const id = useCompanies().company?.id;
  return useQuery({
    queryKey: ["plans", id ?? ""],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: () => request<Plans>(id ? `/companies/${id}/plans` : "/plans"),
  });
}
export const useConnections = () =>
  useOf<{ address: string; connections: Connection[] }>("connections");
export const useCredits = (enabled = true) =>
  useOf<Credits>("credits", undefined, { enabled });
export const useCreditUsage = (month: string, enabled = true) =>
  useOf<CreditUsage>("credits/usage", { month }, { keep: true, enabled });
/** How much of the week each one used. Only its admins see it */
export const useCreditPeople = (enabled = true) =>
  useOf<{ name: string; used: number }[]>("credits/people", undefined, {
    enabled,
  });
export function useCreditHistory() {
  const { id } = useCompany();
  const { request } = useSession();
  return useInfiniteQuery({
    queryKey: ["company", id, "credits/history", {}],
    staleTime: FRESH_MS,
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      request<CreditLine[]>(`/companies/${id}/credits/history`, {
        query: { offset: pageParam },
      }),
    getNextPageParam: nextOf(30),
  });
}
export const useService = (id: string) => useOf<Service>(`services/${id}`);

export const useExpense = (id: string) => useOf<Expense>(`expenses/${id}`);
export const useDraft = (id: string) => useOf<Kept>(`drafts/${id}`);

/** Asked again while someone else is hearing its answer, such as another phone */
const WRITING_MS = 1200;

/** One that was just sent isn't there yet, so it isn't asked for. */
export function useChat(chat: string | null, isLive: boolean) {
  const { id } = useCompany();
  const { request } = useSession();
  return useQuery({
    queryKey: ["company", id, `chats/${chat}`, {}],
    enabled: !!chat && !isLive,
    staleTime: FRESH_MS,
    queryFn: () => request<Chat>(`/companies/${id}/chats/${chat}`),
    refetchInterval: ({ state }) =>
      state.data?.is_writing ? WRITING_MS : false,
  });
}
export const useChats = (search: string) =>
  usePages<ChatSummary>("chats", { search });
export const useRenameChat = () =>
  useChange<{ id: string; title: string }>(({ id, title }) => [
    `chats/${id}`,
    { method: "PUT", body: { title } },
  ]);
export const useDeleteChat = () =>
  useChange<string>((id) => [`chats/${id}`, { method: "DELETE" }]);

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

/** The first one comes fast, and the others leave more to see until the next */
const NEXT_PAGE = 100;

/** Each page begins after the last one of the page before, whatever changes meanwhile. */
function usePages<T>(name: string, filters: Request["query"]) {
  const { id } = useCompany();
  const { request } = useSession();
  return useInfiniteQuery({
    queryKey: ["company", id, name, filters],
    staleTime: FRESH_MS,
    placeholderData: keepPreviousData,
    initialPageParam: "",
    queryFn: ({ pageParam }) =>
      request<Page<T>>(`/companies/${id}/${name}`, {
        query: pageParam
          ? { ...filters, after: pageParam, limit: NEXT_PAGE }
          : filters,
      }),
    getNextPageParam: ({ next }) => next || undefined,
  });
}

export const itemsOf = <T extends { id: string }>(
  data: InfiniteData<Page<T>> | undefined
): T[] => onlyOnce(data?.pages.map(({ items }) => items) ?? []);

export const useServices = (filters: ServiceFilters) =>
  usePages<Service>("services", { ...filters });
export const useExpenses = (filters: ExpenseFilters) =>
  usePages<Expense>("expenses", { ...filters });

export const useSaveService = (known?: string) =>
  useChange<ServiceIn & { id?: string }, Service>(({ id = known, ...body }) =>
    id ? [`services/${id}`, { method: "PUT", body }] : ["services", { body }]
  );

/**
 * It changes on the screen at once, and goes back only if it doesn't work. One goes after
 * the other, so that the last one that was pressed is the one that stays.
 */
export function useChangeStatus() {
  const { id: company } = useCompany();
  const { request } = useSession();
  const queries = useQueryClient();
  const mutationKey = ["company", company, "status"];
  return useMutation({
    mutationKey,
    scope: { id: `status.${company}` },
    mutationFn: ({ id, status }: { id: string; status: Status }) =>
      request<Service>(`/companies/${company}/services/${id}/status`, {
        method: "PUT",
        body: { status },
      }),
    onMutate: async ({ id, status }) => {
      const key = ["company", company, `services/${id}`, {}];
      // What was asked before this would bring the old one back
      await queries.cancelQueries({ queryKey: key });
      const before = queries.getQueryData<Service>(key);
      if (before) queries.setQueryData(key, { ...before, status });
      return { key, before };
    },
    onError: (_error, _input, context) => {
      if (context?.before && queries.isMutating({ mutationKey }) === 1) {
        queries.setQueryData(context.key, context.before);
      }
    },
    onSettled: () => {
      if (queries.isMutating({ mutationKey }) === 1) {
        void queries.invalidateQueries({ queryKey: ["company", company] });
      }
    },
  });
}

/** Without asking before, as it can be undone right after and also in the history. */
export function useDelete(kind: "services" | "expenses") {
  const { t } = useTranslation();
  const restore = useRestore();
  const remove = useChange<string>((id) => [
    `${kind}/${id}`,
    { method: "DELETE" },
  ]);
  return {
    ...remove,
    mutate: (id: string, options: { onSuccess?: () => void } = {}) =>
      remove.mutate(id, {
        onSuccess: () => {
          // The page of this one may close now, and the button still has to work
          toast.show(t(`undo.${kind}`), "info", {
            label: t("undo.button"),
            onPress: () => void restore({ kind, id }),
          });
          options.onSuccess?.();
        },
      }),
  };
}

/** Brings back something that was deleted or put away. */
export function useRestore() {
  const { id: company } = useCompany();
  const { request } = useSession();
  const queries = useQueryClient();
  const { t } = useTranslation();
  return async ({ kind, id }: { kind: Module; id: string }) => {
    const isAway = kind === "partners" || kind === "forms";
    try {
      await request(
        `/companies/${company}/${kind}/${id}/${isAway ? "archive" : "restore"}`,
        { method: "POST", query: isAway ? { archived: false } : undefined }
      );
      toast.show(t("undo.done"), "info");
    } catch (error) {
      // What the plan doesn't allow opens a page of its own
      if (!(error as ApiError).reached) toast.show((error as Error).message);
    }
    await queries.invalidateQueries({ queryKey: ["company", company] });
  };
}

export interface HistoryFilters {
  module?: Module;
  action?: Action;
  person_id?: number;
  start?: string;
  end?: string;
}
/** Only the last ones, for a look at them */
/** As many as a tall window shows */
export const LAST_ACTIONS = 12;
export const useLastActions = (enabled: boolean) =>
  useOf<Page<HistoryEvent>>("history", { limit: LAST_ACTIONS }, { enabled });
export const useHistory = (filters: HistoryFilters) =>
  usePages<HistoryEvent>("history", { ...filters });
export const useSaveExpense = () =>
  useChange<{ id?: string; expense: ExpenseIn }, Expense>(({ id, expense }) =>
    id
      ? [`expenses/${id}`, { method: "PUT", body: expense }]
      : ["expenses", { body: expense }]
  );
export const useSavePartner = (id?: string) =>
  useChange<PartnerIn, Partner>(
    (body) =>
      id ? [`partners/${id}`, { method: "PUT", body }] : ["partners", { body }],
    "partners"
  );
export const useSaveForm = (id?: string) =>
  useChange<FormIn, Form>(
    (body) =>
      id ? [`forms/${id}`, { method: "PUT", body }] : ["forms", { body }],
    "forms"
  );
export const useSaveSettings = () =>
  useChange<Settings, Settings>((body) => [
    "settings",
    { method: "PUT", body },
  ]);
export const useArchive = (kind: "forms" | "partners") =>
  useChange<{ id: string; archived: boolean }>(({ id, archived }) => [
    `${kind}/${id}/archive`,
    { method: "POST", query: { archived } },
  ]);

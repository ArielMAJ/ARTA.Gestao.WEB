/** What the API answers. Money and quantities come as text, to stay exact. */

export type Role = "admin" | "manager" | "staff" | "platform";
export type Status = "scheduled" | "done" | "billed" | "paid" | "cancelled";
export const STATUSES: Status[] = [
  "scheduled",
  "done",
  "billed",
  "paid",
  "cancelled",
];

/** Only changes the words and the plan that is suggested */
export type Kind = "personal" | "company";

export interface Company {
  id: string;
  kind: Kind;
  /** Of any country. Empty for who isn't an admin */
  tax_id: string;
  name: string;
  phone: string;
  city: string;
  color: string;
  currency: string;
  role: Role;
  suspended: boolean;
}

export interface Invitation {
  id: string;
  company_name: string;
  role: Role;
  invited_by: string;
}

export type FeatureKey =
  "emails" | "ai-assistant" | "mcp" | "plans" | "support";

export interface Me {
  id: number;
  name: string;
  email: string;
  is_admin: boolean;
  must_confirm_email: boolean;
  features: FeatureKey[];
  companies: Company[];
  invitations: Invitation[];
  deleted_companies: Company[];
  limits?: Limits;
}

/** Of what is sent to the AI */
export interface Limits {
  /** Seconds */
  short_audio: number;
  longest_audio: number;
  photo_mb: number;
  files: number;
  /** Of the apps that a company connected */
  mcp_daily: number;
}

export type FieldType =
  | "text"
  | "long_text"
  | "phone"
  | "place"
  | "plate"
  | "date"
  | "choice"
  | "yes_no"
  | "number"
  | "money";

export interface FormField {
  key: string;
  label: string;
  type: FieldType;
  unit: string;
  help: string;
  options: string[];
  default: string;
  required: boolean;
  in_list: boolean;
  from_partner: boolean;
  archived: boolean;
}

export type LineKind = "fixed" | "per_unit" | "percent";

export interface FormLine {
  kind: LineKind;
  label: string;
  amount: string | null;
  quantity: string | null;
  rate: string | null;
  included: string | null;
  subtract: boolean;
}

export interface FormIn {
  name: string;
  icon: string;
  fields: FormField[];
  lines: FormLine[];
}

export interface Form extends FormIn {
  id: string;
  archived: boolean;
}

export interface Category {
  key: string;
  label: string;
  archived: boolean;
}

export interface Settings {
  categories: Category[];
  vocabulary: string;
}

export interface PartnerIn {
  name: string;
  contact: string;
  notes: string;
  /** By form and field */
  rates: Record<string, Record<string, string>>;
}

export interface Partner extends PartnerIn {
  id: string;
  archived_at: string | null;
}

export interface Extra {
  name: string;
  amount: string;
}

export interface BillLine {
  kind: "fixed" | "per_unit" | "percent" | "agreed" | "extra";
  label: string;
  amount: string;
  quantity?: string | null;
  rate?: string | null;
  included?: string | null;
}

export type Values = Record<string, string | boolean>;

export interface CaptureRef {
  id: string;
  position: number;
}

export interface ServiceIn {
  form_id: string;
  status: Status;
  date: string;
  partner_id: string | null;
  values: Values;
  extras: Extra[];
  agreed_total: string | null;
  notes: string;
  capture?: CaptureRef;
}

export interface Service extends Omit<ServiceIn, "capture"> {
  id: string;
  form_name: string;
  partner_name: string;
  lines: BillLine[];
  total: string;
  source: "manual" | "capture" | "assistant" | "mcp";
  created_by: number;
  created_by_name: string;
  created_at: string;
  can_edit: boolean;
  shared_with?: number[];
}

export interface ExpenseIn {
  category: string;
  date: string;
  amount: string;
  description: string;
  supplier: string;
  paid: boolean;
  capture?: CaptureRef;
}

export interface Expense extends Omit<ExpenseIn, "capture"> {
  id: string;
  source: Service["source"];
  created_at: string;
  created_by_name: string;
  can_edit: boolean;
}

export interface Page<T> {
  items: T[];
  /** Of all pages, as the total. Only in the first one */
  count: number | null;
  total: string | null;
  /** Where the next page begins. Null in the last one */
  next?: string | null;
}

export interface Slice {
  key: string;
  amount: string;
  count: number;
}

export interface Overview {
  month: string;
  income: string;
  expenses: string;
  services: number;
  to_bill: Slice;
  to_receive: Slice;
  to_pay: Slice;
  history: { month: string; income: string; expenses: string }[];
  by_partner: Slice[];
  by_form: Slice[];
  by_category: Slice[];
}

export interface TeamPerson {
  id: number;
  name: string;
  email: string;
  role: Role;
  joined_at: string;
  seen_at: string;
}

export interface Team {
  people: TeamPerson[];
  invitations: { id: string; email: string; role: Role; expires_at: string }[];
}

/** How the company works from now on, and not something that happened */
export type SetupKind =
  | "partner"
  | "category"
  | "form"
  | "field"
  | "glossary"
  | "company"
  | "remove"
  | "restore"
  | "invite"
  | "uninvite"
  | "role"
  | "leave"
  | "reply"
  | "found";
export interface Setup extends PartnerIn {
  /** Of the one that changes. New ones have none */
  id: string;
  label: string;
  form: FormIn;
  /** The names of the fields that a type of service gets */
  new: string[];
  /** Of the glossary, or what the assistant answered */
  text: string;
  phone: string;
  city: string;
  color: string;
  currency: string;
  /** What is deleted or restored, and what tells it from the others */
  module: Module | "categories";
  total: string;
  email: string;
  role: "admin" | "manager" | "staff";
}

export const MODULES = [
  "services",
  "expenses",
  "partners",
  "team",
  "forms",
  "settings",
  "connections",
  "logins",
] as const;
export const ACTIONS = [
  "created",
  "changed",
  "deleted",
  "restored",
  "invited",
  "cancelled",
  "joined",
  "removed",
  "left",
  "logged_in",
  "shared",
  "exported",
] as const;
/** What can happen in each part of the app, to not offer a filter that finds nothing */
export const ACTIONS_OF: Record<
  (typeof MODULES)[number],
  readonly (typeof ACTIONS)[number][]
> = {
  services: ["created", "changed", "deleted", "restored", "shared", "exported"],
  expenses: ["created", "changed", "deleted", "restored", "exported"],
  partners: ["created", "changed", "deleted", "restored"],
  team: ["invited", "cancelled", "joined", "changed", "removed", "left"],
  forms: ["created", "changed", "deleted", "restored"],
  settings: ["created", "changed", "deleted", "restored"],
  connections: ["created", "removed"],
  logins: ["logged_in"],
};
export type Module = (typeof MODULES)[number];
export type Action = (typeof ACTIONS)[number];

export interface Change {
  field: string;
  /** Of a field that the company made. The others have their names here */
  label: string;
  type: FieldType | "status" | "role";
  before: string | boolean | null;
  after: string | boolean | null;
}

/** What someone of the company did */
export interface HistoryEvent {
  id: string;
  person_id: number;
  person_name: string;
  module: Module;
  action: Action;
  target_id: string;
  target: string;
  details: {
    changes?: Change[];
    total?: string;
    date?: string;
    role?: Role;
    invited_by?: string;
    people?: string[];
    count?: number;
    start?: string;
    end?: string;
  };
  source: Service["source"];
  created_at: string;
  can_restore: boolean;
}

/** Something that the AI read, before anyone confirms it */
/** Someone asked the support for something */
export interface Ticket {
  id: string;
  title: string;
  status: "open" | "working" | "solved";
  created_at: string;
  working_at: string | null;
  solved_at: string | null;
  updated_at: string;
  has_news: boolean;
  /** The person already saw that it was solved */
  is_closed: boolean;
  /** The last thing that the team said */
  answer: string;
}
export interface TicketMessage {
  id: string;
  author: "person" | "team";
  text: string;
  files: ("image" | "audio")[];
  created_at: string;
}
export interface WholeTicket extends Ticket {
  messages: TicketMessage[];
}
export interface Support {
  /** The plan of the company has it */
  is_allowed: boolean;
  /** Working days until an answer */
  days: number | null;
  tickets: Ticket[];
}
/** One that the assistant prepared, with the files that already wait there */
interface TicketDraft {
  title: string;
  file_ids: string[];
  kinds: ("image" | "audio")[];
}

export interface Draft {
  kind: "service" | "expense" | "ticket" | SetupKind;
  fields: Partial<ServiceIn> &
    Partial<ExpenseIn> &
    Partial<Setup> &
    Partial<TicketDraft>;
  unsure: string[];
  problems: string[];
  partner_name: string;
  written_total: string | null;
  /** Of something that exists: what it was and what it will be */
  changes?: Change[];
  /** Of what changes, as people know it */
  name?: string;
  /** What was made or changed with it */
  saved_id?: string | null;
}

/** What was prepared at once, for a person to confirm */
export interface Kept {
  capture_id: string;
  drafts: Draft[];
  settled: Record<string, "saved" | "left">;
}

export interface ChatSummary {
  id: string;
  title: string;
  /** Where it began, and its name there. Empty in the page of the assistant */
  about?: string;
  about_name?: string;
  updated_at: string;
  is_writing: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  /** How many there were. They aren't kept */
  files: number;
  state: "writing" | "done" | "failed";
  /** The code of why it failed */
  problem: string | null;
  used: string[];
  capture_id: string | null;
  drafts: Draft[];
  /** What was already done with each draft, by its position */
  settled: Record<string, "saved" | "left">;
  created_at: string;
}

export interface Chat extends ChatSummary {
  messages: ChatMessage[];
}

export interface Connection {
  id: string;
  name: string;
  can_write: boolean;
  created_at: string;
  used_at: string | null;
}

export interface FeatureRules {
  enabled: boolean;
  rollout: "everyone" | "percentage" | "users";
  percentage: number;
  users: string[];
  excluded_users: string[];
}

export interface Feature extends FeatureRules {
  key: FeatureKey;
  needs: FeatureKey | null;
  changed_by: string | null;
  changed_at: string | null;
}

export interface AdminCompany {
  id: string;
  kind: Kind;
  /** Of any country. Empty for who isn't an admin */
  tax_id: string;
  name: string;
  currency: string;
  people: number;
  created_at: string;
  suspended: boolean;
  ai_daily_limit: number | null;
  /** Null when this system has none, or when they can't be seen now */
  credits?: number | null;
  ai_calls: number;
  ai_cost_usd: number;
}

export interface AiQuality {
  days: number;
  reviewed: number;
  untouched: number;
  fields: { name: string; read: number; corrected: number }[];
  models: {
    task: string;
    model: string;
    calls: number;
    failed: number;
    fallback: number;
    cost_usd: number;
    cost_per_call: number;
    input_tokens: number;
    output_tokens: number;
    tokens_per_second: number | null;
    p50_ms: number;
    p95_ms: number;
  }[];
}

/** What the AI does that costs credits */
export type CreditAction =
  "photo" | "audio" | "audio_long" | "question" | "mcp";

export type Period = "day" | "week" | "month";

/** Credits that end on a date */
export interface Grant {
  kind: string;
  amount: number;
  left: number;
  expires_at: string;
}

export interface Credits {
  credits: number;
  /** Free, again and again, and used first */
  allowance: number;
  allowance_left: number;
  allowance_period: Period;
  allowance_resets_at: string;
  daily_limit: number | null;
  used_today: number;
  day_resets_at: string;
  unlimited: boolean;
  prices: Record<CreditAction, number>;
  /** When each credit is a cent of it, and `prices` are about how much each use is */
  currency?: string | null;
  /** The most of the allowance that this person uses in some hours in a row */
  session?: {
    allowance: number;
    left: number;
    /** Null when it only begins with the next use */
    resets_at: string | null;
  } | null;
  grants?: Grant[];
  /** What the company chose about the credits */
  spending?: {
    enabled: boolean;
    monthly_limit: number | null;
    used_this_month: number;
  };
  support: { name: string; email: string; link: string };
}

/** Money is in cents */
export interface Plan {
  id: string;
  name: string;
  /** By how many months are paid at once. Empty in the free one */
  prices: Partial<Record<1 | 6, number>>;
  week: number;
  session: number;
  limits: Record<string, number>;
  /** What who invited pays less while this plan is paid */
  referral_percent: number;
  is_highlighted: boolean;
}

export interface Pack {
  id: string;
  price: number;
  credits: number;
}

export type SellingMode = "on" | "subscribers" | "off";

export interface Plans {
  mode: SellingMode;
  currency: string;
  plans: Plan[];
  packs: Pack[];
  most_referral_percent?: number | null;
  /** How long the credits of a pack last */
  bought_days?: number | null;
}

/** The one of a company. Only its admins see the money and the invited */
export interface MyPlan {
  mode: SellingMode;
  plan: Plan;
  status: "free" | "trial" | "active" | "late";
  months: 1 | 6 | null;
  price: number | null;
  trial_ends_at: string | null;
  period_ends_at: string | null;
  ends_at_period: boolean;
  /** That it would have if it began now */
  trial_days: number;
  discount: { percent: number; source: "coupon" | "referrals" } | null;
  code: string;
  invited: { since: string; plan: string; percent: number }[];
  uses: Partial<Record<string, { used: number; allowed: number }>>;
}

export interface Payment {
  plan: string | null;
  months: number;
  credits: number;
  amount: number;
  paid_at: string;
  refunded_at: string | null;
}

/** Something that can still come back */
export interface Deleted {
  module: "services" | "expenses";
  id: string;
  name: string;
  date: string;
  total: string;
  deleted_at: string;
  ends_at: string;
}

interface Used {
  credits: number;
  uses: number;
}

/** Of a company in a month */
export interface CreditUsage extends Used {
  month: string;
  by_action: (Used & { action: CreditAction })[];
  /** Only the ones with something */
  by_day: (Used & { day: string })[];
}

export interface CreditLine {
  id: number;
  amount: number;
  reason: "welcome" | "gift" | "grant" | "use" | "refund";
  action: string | null;
  created_at: string;
}

/** Null is the one of everyone */
export interface OwnCreditRules {
  allowance: number | null;
  daily_limit: number | null;
  unlimited: boolean;
}

export interface AdminCredits extends Credits {
  own_rules: OwnCreditRules;
  history: CreditLine[];
}

/** How a price comes from what the use cost. Only admins of the platform see it */
export interface Metered {
  currency: string;
  /** How much one dollar is */
  rate: number;
  times: number;
  minimum: number;
  step: number;
  most: number;
}

export interface CreditRules {
  starting_credits: number;
  allowance: number;
  allowance_period: Period;
  session_allowance?: number | null;
  owner_daily_limit: number | null;
  project_daily_limit: number | null;
  prices: Record<CreditAction, number>;
  metered?: Metered | null;
}

import type { Role } from "./types";

/** What each role can do in the company that is open. The server checks it too. */
export const rightsOf = (role: Role) => ({
  role,
  isAdmin: role === "admin",
  /** The settings. The platform looks at them and doesn't change them */
  seesSettings: role === "admin" || role === "platform",
  seesAll: role !== "staff",
  changesAll: role === "admin" || role === "manager",
  canWrite: role !== "platform",
});

import type { Role } from "./types";

/** What each role can do in the company that is open. The server checks it too. */
export const rightsOf = (role: Role) => ({
  role,
  isAdmin: role === "admin",
  seesSettings: role === "admin",
  seesAll: role !== "staff",
  changesAll: role === "admin" || role === "manager",
});

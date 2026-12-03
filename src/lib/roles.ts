export type Role = "admin" | "supply" | "maintenance" | "production" | "accounting" | "hr";

export const ROLES: readonly Role[] = [
  "admin",
  "supply",
  "maintenance",
  "production",
  "accounting",
  "hr",
];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrator",
  supply: "Supply Chain",
  maintenance: "Maintenance",
  production: "Production",
  accounting: "Accounting",
  hr: "HR",
};

/**
 * Department group label (as used in the NAV array in App.tsx) -> the role that
 * may see it. Administrators see every group.
 */
export const GROUP_ROLE: Record<string, Role> = {
  "Supply Chain": "supply",
  Maintenance: "maintenance",
  Production: "production",
  Accounting: "accounting",
  HR: "hr",
};

/** Pages without a department group: available to everyone who is signed in. */
const SHARED_PAGES = new Set<string>(["master"]);

/** Pages without a department group: administrators only. */
const ADMIN_PAGES = new Set<string>(["import", "settings", "admin"]);

/** The account that becomes administrator on its first sign-in. */
export const BOOTSTRAP_ADMIN_EMAIL = "it@pnatech.com.my";

export function canSeePage(page: { key: string; group?: string }, role: Role): boolean {
  if (role === "admin") return true;
  if (ADMIN_PAGES.has(page.key)) return false;
  const group = page.group ?? "";
  if (group === "") return SHARED_PAGES.has(page.key);
  return GROUP_ROLE[group] === role;
}

export type UserRec = {
  id: string;
  email?: string;
  name?: string;
  role?: Role;
  active?: boolean;
  createdAt?: number;
};

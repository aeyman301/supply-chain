import { useEffect, useRef, useState } from "react";
import {
  DbProvider,
  useDb,
  type DbData,
} from "./db-context";
import { computeMrp } from "./lib/mrp";
import { DEFAULT_SETTINGS, effectiveMonthlySeries, type Settings } from "./types";
import Dashboard from "./pages/Dashboard";
import MasterDashboard from "./pages/MasterDashboard";
import Items from "./pages/Items";
import Suppliers from "./pages/Suppliers";
import Inventory from "./pages/Inventory";
import PurchaseOrders from "./pages/PurchaseOrders";
import PurchaseRequisitions from "./pages/PurchaseRequisitions";
import MaterialRequests from "./pages/MaterialRequests";
import Forecast from "./pages/Forecast";
import Bom from "./pages/Bom";
import MrpPage from "./pages/Mrp";
import Maintenance from "./pages/Maintenance";
import MaintenanceDowntime from "./pages/MaintenanceDowntime";
import MaintFormList from "./pages/MaintFormList";
import Production from "./pages/Production";
import ProductionImport from "./pages/ProductionImport";
import AccountingPage from "./pages/Accounting";
import StockTakePage from "./pages/StockTake";
import ImportPage from "./pages/Import";
import SettingsPage from "./pages/Settings";
import HRPage from "./pages/HR";
import HRDashboard from "./pages/HRDashboard";
import HRRecords from "./pages/HRRecords";
import HRInOut from "./pages/HRInOut";
import AdminPage from "./pages/Admin";
import Login from "./pages/Login";
import { useTheme } from "./lib/theme";
import { AuthProvider, useAuth } from "./lib/auth";
import { canSeePage, ROLE_LABEL, type Role } from "./lib/roles";
import { GradientBackground } from "./components/GlassComponents";

const SUPPLY_CHAIN = "Supply Chain";
const MAINTENANCE = "Maintenance";
const PRODUCTION = "Production";
const ACCOUNTING = "Accounting";
const HR = "HR";

type NavItem = { key: string; label: string; icon: string; group?: string };

const NAV = [
  { key: "master", label: "Master Dashboard", icon: " “", group: "" },
  { key: "dashboard", label: "Dashboard", icon: "▤", group: SUPPLY_CHAIN },
  { key: "mrp", label: "MRP Plan", icon: "▦", group: SUPPLY_CHAIN },
  { key: "items", label: "Master Items", icon: "☰", group: SUPPLY_CHAIN },
  { key: "inventory", label: "Inventory", icon: "▧", group: SUPPLY_CHAIN },
  { key: "stocktake", label: "Stock Take", icon: "⊞", group: SUPPLY_CHAIN },
  { key: "po", label: "Purchase Orders", icon: "▣", group: SUPPLY_CHAIN },
  { key: "pr", label: "Purchase Requisition", icon: "▤", group: SUPPLY_CHAIN },
  { key: "matreq", label: "Material Requests", icon: "✎", group: SUPPLY_CHAIN },
  { key: "forecast", label: "Forecast", icon: "◈", group: SUPPLY_CHAIN },
  { key: "bom", label: "BOM", icon: "◉", group: SUPPLY_CHAIN },
  { key: "suppliers", label: "Suppliers", icon: "◎", group: SUPPLY_CHAIN },
  { key: "maintenance", label: "Spare Part Status", icon: "⛭", group: MAINTENANCE },
  { key: "downtime", label: "Machine Downtime", icon: "⏱", group: MAINTENANCE },
  { key: "maintform", label: "Maintenance Form", icon: "✉", group: MAINTENANCE },
  { key: "production", label: "Production Dashboard", icon: "▩", group: PRODUCTION },
  { key: "prodimport", label: "Import IPQC", icon: "⇪", group: PRODUCTION },
  { key: "import", label: "Import Excel", icon: "⇪", group: "" },
  { key: "accounting", label: "Accounting Dashboard", icon: "□", group: ACCOUNTING },
  { key: "acc-invoices", label: "Invoices", icon: " ", group: ACCOUNTING },
  { key: "acc-payments", label: "Payments", icon: " ", group: ACCOUNTING },
  { key: "acc-customers", label: "Customers", icon: " ", group: ACCOUNTING },
  { key: "acc-aging", label: "Aging Report", icon: " ", group: ACCOUNTING },
  { key: "acc-reports", label: "Reports", icon: " ", group: ACCOUNTING },
  { key: "hr", label: "HR Dashboard", icon: " ", group: HR },
  { key: "hr-apply", label: "Leave Application", icon: " ", group: HR },
  { key: "hr-records", label: "Leave Records", icon: " ", group: HR },
  { key: "hr-inout", label: "In/Out Record", icon: " ", group: HR },
  { key: "admin", label: "Users & Roles", icon: "☰", group: "" },
  { key: "settings", label: "Settings", icon: "⚙", group: "" },
] as const satisfies readonly NavItem[];

const MOBILE_TABS = ["dashboard", "mrp", "po", "inventory", "more"] as const;
type NavKey = (typeof NAV)[number]["key"];

const COLLAPSE_KEY = "sc.nav.collapsed";

function useCollapsedGroups() {
  const [collapsed, setCollapsed] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(COLLAPSE_KEY);
      const v = raw ? (JSON.parse(raw) as unknown) : null;
      return Array.isArray(v) ? v.filter((g): g is string => typeof g === "string") : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify(collapsed));
    } catch {
      /* storage unavailable — collapse state is session-only */
    }
  }, [collapsed]);

  const toggle = (group: string) =>
    setCollapsed((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]
    );

  const expand = (group: string) =>
    setCollapsed((prev) => (prev.includes(group) ? prev.filter((g) => g !== group) : prev));

  return { collapsed, toggle, expand };
}

function NavGroupHeader({
  group,
  open,
  onToggle,
  active,
  count,
  isFirst,
}: {
  group: string;
  open: boolean;
  onToggle: () => void;
  active: boolean;
  count: number;
  isFirst: boolean;
}) {
  return (
    <button
      type="button"
      className={`glass-nav-group ${isFirst ? "first" : ""} ${active && !open ? "has-active" : ""}`}
      onClick={onToggle}
      aria-expanded={open}
      title={open ? `Collapse ${group} (${count} pages)` : `Expand ${group} (${count} pages)`}
    >
      <span className="nav-chevron" aria-hidden>{open ? "▾" : "▸"}</span>
      <span className="truncate">{group}</span>
      {!open && active && <span className="nav-group-dot" aria-hidden />}
      <span className="nav-group-count">{count}</span>
    </button>
  );
}

function NavButtons({
  items,
  page,
  setPage,
  onNavigate,
  collapsed,
  toggle,
  expand,
}: {
  items: readonly NavItem[];
  page: NavKey;
  setPage: (k: NavKey) => void;
  onNavigate?: () => void;
  collapsed: string[];
  toggle: (g: string) => void;
  expand: (g: string) => void;
}) {
  const isOpen = (group: string) => !collapsed.includes(group);
  const groupHasActive = (group: string) => items.some((n) => n.group === group && n.key === page);
  const groupCount = (group: string) => items.filter((n) => n.group === group).length;

  const lastPage = useRef(page);
  useEffect(() => {
    if (lastPage.current === page) return;
    lastPage.current = page;
    const group = items.find((n) => n.key === page)?.group ?? "";
    if (group !== "") expand(group);
  }, [page, items, expand]);

  let lastGroup: string | null = null;
  return (
    <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-0.5 pr-0.5">
      {items.map((n) => {
        const group = n.group ?? "";
        const showHeader = group !== "" && group !== lastGroup;
        const showDivider = group === "" && lastGroup !== null && lastGroup !== "";
        const isFirst = lastGroup === null;
        const hidden = group !== "" && !isOpen(group);
        lastGroup = group;
        return (
          <div key={n.key}>
            {showHeader && (
              <NavGroupHeader
                group={group}
                open={isOpen(group)}
                onToggle={() => toggle(group)}
                active={groupHasActive(group)}
                count={groupCount(group)}
                isFirst={isFirst}
              />
            )}
            {showDivider && <div className="nav-divider" />}
            {!hidden && (
              <button
                className={`glass-nav-link ${page === n.key ? "active" : ""}`}
                onClick={() => {
                  setPage(n.key as NavKey);
                  onNavigate?.();
                }}
              >
                <span className="w-4 text-center">{n.icon}</span>
                {n.label}
              </button>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function NoAccess() {
  return (
    <div className="card max-w-md">
      <h2 className="font-bold text-slate-200 mb-1">Page not available</h2>
      <p className="text-sm text-slate-400">Your role does not include this page.</p>
    </div>
  );
}

function AccountFooter() {
  const { profile, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  return (
    <div className="mt-auto px-2 pt-3 border-t border-white/10">
      <div className="text-xs text-slate-300 truncate" title={profile?.email}>
        {profile?.email}
      </div>
      <div className="text-[11px] text-sky-400">{profile ? ROLE_LABEL[profile.role] : ""}</div>
      <button
        className="glass-btn-secondary !py-1 !px-2 w-full mt-2"
        onClick={() => void signOut()}
      >
        Sign out
      </button>
      <button
        className="hover:text-slate-400 glass-btn-secondary !py-1 !px-2 w-full mt-2"
        onClick={toggle}
      >
        {theme === "dark" ? "◐ Light mode" : "◑ Dark mode"}
      </button>
    </div>
  );
}

function Shell() {
  const { profile } = useAuth();
  const role: Role = profile?.role ?? "supply";
  const nav = NAV.filter((n) => canSeePage(n, role));
  const allowed = (key: NavKey) => nav.some((n) => n.key === key);

  const [page, setPageState] = useState<NavKey>(() => {
    const h = (window.location.hash || "").replace("#", "");
    return NAV.some((n) => n.key === h) ? (h as NavKey) : "master";
  });
  const setPage = (k: NavKey) => { setPageState(k); window.location.hash = k; };
  const [drawer, setDrawer] = useState(false);
  const { collapsed, toggle: toggleGroup, expand } = useCollapsedGroups();
  const db = useDb();

  const rawSettings: Settings = db.settings ?? DEFAULT_SETTINGS;
  const settings: Settings = {
    ...rawSettings,
    monthlySeries: effectiveMonthlySeries(rawSettings),
  };
  const mrpRows = computeMrp({
    items: db.items,
    rawStock: db.rawStock,
    poLines: db.poLines,
    forecasts: db.forecasts,
    bom: db.bom,
    fgStock: db.fgStock,
    settings,
  });

  const pages: Record<NavKey, React.ReactNode> = {
     master: <MasterDashboard db={db} />,
     dashboard: <Dashboard db={db} settings={settings} mrpRows={mrpRows} onNavigate={setPage} />,
    mrp: <MrpPage settings={settings} mrpRows={mrpRows} />,
    items: <Items db={db} />,
    inventory: <Inventory db={db} settings={settings} />,
    stocktake: <StockTakePage db={db} />,
    po: <PurchaseOrders db={db} />,
    pr: <PurchaseRequisitions db={db} />,
    matreq: <MaterialRequests db={db} />,
    forecast: <Forecast db={db} settings={settings} />,
    bom: <Bom db={db} />,
    suppliers: <Suppliers db={db} />,
    maintenance: <Maintenance db={db} />,
    downtime: <MaintenanceDowntime />,
    maintform: <MaintFormList />,
    production: <Production />,
    prodimport: <ProductionImport />,
    import: <ImportPage />,
     settings: <SettingsPage db={db} />,
     hr: <HRDashboard />,
     "hr-apply": <HRPage />,
     "hr-records": <HRRecords />,
     "hr-inout": <HRInOut />,
    accounting: <AccountingPage db={db} initialView="dashboard" />,
    "acc-invoices": <AccountingPage db={db} initialView="invoices" />,
    "acc-payments": <AccountingPage db={db} initialView="payments" />,
    "acc-customers": <AccountingPage db={db} initialView="customers" />,
    "acc-aging": <AccountingPage db={db} initialView="aging" />,
    "acc-reports": <AccountingPage db={db} initialView="reports" />,
    admin: <AdminPage />,
  };

  useEffect(() => setDrawer(false), [page]);

  const activeLabel = NAV.find((n) => n.key === page)?.label ?? "";

  return (
    <div className="flex min-h-screen glass-page relative">
      <GradientBackground />
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-56 shrink-0 glass-sidebar p-3 flex-col sticky top-0 h-screen">
        <div className="px-2 py-3 mb-2 flex items-center gap-2">
          <img
            src="https://pnatech.com.my/pna%20logo.png"
            alt="PNA logo"
            className="h-9 w-auto"
          />
          <div className="min-w-0">
            <div className="font-bold text-sky-400 leading-tight text-sm">
              Integrated Plant Suite
            </div>
          </div>
        </div>
        <NavButtons
          items={nav}
          page={page}
          setPage={setPage}
          collapsed={collapsed}
          toggle={toggleGroup}
          expand={expand}
        />
        <AccountFooter />
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <aside
            className="absolute left-0 top-0 h-full w-64 glass-sidebar p-3 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-2 py-3 mb-2 flex items-center gap-2">
              <img src="https://pnatech.com.my/pna%20logo.png" alt="PNA logo" className="h-9 w-auto" />
              <div className="min-w-0">
                <div className="font-bold text-sky-400 leading-tight text-sm">
                  Integrated Plant Suite
                </div>
              </div>
            </div>
            <NavButtons
              items={nav}
              page={page}
              setPage={setPage}
              onNavigate={() => setDrawer(false)}
              collapsed={collapsed}
              toggle={toggleGroup}
              expand={expand}
            />
            <AccountFooter />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden glass-header px-3 py-2 flex items-center gap-2">
          <button
            className="glass-btn-secondary !px-2 !py-1"
            aria-label="Open menu"
            onClick={() => setDrawer(true)}
          >
            ☰
          </button>
          <img src="https://pnatech.com.my/pna%20logo.png" alt="PNA logo" className="h-7 w-auto" />
          <span className="font-semibold text-sm">{activeLabel}</span>
        </header>

        <main className="flex-1 p-3 md:p-6 max-w-[1600px] w-full pb-20 md:pb-6">
          {allowed(page) ? pages[page] : <NoAccess />}
        </main>

        {/* Mobile bottom tab bar */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 glass-sidebar border-t border-white/10 flex">
          {MOBILE_TABS.filter((t) => t === "more" || allowed(t as NavKey)).map((t) => {
            if (t === "more") {
              const inMore = !["dashboard", "mrp", "po", "inventory"].includes(page);
              return (
                <button
                  key={t}
                  className={`flex-1 py-2 flex flex-col items-center text-[10px] ${
                    inMore ? "text-sky-300" : "text-slate-400"
                  }`}
                  onClick={() => setDrawer(true)}
                >
                  <span className="text-base leading-5">⋯</span>
                  More
                </button>
              );
            }
            const n = NAV.find((x) => x.key === t)!;
            return (
              <button
                key={t}
                className={`flex-1 py-2 flex flex-col items-center text-[10px] ${
                  page === t ? "text-sky-300" : "text-slate-400"
                }`}
                onClick={() => setPage(t as NavKey)}
              >
                <span className="text-base leading-5">{n.icon}</span>
                {t === "po" ? "Orders" : t === "mrp" ? "MRP" : n.label}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen glass-page flex items-center justify-center p-6 text-sm text-slate-500">
      {children}
    </div>
  );
}

function AccessProblem({ message, email }: { message: string; email?: string }) {
  const { signOut } = useAuth();
  return (
    <div className="min-h-screen glass-page flex items-center justify-center p-6">
      <div className="card max-w-md w-full space-y-3">
        <h2 className="font-bold text-rose-400">No access</h2>
        <p className="text-sm text-slate-300">{message}</p>
        {email && <p className="text-xs text-slate-500 font-mono break-all">{email}</p>}
        <button className="glass-btn-secondary" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </div>
  );
}

function AuthGate() {
  const { loading, user, profile, error } = useAuth();

  if (loading) return <Centered>Signing in…</Centered>;
  if (!user) return <Login />;
  if (!profile) {
    return (
      <AccessProblem
        message={error ?? "Your account has no access profile."}
        email={user.email ?? undefined}
      />
    );
  }
  if (!profile.active) {
    return (
      <AccessProblem
        message="Your access has been disabled. Ask an administrator to re-enable it."
        email={user.email ?? undefined}
      />
    );
  }

  return (
    <DbProvider>
      <Shell />
    </DbProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}

export type { DbData };

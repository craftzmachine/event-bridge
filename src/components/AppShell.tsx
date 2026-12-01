import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { assetUrl } from "../lib/asset";
import { useConfig } from "../config/context";
import { SITE } from "../site";
import AppearanceControls from "./AppearanceControls";
import Icon from "./icons";
import Quest from "./Quest";
import SavePill from "./SavePill";
import type { Proposal } from "../types";
import { APP_GROUPS, APPS, navCurrent, type IconName } from "../lib/nav";

const QuickSearch = lazy(() => import("./QuickSearch"));
const SIDEBAR_KEY = "event-bridge.sidebar.v1";

/** the phone's bottom bar: the four places used most, then search */
const DOCK: { route: string; label: string; icon: IconName; href: string }[] = [
  { route: "dashboard", label: "Home", icon: "home", href: "#/dashboard" },
  { route: "events", label: "Events", icon: "calendar", href: "#/events" },
  { route: "studio", label: "Studio", icon: "file", href: "#/studio" },
  { route: "expenses", label: "Expenses", icon: "wallet", href: "#/expenses" },
];

function readCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
  } catch {
    return false;
  }
}

/**
 * The signed-in app's frame: a sidebar with Home, the apps in their groups (APP_GROUPS), Help and Settings, which
 * folds to icons (remembered in event-bridge.sidebar.v1) and becomes a slide-over drawer below 1024 px; a slim top bar
 * with Search (Ctrl+K), appearance and the account; on phones a bottom bar with Home, Events, Studio, Expenses and
 * Search. The Builder, sign-in, the landing page and the client's view stay outside it.
 */
export default function AppShell({ account, onSignOut, onOpen, proposals, hash, children }: { account: string; onSignOut: () => void; onOpen: (id: string) => void; proposals: Proposal[]; hash: string; children: ReactNode }) {
  const { brand } = useConfig();
  const [searching, setSearching] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawer, setDrawer] = useState(false);
  const route = hash.replace(/^#\/?/, "").split("/")[0] || "dashboard";
  const current = navCurrent(hash) ?? route;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching((s) => !s);
      }
      if (e.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // a link in the drawer closes it
  useEffect(() => {
    setDrawer(false);
  }, [hash]);

  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, c ? "open" : "collapsed");
      } catch {
        /* the choice just isn't remembered */
      }
      return !c;
    });
  };

  const link = (id: string, label: string, href: string, icon: Parameters<typeof Icon>[0]["name"]) => (
    <a key={id} href={href} className={`side-link${current === id ? " is-on" : ""}`} aria-current={current === id ? "page" : undefined} title={collapsed ? label : undefined}>
      <Icon name={icon} size={19} />
      <span className="side-label">{label}</span>
    </a>
  );

  return (
    <div className={`shell has-side${collapsed ? " side-collapsed" : ""}${drawer ? " side-open" : ""}`}>
      <aside className="shell-side" aria-label="Apps">
        <div className="side-head">
          <a className="side-brand" href="#/dashboard" title={`${SITE.name}: Dashboard`}>
            <img src={assetUrl(brand.logo)} alt="" />
            <span className="side-label">
              <strong>{SITE.name}</strong>
              <small>{brand.company}</small>
            </span>
          </a>
          <button type="button" className="side-close" onClick={() => setDrawer(false)} aria-label="Close the menu">
            <Icon name="close" size={18} />
          </button>
        </div>
        <nav className="side-nav" aria-label="Apps">
          {link("dashboard", "Home", "#/dashboard", "home")}
          {APP_GROUPS.map((g) => (
            <div key={g.label} className="side-group" role="group" aria-label={g.label}>
              <p className="side-heading">{g.label}</p>
              {g.apps.map((id) => {
                const a = APPS.find((x) => x.id === id)!;
                return link(a.id, a.label, a.href, a.icon);
              })}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          {link("help", "Help", "#/help", "help")}
          {link("docs", "Documentation", "#/docs", "book")}
          {link("settings", "Settings", "#/settings", "settings")}
          <button type="button" className="side-link side-toggle" onClick={toggle} aria-expanded={!collapsed} title={collapsed ? "Show labels" : "Fold the sidebar"}>
            <Icon name={collapsed ? "expand" : "collapse"} size={19} />
            <span className="side-label">Fold the sidebar</span>
          </button>
        </div>
      </aside>
      {drawer && <div className="side-scrim" onClick={() => setDrawer(false)} aria-hidden="true" />}

      <div className="shell-body">
        <header className="shell-bar">
          <div className="shell-bar-start">
            <button type="button" className="shell-menu" onClick={() => setDrawer(true)} aria-label="Open the menu" aria-expanded={drawer}>
              <Icon name="menu" size={20} />
            </button>
            <a className="shell-brand" href="#/dashboard" title={`${SITE.name}: Dashboard`}>
              <img src={assetUrl(brand.logo)} alt="" />
              <strong>{SITE.name}</strong>
            </a>
            <button type="button" className="shell-search" onClick={() => setSearching(true)} aria-label="Search everything (Ctrl+K)" title="Search everything (Ctrl+K)">
              <Icon name="search" size={18} />
              <span className="shell-label">Search weddings, clients, vendors, help…</span>
              <kbd className="shell-label">Ctrl K</kbd>
            </button>
          </div>
          <div className="shell-bar-tools">
            <SavePill proposals={proposals} />
            <AppearanceControls />
            <span className="shell-account" title={account}>
              <span className="shell-avatar" aria-hidden="true">{account.slice(0, 1).toUpperCase()}</span>
              <span className="shell-label">{account}</span>
            </span>
            <button type="button" className="shell-link" onClick={onSignOut} aria-label="Sign out" title="Sign out">
              <Icon name="logout" />
            </button>
          </div>
        </header>
        <div className="shell-main">{children}</div>
      </div>

      <nav className="shell-dock" aria-label="Main places">
        {DOCK.map((d) => (
          <a key={d.route} href={d.href} className={route === d.route ? "is-on" : undefined} aria-current={route === d.route ? "page" : undefined}>
            <Icon name={d.icon} size={20} />
            <span>{d.label}</span>
          </a>
        ))}
        <button type="button" onClick={() => setSearching(true)}>
          <Icon name="search" size={20} />
          <span>Search</span>
        </button>
      </nav>
      <Quest proposals={proposals} hash={hash} />
      {searching && (
        <Suspense fallback={null}>
          <QuickSearch proposals={proposals} onOpen={onOpen} onClose={() => setSearching(false)} />
        </Suspense>
      )}
    </div>
  );
}

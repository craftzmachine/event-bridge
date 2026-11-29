import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { assetUrl } from "../lib/asset";
import { useConfig } from "../config/context";
import { SITE } from "../site";
import AppearanceControls from "./AppearanceControls";
import Icon from "./icons";
import Quest from "./Quest";
import type { Proposal } from "../types";
import type { IconName } from "../lib/nav";

const QuickSearch = lazy(() => import("./QuickSearch"));

/** the phone's bottom bar: the four places used most, then search */
const DOCK: { route: string; label: string; icon: IconName; href: string }[] = [
  { route: "dashboard", label: "Home", icon: "home", href: "#/dashboard" },
  { route: "events", label: "Events", icon: "calendar", href: "#/events" },
  { route: "studio", label: "Studio", icon: "file", href: "#/studio" },
  { route: "expenses", label: "Expenses", icon: "wallet", href: "#/expenses" },
];

/**
 * The signed-in app's frame: a slim top bar (the crest back to the Dashboard, search, appearance, help, account, sign
 * out) and the page; on phones a bottom bar with Home, Events, Studio, Expenses and Search. There's no menu: the
 * Dashboard is the way into each app, and Ctrl+K jumps anywhere. The Builder, sign-in, the landing page and the
 * client's view stay outside it.
 */
export default function AppShell({ account, onSignOut, onOpen, proposals, hash, children }: { account: string; onSignOut: () => void; onOpen: (id: string) => void; proposals: Proposal[]; hash: string; children: ReactNode }) {
  const { brand } = useConfig();
  const [searching, setSearching] = useState(false);
  const route = hash.replace(/^#\/?/, "").split("/")[0] || "dashboard";

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching((s) => !s);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  return (
    <div className="shell">
      <header className="shell-bar">
        <a className="shell-brand" href="#/dashboard" title={`${SITE.name}: Dashboard`}>
          <img src={assetUrl(brand.logo)} alt="" />
          <span className="shell-label">
            <strong>{SITE.name}</strong>
            <small>{brand.company}</small>
          </span>
        </a>
        <div className="shell-bar-tools">
          <button type="button" className="shell-search" onClick={() => setSearching(true)} aria-label="Search everything (Ctrl+K)" title="Search everything (Ctrl+K)">
            <Icon name="search" size={18} />
            <span className="shell-label">Search</span>
            <kbd className="shell-label">Ctrl K</kbd>
          </button>
          <AppearanceControls />
          <a className="shell-link" href="#/settings" aria-label="Settings" title="Company settings">
            <Icon name="settings" />
            <span className="shell-label">Settings</span>
          </a>
          <a className="shell-link" href="#/help" aria-label="Help">
            <Icon name="help" />
            <span className="shell-label">Help</span>
          </a>
          <span className="shell-account" title={account}>{account}</span>
          <button type="button" className="shell-link" onClick={onSignOut} aria-label="Sign out">
            <Icon name="logout" />
            <span className="shell-label">Sign out</span>
          </button>
        </div>
      </header>
      <div className="shell-main">{children}</div>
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

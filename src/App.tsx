import { lazy, Suspense, useEffect, useState } from "react";
import { loadConfig, type Loaded } from "./config/load";
import { ConfigContext } from "./config/context";
import { newProposal, useProposals } from "./state/proposals";
import { proposalFromPackage } from "./state/packages";
import { AppearanceContext, useAppearanceState } from "./state/appearance";
import Home from "./pages/Home";
import Builder from "./pages/Builder";
import Login from "./pages/Login";
import Venues from "./pages/Venues";
import Landing from "./pages/Landing";
import Visualize from "./pages/Visualize";
import Dashboard from "./pages/Dashboard";
// staff-only and sizeable (the ledger, the dialogs, the handover), so it loads when first opened
const Expenses = lazy(() => import("./pages/Expenses"));
// the event workspace: one wedding's overview, checklist, payments and ledger
const Events = lazy(() => import("./pages/Events"));
// Event Flow is its own module (src/eventflow); this connects it to the proposals
const Flow = lazy(() => import("./integrations/eventflow/host"));
const Vendors = lazy(() => import("./pages/Vendors"));
// standalone vendor coordination checklists, not tied to a proposal
const VendorManager = lazy(() => import("./pages/VendorManager"));
const Crm = lazy(() => import("./pages/Crm"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Questionnaires = lazy(() => import("./pages/Questionnaires"));
const Portal = lazy(() => import("./pages/Portal"));
const Experience = lazy(() => import("./pages/Experience"));
const Games = lazy(() => import("./pages/Games"));
const FoodSeating = lazy(() => import("./pages/FoodSeating"));
// how to use each app
const Help = lazy(() => import("./pages/Help"));
// the company details and catalogue, edited in the app and saved on this device
const Settings = lazy(() => import("./pages/Settings"));
// every wedding's guests, floor plans and seating, with links into each workspace's tabs
const Guests = lazy(() => import("./pages/Guests"));
const Invites = lazy(() => import("./pages/Invites"));
// standalone floor plans, not tied to a wedding
const Plans = lazy(() => import("./pages/Plans"));
// a guest's RSVP page: public, so it loads on its own
const Rsvp = lazy(() => import("./pages/Rsvp"));
const Docs = lazy(() => import("./pages/Docs"));
import ClientView from "./pages/ClientView";
import AppShell from "./components/AppShell";
import Toaster from "./components/Toaster";
import Loading from "./components/Loading";
import { INTENT_EVENT, takeIntent } from "./lib/toast";
import { endSession, readSession, SERVER_SIGNIN, startSession, type Session } from "./auth/auth";
import { ApiError, api } from "./lib/api";

/**
 * Event Bridge's top-level pages live in the URL hash so they can be linked to directly on any static host:
 * #/ (landing), #/login, the signed-in #/dashboard (team overview) and feature apps #/studio (Proposal Studio), #/venues (Venue Directory) and
 * #/visualize (Visualize Proposal), the public #/view/<token> where a client opens a shared proposal, and the public
 * #/docs (the documentation site).
 */
type Route = "landing" | "login" | "dashboard" | "events" | "flow" | "guests" | "invites" | "plans" | "crm" | "tasks" | "vendors" | "vendor-manager" | "questionnaires" | "portal" | "expenses" | "studio" | "venues" | "visualize" | "experience" | "games" | "food-seating" | "help" | "settings" | "view" | "rsvp" | "docs";
type AppRoute = Exclude<Route, "landing" | "login" | "view" | "rsvp" | "docs">;
const APP_ROUTES: Route[] = ["dashboard", "events", "flow", "guests", "invites", "plans", "crm", "tasks", "vendors", "vendor-manager", "questionnaires", "portal", "expenses", "studio", "venues", "visualize", "experience", "games", "food-seating", "help", "settings"];
const readRoute = (hash: string): Route => {
  const h = hash.replace(/^#\/?/, "").split(/[/?]/)[0].toLowerCase();
  return h === "login" || h === "view" || h === "rsvp" || h === "docs" || APP_ROUTES.includes(h as Route) ? (h as Route) : "landing";
};
// the link token stays in the hash, so it never reaches servers or referrers
const viewToken = (hash: string) => hash.replace(/^#\/?/, "").split("/")[1] || undefined;
const go = (r: Exclude<Route, "view" | "rsvp" | "docs">) => {
  window.location.hash = r === "landing" ? "/" : `/${r}`;
};
// where to land after signing in, when sign-in interrupted the way to a feature app
let returnTo: AppRoute = "dashboard";
// …and the full address there (#/events/<id>/checklist), so a deep link survives signing in
let returnHash = "";
const goBack = () => {
  if (returnHash && readRoute(returnHash) === returnTo) window.location.hash = returnHash.replace(/^#/, "");
  else go(returnTo);
};

export default function App() {
  const [config, setConfig] = useState<Loaded | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(readSession);
  const [hash, setHash] = useState(() => window.location.hash);
  const route = readRoute(hash);
  const appearance = useAppearanceState();
  const store = useProposals();
  const signOut = () => {
    api("staff/logout", { method: "POST" }).catch(() => {});
    endSession();
    setOpenId(null);
    setSession(null);
    go("login");
  };

  useEffect(() => {
    loadConfig().then(setConfig);
  }, []);

  // with server-only sign-in the server decides who is signed in: a saved session it no longer knows ends here
  // (when it can't be reached, the saved session stays, so drafts on this device remain usable offline)
  const signedInAs = session?.email;
  useEffect(() => {
    if (!SERVER_SIGNIN || !signedInAs) {
      return;
    }
    api("staff/me").catch((e: ApiError) => {
      if (e.status === 401) {
        endSession();
        setSession(null);
      }
    });
  }, [signedInAs]);

  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHash);
    // a page took its ?new / ?add (replaceState fires no hashchange), so the same action asked again is a change
    window.addEventListener(INTENT_EVENT, onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener(INTENT_EVENT, onHash);
    };
  }, []);

  // keep the address bar honest: the studio needs a session, and a signed-in visitor has no use for the sign-in page
  // the reset happens only once the target is reached: the login → app redirect below races onSignedIn
  useEffect(() => {
    if (APP_ROUTES.includes(route) && !session) {
      returnTo = route as AppRoute;
      returnHash = hash;
      go("login");
    } else if (route === "login" && session) goBack();
    else if (session && route === returnTo) {
      returnTo = "dashboard";
      returnHash = "";
    }
  }, [route, session]);

  // braces matter: newer browsers return a Promise from scrollTo, which React would treat as a cleanup
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [hash, openId]);

  // Ctrl+K's "New proposal" (#/studio?new) starts one, once
  const configReady = !!config && !("errors" in config);
  useEffect(() => {
    if (!configReady || !session || route !== "studio" || !takeIntent("new") || !config || "errors" in config) return;
    const p = newProposal(config.brand, store.refs);
    store.save(p);
    setOpenId(p.id);
  }, [configReady, session, route, hash]);

  if (!config) return <div className="boot">Loading…</div>;
  if ("errors" in config)
    return (
      <div className="config-error">
        <p className="eyebrow">Configuration problem</p>
        <h1>The proposal catalogue could not be loaded</h1>
        <p>Fix the following in <code>public/config/</code> and reload the page:</p>
        <ul>
          {config.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      </div>
    );

  const startProposal = (venue?: { venue: string; location: string }) => {
    const p = newProposal(config.brand, store.refs, venue);
    store.save(p);
    setOpenId(p.id);
  };

  const open = store.list.find((p) => p.id === openId);
  // the server's sharing session ended: sign in again, then come back here
  const reauth = (back: AppRoute) => {
    endSession();
    setSession(null);
    returnTo = back;
    returnHash = window.location.hash;
    go("login");
  };
  return (
    <AppearanceContext.Provider value={appearance}>
      <ConfigContext.Provider value={config}>
        {route === "rsvp" ? (
          <Suspense fallback={<div className="boot">Loading…</div>}>
            <Rsvp key={hash} token={viewToken(hash)} code={hash.replace(/^#\/?/, "").split("/")[2] || undefined} />
          </Suspense>
        ) : route === "docs" ? (
          <Suspense fallback={<div className="boot">Loading…</div>}>
            <Docs hash={hash} signedIn={!!session} />
          </Suspense>
        ) : route === "view" ? (
          <ClientView key={viewToken(hash) ?? ""} token={viewToken(hash)} />
        ) : route === "landing" ? (
          <Landing account={session?.email} onSignOut={signOut} />
        ) : !session ? (
          <Login
            onSignedIn={(email) => {
              setSession(startSession(email));
              goBack();
            }}
          />
        ) : open && (route === "studio" || route === "dashboard" || route === "venues") ? (
          // the open proposal survives the sign-in, so it reopens afterwards; it stays full-screen, outside the shell
          <Builder key={open.id} proposal={open} onChange={store.save} onClose={() => setOpenId(null)} onReauth={() => reauth(route === "venues" || route === "dashboard" ? route : "studio")} />
        ) : (
          <AppShell account={session.email} onSignOut={signOut} onOpen={(id) => { setOpenId(id); go("studio"); }} proposals={store.list} hash={hash}>
            {route === "visualize" ? (
              <Visualize onReauth={() => reauth("visualize")} />
            ) : route === "experience" ? (
              <Suspense fallback={<Loading label="Opening the Experience Collection…" />}>
                <Experience onReauth={() => reauth("experience")} />
              </Suspense>
            ) : route === "games" ? (
              <Suspense fallback={<Loading label="Opening the shower games…" />}>
                <Games onReauth={() => reauth("games")} />
              </Suspense>
            ) : route === "food-seating" ? (
              <Suspense fallback={<Loading label="Opening Food Seating…" />}>
                <FoodSeating onReauth={() => reauth("food-seating")} />
              </Suspense>
            ) : route === "expenses" ? (
              // over an open proposal too: "Expenses" in the Builder's top bar comes here
              <Suspense fallback={<Loading label="Opening expenses…" />}>
                <Expenses path={hash.replace(/^#\/?/, "").split("/").slice(1)} proposals={store.list} account={session.email} />
              </Suspense>
            ) : route === "events" ? (
              <Suspense fallback={<Loading label="Opening the event…" />}>
                <Events
                  path={hash.replace(/^#\/?/, "").split("/").slice(1)}
                  store={store}
                  account={session.email}
                  onOpen={(id) => {
                    // the Builder opens over the Studio, so closing it lands there
                    setOpenId(id);
                    go("studio");
                  }}
                />
              </Suspense>
            ) : route === "flow" ? (
              <Suspense fallback={<Loading label="Opening Event Flow…" />}>
                <Flow
                  path={hash.replace(/^#\/?/, "").split("/").slice(1)}
                  store={store}
                  account={session.email}
                  onOpen={(id) => {
                    setOpenId(id);
                    go("studio");
                  }}
                />
              </Suspense>
            ) : route === "crm" ? (
              <Suspense fallback={<Loading label="Opening the CRM…" />}>
                <Crm
                  store={store}
                  account={session.email}
                  onOpen={(id) => {
                    setOpenId(id);
                    go("studio");
                  }}
                />
              </Suspense>
            ) : route === "tasks" ? (
              <Suspense fallback={<Loading label="Opening tasks…" />}>
                <Tasks store={store} account={session.email} />
              </Suspense>
            ) : route === "questionnaires" ? (
              <Suspense fallback={<Loading label="Opening questionnaires…" />}>
                <Questionnaires store={store} />
              </Suspense>
            ) : route === "portal" ? (
              <Suspense fallback={<Loading label="Opening client portals…" />}>
                <Portal store={store} onReauth={() => reauth("portal")} />
              </Suspense>
            ) : route === "vendors" ? (
              <Suspense fallback={<Loading label="Opening vendors…" />}>
                <Vendors />
              </Suspense>
            ) : route === "vendor-manager" ? (
              <Suspense fallback={<Loading label="Opening the Vendor Manager…" />}>
                <VendorManager path={hash.replace(/^#\/?/, "").split(/[/?]/).slice(1)} account={session.email} />
              </Suspense>
            ) : route === "help" ? (
              <Suspense fallback={<Loading label="Opening help…" />}>
                <Help path={hash.replace(/^#\/?/, "").split("/").slice(1)} />
              </Suspense>
            ) : route === "plans" ? (
              <Suspense fallback={<Loading label="Opening floor plans…" />}>
                <Plans path={hash.replace(/^#\/?/, "").split("/").slice(1)} proposals={store.list} onCopyToWedding={(id, fn) => store.update(id, fn)} />
              </Suspense>
            ) : route === "invites" ? (
              <Suspense fallback={<Loading label="Opening the RSVP Maker…" />}>
                <Invites list={store.list} />
              </Suspense>
            ) : route === "guests" ? (
              <Suspense fallback={<Loading label="Opening guests…" />}>
                <Guests list={store.list} onNew={() => { startProposal(); go("studio"); }} />
              </Suspense>
            ) : route === "settings" ? (
              <Suspense fallback={<Loading label="Opening settings…" />}>
                <Settings onSaved={() => loadConfig().then(setConfig)} />
              </Suspense>
            ) : route === "dashboard" ? (
              <Dashboard list={store.list} store={store} account={session.email} onOpen={setOpenId} onNew={() => startProposal()} />
            ) : route === "venues" ? (
              <Venues onStartProposal={(v) => startProposal({ venue: v.name, location: v.area })} />
            ) : (
              <Home
                store={store}
                onOpen={setOpenId}
                onVenues={() => go("venues")}
                onVisualize={() => go("visualize")}
                onNew={() => startProposal()}
                onNewFrom={(pk) => {
                  const p = proposalFromPackage(pk, config.brand, store.refs);
                  store.save(p);
                  setOpenId(p.id);
                }}
              />
            )}
          </AppShell>
        )}
        <Toaster />
      </ConfigContext.Provider>
    </AppearanceContext.Provider>
  );
}

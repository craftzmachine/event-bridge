import { useConfig } from "../config/context";
import { assetUrl } from "../lib/asset";
import { SITE } from "../site";
import AppearanceControls from "./AppearanceControls";

const LINKS = [
  { id: "lp-features", label: "Features" },
  { id: "lp-pricing", label: "Pricing" },
  { id: "lp-faq", label: "FAQ" },
];

/**
 * The public landing page's header: the brand, links to the page's sections, appearance, and the ways in: Book a
 * demo (`demo`, a mailto link) and Team sign in, or Dashboard and Sign out when signed in.
 */
export default function SiteNav({ account, onSignOut, demo }: { account?: string; onSignOut?: () => void; demo?: string }) {
  const { brand } = useConfig();
  return (
    <header className="site-nav lp-nav">
      <a className="site-brand" href="#/" aria-label={`${SITE.name} home`}>
        <img src={assetUrl(brand.logo)} alt="" />
        <span className="site-brand-text">
          <strong>{SITE.name}</strong>
          <small>by {brand.company}</small>
        </span>
      </a>
      <nav className="lp-nav-links" aria-label="On this page">
        {LINKS.map((l) => (
          <button key={l.id} type="button" onClick={() => document.getElementById(l.id)?.scrollIntoView({ behavior: "smooth" })}>
            {l.label}
          </button>
        ))}
      </nav>
      <div className="site-nav-actions">
        <AppearanceControls onDark />
        {account ? (
          <>
            <a className="btn-gold btn-sm" href="#/dashboard">Dashboard</a>
            <button className="btn-outline-light btn-sm lp-signout" onClick={onSignOut}>Sign out</button>
          </>
        ) : (
          <>
            <a className="lp-nav-signin" href="#/login">Team sign in</a>
            {demo && <a className="btn-gold btn-sm" href={demo}>Book a demo</a>}
          </>
        )}
      </div>
    </header>
  );
}

import { useState, type ReactNode } from "react";
import { assetUrl } from "../lib/asset";
import { useConfig } from "../config/context";
import { SITE } from "../site";
import SiteNav from "../components/SiteNav";
import Icon from "../components/icons";
import { APP_GROUPS, APPS } from "../lib/nav";
import { formatINRShort } from "../lib/format";
import { ADDONS, PLAN_FEATURES, PLANS, yearly } from "../lib/plans";
import mandapPhoto from "../assets/AMU02986.webp";

/** The three jobs the sidebar groups the apps into (APP_GROUPS), as the landing page describes them. */
const JOBS: Record<string, { title: string; text: string }> = {
  Weddings: { title: "Plan every wedding", text: "Each booked wedding gets a workspace: guests and RSVPs, floor plans and seating, the checklist, payments and the day itself." },
  Sales: { title: "Win the booking", text: "From the first enquiry to a signed proposal, with a private page for the family to approve, pick experiences and games." },
  Operations: { title: "Run the business", text: "Team tasks, your vendor rolodex, questionnaires, and every rupee spent, with proof and a handover anyone can review." },
};

/** Three things the page shows in more detail, each with a small drawing of the screen. */
const SPOTLIGHTS: { id: string; title: string; text: string; points: string[]; mock: ReactNode }[] = [
  {
    id: "proposals",
    title: "Proposals the family can say yes to",
    text: "Build a quotation from your own catalogue in minutes, export it as a branded PDF or Excel, or share it as a private web page the family approves from their phone.",
    points: ["Your catalogue, rates, terms and logo", "Functions, guest counts and cheaper swaps", "Approve or ask for changes, in one tap"],
    mock: (
      <div className="lp-mock lp-mock-doc" aria-hidden="true">
        <span className="lp-mock-doc-head"><b /><small>Quotation · 14th February</small></span>
        {[["Mandap décor", "1,85,000"], ["Sadya for 400", "2,40,000"], ["Nadaswaram troupe", "45,000"], ["Bridal entry", "60,000"]].map(([l, v]) => (
          <span key={l} className="lp-mock-line"><span>{l}</span><span>₹{v}</span></span>
        ))}
        <span className="lp-mock-line is-total"><span>Grand total</span><span>₹5,62,500</span></span>
        <span className="lp-mock-stamp">✓ Approved by the family</span>
      </div>
    ),
  },
  {
    id: "guests",
    title: "Guests, RSVPs and seating, without the spreadsheet",
    text: "Design the invitation, send each household its own RSVP link on WhatsApp, then draw the hall to scale and seat everyone — in 2D or walking through it in 3D.",
    points: ["Personal RSVP links per function", "Floor plans with safety checks and auto-layout", "Auto-seat families together, print the seating"],
    mock: (
      <div className="lp-mock lp-mock-plan" aria-hidden="true">
        <span className="lp-mock-stage">Stage</span>
        <span className="lp-mock-tables">
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} className={i === 1 ? "is-on" : ""}>
              <b>{i + 1}</b>
            </i>
          ))}
        </span>
        <span className="lp-mock-legend"><i className="is-on" /> Bride's family <i /> Groom's family</span>
      </div>
    ),
  },
  {
    id: "picks",
    title: "Let the family choose, beautifully",
    text: "Send a private link to your Experience Collection or the bridal shower games. The family ticks what they love and leaves notes; you see their choices as they make them.",
    points: ["No password: the link alone opens it", "Picks and notes save as they go", "Copy their choices into the proposal"],
    mock: (
      <div className="lp-mock lp-mock-picks" aria-hidden="true">
        {[["💍", "Don't Say “Bride”", true], ["💞", "Who Knows the Bride Best?", true], ["🎉", "Toilet Paper Couture", false]].map(([e, t, on]) => (
          <span key={t as string} className={on ? "is-on" : ""}>
            <em>{e}</em>
            <strong>{t}</strong>
            <i>{on ? "✓ Added" : "Add"}</i>
          </span>
        ))}
      </div>
    ),
  },
];

const FAQ: { q: string; a: string }[] = [
  { q: "Is there a free trial?", a: "Yes: 14 days of Professional with no card needed, with a sample wedding loaded and the Wedding Quest tour to show you around." },
  { q: "Do the prices include GST?", a: "No. Prices are per company, in rupees, before GST. Yearly billing gives you two months free." },
  { q: "Can we use our own brand and catalogue?", a: "Yes. Your logo, contact details, terms and catalogue go on every proposal and export. On Professional you can also set your colours and fonts across the app." },
  { q: "Does it work on phones?", a: "Yes. Every app works on a phone or tablet, and what families see — proposals, RSVP pages, the portal, pick pages — is designed for their phones first." },
  { q: "Where is our data kept?", a: "Your proposals, events and lists are saved in the browser on each device, with backup files to move them. What you share with families is stored encrypted on our server." },
  { q: "Can we change plans later?", a: "Yes, move up or down at any time; nothing in your data changes. Add-ons can be added whenever you need them." },
];

/** A drawn picture of the Dashboard for the hero: theme tokens only, so it matches every theme. */
function HeroPreview({ apps }: { apps: number }) {
  return (
    <div className="lp-preview" aria-hidden="true">
      <div className="lp-preview-win">
        <span className="lp-preview-side">
          {Array.from({ length: 7 }, (_, i) => <i key={i} className={i === 0 ? "is-on" : ""} />)}
        </span>
        <span className="lp-preview-main">
          <span className="lp-preview-top"><b>Good morning</b><small>{apps} apps · today</small></span>
          <span className="lp-preview-figs">
            <span><small>Upcoming</small><strong>12</strong></span>
            <span><small>Received</small><strong>₹8.4L</strong></span>
            <span><small>Needs you</small><strong>3</strong></span>
          </span>
          <span className="lp-preview-pipe"><i style={{ flex: 3 }} /><i style={{ flex: 5 }} /><i style={{ flex: 4 }} /></span>
          <span className="lp-preview-rows">
            {[["Anjali & Rahul", "In 6 days"], ["Meera & Arjun", "In 19 days"], ["Diya & Karthik", "In 34 days"]].map(([n, d]) => (
              <span key={n}><b>{n}</b><small>{d}</small></span>
            ))}
          </span>
        </span>
      </div>
      <div className="lp-preview-float is-proposal">
        <small>Proposal sent</small>
        <strong>₹5,62,500</strong>
        <span className="lp-preview-chip">✓ Approved</span>
      </div>
      <div className="lp-preview-float is-rsvp">
        <small>RSVPs</small>
        <strong>286 attending</strong>
        <span className="lp-preview-bar"><b style={{ width: "72%" }} /></span>
      </div>
    </div>
  );
}

/**
 * The public front door: Event Bridge as a product for wedding companies. What it does, three spotlights, plans and
 * pricing (monthly or yearly), add-ons, questions, and a way to book a demo. Team members sign in from the top bar.
 */
export default function Landing({ account, onSignOut }: { account?: string; onSignOut: () => void }) {
  const { catalog, brand, venues } = useConfig();
  const [billing, setBilling] = useState<"month" | "year">("month");
  const logo = assetUrl(brand.logo);
  const demo = `mailto:${brand.email}?subject=${encodeURIComponent(`${SITE.name} demo`)}`;
  const planMail = (name: string) => `mailto:${brand.email}?subject=${encodeURIComponent(`${SITE.name} ${name} plan`)}`;
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const byId = new Map(APPS.map((a) => [a.id, a]));

  return (
    <div className="lp">
      <SiteNav account={account} onSignOut={onSignOut} demo={demo} />

      <section className="lp-hero">
        <div className="lp-hero-text">
          <h1>
            Run every wedding from one <em>calm</em> workspace.
          </h1>
          <p className="lede">
            {SITE.name} brings enquiries, proposals, guests and seating, vendors, payments and a private page for every family into one place your
            whole team can use, on any device.
          </p>
          <div className="lp-hero-actions">
            <a className="btn-gold btn-lg" href={demo}>Book a demo</a>
            <button type="button" className="btn-outline-light btn-lg" onClick={() => go("lp-pricing")}>See pricing</button>
          </div>
          <ul className="lp-hero-facts">
            <li>{APPS.length} apps in one</li>
            <li>Works on any phone</li>
            <li>Your brand, your catalogue</li>
          </ul>
        </div>
        <HeroPreview apps={APPS.length} />
      </section>

      <section className="lp-proof" aria-label="At a glance">
        <p><strong>{APPS.length}</strong> apps, one sign-in</p>
        <p><strong>3</strong> outputs: PDF, Excel and web page</p>
        <p><strong>{catalog.elements.length}</strong> catalogue elements to start from</p>
        <p><strong>{venues.venues.length}</strong> sourced venues in the directory</p>
      </section>

      <main className="lp-main">
        <section id="lp-features" className="lp-jobs-wrap" aria-labelledby="lp-jobs-title">
          <header className="lp-head">
            <h2 id="lp-jobs-title">One workspace for the whole business</h2>
            <p className="lede">Every app shares the same weddings, clients and team, so nothing is typed twice.</p>
          </header>
          <ul className="lp-jobs">
            {APP_GROUPS.map((g) => (
              <li key={g.label}>
                <h3>{JOBS[g.label]?.title ?? g.label}</h3>
                <p>{JOBS[g.label]?.text}</p>
                <ul>
                  {g.apps.map((id) => {
                    const a = byId.get(id);
                    return a ? (
                      <li key={id}>
                        <span className="lp-jobs-icon"><Icon name={a.icon} size={16} /></span>
                        <span title={a.description}>{a.label}</span>
                      </li>
                    ) : null;
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        <div className="lp-features">
          {SPOTLIGHTS.map((f, i) => (
            <section key={f.id} className={`lp-feature${i % 2 ? " is-flipped" : ""}`} aria-labelledby={`lp-f-${f.id}`}>
              <div className="lp-feature-text">
                <h2 id={`lp-f-${f.id}`}>{f.title}</h2>
                <p>{f.text}</p>
                <ul>
                  {f.points.map((pt) => <li key={pt}>{pt}</li>)}
                </ul>
              </div>
              {f.mock}
            </section>
          ))}
        </div>
      </main>

      <section className="lp-photo">
        <img src={mandapPhoto} alt="The groom kisses the bride's cheek on a carved seat in a gold seaside mandap" loading="lazy" />
        <p>Built with a Kerala wedding team, and used on their weddings every season.</p>
      </section>

      <main className="lp-main">
        <section id="lp-pricing" className="lp-pricing" aria-labelledby="lp-pricing-title">
          <header className="lp-head">
            <h2 id="lp-pricing-title">Plans and pricing</h2>
            <p className="lede">Simple plans per company, not per wedding. Every plan has unlimited weddings and free updates.</p>
          </header>
          <div className="lp-switch" role="radiogroup" aria-label="Billing">
            <button type="button" role="radio" aria-checked={billing === "month"} className={billing === "month" ? "is-on" : ""} onClick={() => setBilling("month")}>
              Monthly
            </button>
            <button type="button" role="radio" aria-checked={billing === "year"} className={billing === "year" ? "is-on" : ""} onClick={() => setBilling("year")}>
              Yearly <span>2 months free</span>
            </button>
          </div>
          <ul className="lp-plans">
            {PLANS.map((pl) => (
              <li key={pl.id} className={pl.highlight ? "is-highlight" : ""}>
                {pl.highlight && <span className="lp-plan-flag">Most popular</span>}
                <h3>{pl.name}</h3>
                <p className="lp-plan-for">{pl.forWho}</p>
                <p className="lp-plan-price">
                  {pl.price === null ? (
                    <>
                      <strong>Custom</strong>
                    </>
                  ) : billing === "month" ? (
                    <>
                      <strong>{formatINRShort(pl.price)}</strong>
                      <span> / month</span>
                    </>
                  ) : (
                    <>
                      <strong>{formatINRShort(yearly(pl.price))}</strong>
                      <span> / year</span>
                    </>
                  )}
                </p>
                <p className="lp-plan-note">
                  {pl.users} ·{" "}
                  {pl.price === null
                    ? pl.from ? `from ${formatINRShort(pl.from)} a month, quoted` : "quoted for your team"
                    : billing === "month"
                      ? "plus GST, billed monthly"
                      : `${formatINRShort(Math.round(yearly(pl.price) / 12))} a month, plus GST`}
                </p>
                <ul className="lp-plan-list">
                  {pl.features.map((f) => (
                    <li key={f} className={f.startsWith("Everything in") ? "is-lead" : ""}>{f}</li>
                  ))}
                </ul>
                <a className={pl.highlight ? "btn-gold" : "btn-ghost"} href={planMail(pl.name)}>
                  {pl.price === null ? "Talk to us" : "Start free trial"}
                </a>
              </li>
            ))}
          </ul>
          <p className="lp-trial">14-day free trial of Professional, no card needed. Prices are indicative and exclude GST.</p>

          <details className="lp-compare">
            <summary>Compare all features</summary>
            <div className="lp-compare-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Feature</th>
                    {PLANS.map((pl) => (
                      <th key={pl.id} scope="col" className={pl.highlight ? "is-highlight" : ""}>{pl.name}</th>
                    ))}
                  </tr>
                </thead>
                {PLAN_FEATURES.map((g) => (
                  <tbody key={g.group}>
                    <tr className="lp-compare-group">
                      <th scope="colgroup" colSpan={PLANS.length + 1}>{g.group}</th>
                    </tr>
                    {g.rows.map((r) => (
                      <tr key={r.label}>
                        <th scope="row">{r.label}</th>
                        {PLANS.map((pl) => {
                          const v = r.values[pl.id];
                          return (
                            <td key={pl.id} className={pl.highlight ? "is-highlight" : ""}>
                              {v === true ? <span className="lp-yes" aria-label="Included">✓</span> : v === false ? <span className="lp-no" aria-label="Not included">—</span> : v}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </details>

          <div className="lp-addons">
            <h3>Add-ons</h3>
            <ul>
              {ADDONS.map((a) => (
                <li key={a.name}>
                  <span className="lp-addon-head">
                    <strong>{a.name}</strong>
                    <span>{formatINRShort(a.price)} <small>{a.per}</small></span>
                  </span>
                  <p>{a.note}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="lp-faq" className="lp-faq" aria-labelledby="lp-faq-title">
          <header className="lp-head">
            <h2 id="lp-faq-title">Questions</h2>
          </header>
          <div className="lp-faq-list">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <section className="lp-cta">
        <div className="lp-cta-text">
          <h2>See it with your own weddings</h2>
          <p className="lede">A 30-minute walk-through with one of your real enquiries. No slides.</p>
          <div className="lp-hero-actions">
            <a className="btn-gold btn-lg" href={demo}>Book a demo</a>
            <a className="btn-outline-light btn-lg" href={account ? "#/dashboard" : "#/login"}>{account ? "Open your dashboard" : "Team sign in"}</a>
          </div>
        </div>
      </section>

      <footer className="home-foot">
        <img src={logo} alt={brand.company} />
        <span className="home-foot-line">
          <span>{SITE.name}, {brand.legalName}</span>
          <a href={`tel:${brand.phone.replace(/[^+0-9]/g, "")}`}>{brand.phone}</a>
          <a href={`mailto:${brand.email}`}>{brand.email}</a>
          <a href="#/docs">Documentation</a>
        </span>
      </footer>
    </div>
  );
}

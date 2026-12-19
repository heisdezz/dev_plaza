# Dev Plaza — Product Requirements

**Working title:** Dev Plaza  
**Status:** Draft v0.1  
**Last updated:** 19 December 2026

## 1. Summary

Dev Plaza is a classifieds marketplace where developers list and sell codebases, apps, and app businesses, and where buyers find them and connect directly with the people who built them. The model is closer to Jiji than to a traditional software marketplace: listings, search, profiles, messaging, and a direct handoff to the seller.

Dev Plaza does **not** process, hold, or refund payments between buyers and sellers. Sellers publish their own checkout or payment link, and the transaction happens outside the platform. Dev Plaza makes money from seller subscriptions that increase listing capacity and visibility, optional listing boosts, and verification fees.

Trust is built through tiered account verification, listing-level checks, and visible safety warnings around off-platform payments.

## 2. Product principles

1. **Discovery and connection are the product.** Getting the right buyer to the right seller is the core job. Everything else supports that.
2. **Payments stay outside.** Dev Plaza is never a party to a buyer–seller sale. We do not collect card details, hold funds, or handle refunds and chargebacks.
3. **Verification is specific.** A badge means Dev Plaza checked something defined. It is not a guarantee that the code works, that the seller is trustworthy in every respect, or that a buyer will get their money back.
4. **Paid visibility is disclosed.** Sponsored placements are labelled. Editorial picks are earned, not bought. Organic ranking is not simply sold to the highest bidder.
5. **Sellers pay for reach, not for the right to exist.** A free seller can list and connect with buyers. Paid plans expand coverage and tooling.

## 3. Problem

Developers build saleable assets every day: side projects, SaaS products, starter kits, templates, client apps, and complete codebases. There is no focused, low-friction place to list them and reach buyers.

- **Sellers** resort to X, WhatsApp groups, GitHub, generic classifieds, theme marketplaces, or acquisition brokerages. Each has a narrow audience or high friction, and none captures developer context well.
- **Buyers** cannot easily tell who owns a codebase, whether it runs, what licence comes with it, or how to reach the seller. Generic marketplaces bury listings in noise; brokers add cost and slow everything down.
- **Trust is the bottleneck.** Without a simple way to show identity, business legitimacy, or ownership, serious buyers hesitate and low-effort scams crowd out good sellers.
- **Payments are not the hard part for many sellers.** They already have Paystack, Flutterwave, Gumroad, Lemon Squeezy, Stripe, or a bank transfer. What they need is a buyer, not another payment processor.

## 4. Who it's for

One account can act as both a buyer and a seller.

| Persona | What they want | How Dev Plaza helps |
| :--- | :--- | :--- |
| **Indie developer / solo maker** | Sell side projects, templates, or starter kits without building a storefront | Free listings, in-app chat, external checkout link, optional Pro plan for more listings and reach |
| **Agency / dev studio** | List multiple products and apps, look credible to buyers, hand leads to the right person | Verified Business badge, Studio plan with team seats, more listing slots and featured placements |
| **Founder / operator buying an app** | Buy a working app or starter to launch faster; avoid stolen code and fake sellers | Stack details, demo links, ownership/build badges, verification badges, safety warnings |
| **Developer buyer** | Source code, boilerplates, components, or a finished app to learn from or extend | Filters for stack, type, price, and badges; direct access to the seller |
| **App / micro-SaaS acquirer** | Acquire a live app with clear handover terms and credible numbers | Live-app listing details, handover checklist, ownership checks; verified revenue badge later |
| **Developer peer** | Meet other developers, show work, find collaborators | Developer profile with links and an "open to collaborate" flag, direct messages |

## 5. Jobs to be done

- **Seller:** "Help me find a serious buyer for my codebase or app without a commission or my own marketing site."
- **Buyer:** "Help me find a real product that fits my stack and budget, then put me in touch with the person who built it."
- **Acquirer:** "Show me evidence about ownership and how the product works before I discuss money."
- **Developer:** "Give me a profile where my work is visible and other developers can reach me."
- **Platform:** "Earn from visibility plans and verification without becoming a payment processor or escrow service."

## 6. Scope

### 6.1 In scope for MVP

- **Accounts and profiles:** email and phone sign-up, developer profile (bio, skills, links, location/timezone), "open to collaborate/work" flag, buyer/seller modes on one account.
- **Listings:** create, edit, pause, renew, mark sold, delete; multiple images, tags, stack, demo/repo links, price, licence/sale terms, included assets, ownership declaration, seller payment link.
- **Discovery:** keyword search, filters for type, stack, category, price, and verification; sorting; listing detail page; public seller profile.
- **Connections:** in-app messaging tied to a listing or profile, notifications, and an external "Buy on seller's link" redirect with a safety interstitial.
- **Verification:** Basic, Verified Developer, and Verified Business tiers; listing badges for Ownership, Build, and Demo checks.
- **Monetization:** Free, Pro, and Studio subscriptions; paid listing boosts; verification application fees. Dev Plaza's own fees are collected through a payment provider.
- **Seller dashboard:** listing performance, message and outbound-link activity, plan usage, boost credits, verification status, payment links.
- **Admin console:** verification queue, listing review, reports and takedowns, featured placement management, subscription/entitlement overrides, user suspension.
- **Policies:** terms of service, privacy policy, acceptable use, ownership and licensing rules, payment disclaimer, copyright/takedown process.

### 6.2 Out of scope and deliberate non-goals

- **Buyer–seller payment processing, escrow, fund holding, payouts, refunds, chargebacks, and transaction dispute resolution.** Dev Plaza does not act as agent or trustee for either side.
- **A sales commission or take rate.** There is no GMV-based fee in the MVP.
- **Git hosting, code hosting, app deployment, or runtime monitoring.**
- **Automated code escrow or ownership transfer.** These happen directly between buyer and seller.
- **A full freelance or staffing marketplace.** No hourly contracts, time tracking, or managed teams.
- **Buyer protection guarantees.** Safety tools exist, but Dev Plaza does not insure transactions.
- **Native mobile apps.** Web is responsive at launch.

### 6.3 Later candidates

Reviews tied to real connections, saved searches and alerts, verified revenue for live-app acquisitions, richer build verification, public developer directory, collaboration board, bundles, affiliate/referral program, team roles, and native mobile apps.

## 7. Listings

### 7.1 Listing types

| Type | What it is | Examples | Typical sale structure |
| :--- | :--- | :--- | :--- |
| **Codebase** | Source code and related assets that a buyer can run, learn from, or resell within a licence | SaaS boilerplate, template, UI kit, library, theme, script, component pack | Multi-buyer licence or exclusive one-off sale |
| **App** | A functioning web, mobile, or desktop product with source code and assets | Finished MVP, internal tool, mobile app, live micro-SaaS | Exclusive transfer, or limited-licence sale if the seller retains rights |

A live app or SaaS being sold as a business uses the **App** type. It exposes optional fields for monthly revenue, costs, traffic, and handover notes. Revenue is self-reported until the Revenue Check badge launches.

### 7.2 Listing fields

| Group | Fields | Notes |
| :--- | :--- | :--- |
| **Basics** | Title, summary, description, type, category, use-case tags | Required |
| **Pricing** | Price, currency, or "Contact for price"; sale model (exclusive vs multi-buyer licence) | Required |
| **Technical** | Tech stack, repo URL or preview access, demo URL, screenshots, video, setup notes, third-party dependencies, known limitations | Stack, media, and either a demo or repo/preview link required |
| **Rights and handover** | Ownership declaration, licence terms, what is included (designs, domains, accounts, docs), handover method, support/maintenance terms, seller refund policy | Ownership declaration and licence/sale terms required |
| **Live app (optional)** | Monthly revenue, monthly costs, traffic, age, reason for selling, accounts included | Self-reported at MVP |
| **Checkout and contact** | External payment link or "contact for payment details"; optional external contact/booking link | Payment link must be HTTPS |
| **Seller context** | Location, timezone, languages, typical response time | Location and timezone encouraged |

### 7.3 Listing lifecycle

`Draft → In review → Active → Paused / Sold / Expired / Removed`

- New listings pass automated checks for prohibited content, duplicate posts, and unsafe links. Listings that trigger a flag go to manual review.
- Exclusive/full-transfer sales require an **Ownership Check** and manual approval before activation.
- Sellers can apply for listing badges at any time. Badges attach to a specific listing version. Changing the core product, ownership, licence, or handover terms requires a recheck; price-only changes do not.
- A listing can be paused, marked sold, renewed, or removed by the seller. Dev Plaza can pause or remove listings that violate policy.
- Active listings expire after 60 days on Free, 90 days on Pro and Studio. Renewal is free while the seller is within their plan's active-listing limit.
- Listings beyond the active cap after a downgrade are paused, not deleted, with a grace period.

## 8. Discovery and connections

### 8.1 Search and discovery

- Search across title, summary, stack, and tags.
- Filters: listing type, category, tech stack, price range or "contact for price", verification tier, listing badges, sale model, location/timezone.
- Sort: relevance, newest, price low/high.
- Listing cards show title, price, type, stack tags, primary badge(s), seller verification, and media.
- The listing page shows the full description, gallery, stack, what is included, licence/handover terms, seller card, safety reminder, and the two connection actions: **Message seller** and **Buy on seller's link** (when a link exists).

### 8.2 Ranking and paid placement

Organic ranking considers search relevance, listing completeness and quality signals, freshness, verification and badge status, seller responsiveness, and report history. Paid placements are additional labelled slots, not a replacement for organic results.

- Sponsored slots are labelled **Sponsored** or **Featured**.
- Sponsored density per search page is capped so results remain useful.
- Editorial picks and newsletter features are chosen by Dev Plaza and cannot be purchased.
- Sellers can see which placements are paid and how much traffic they receive.

### 8.3 Connection flows

**Message seller**
1. A logged-in buyer starts a thread from a listing or seller profile.
2. The thread records the listing context. Both parties get in-app and email notifications.
3. MVP messages support text and links. File attachments are out of scope at launch.
4. Buyers and sellers can report or block abusive threads. Rate limits apply to new accounts.

**Buy on seller's link**
1. The buyer clicks **Buy on seller's link** and sees an interstitial showing the destination domain, the seller's verification tier, and a plain warning that Dev Plaza does not process the payment, hold funds, or guarantee a refund.
2. The buyer confirms and is redirected through a Dev Plaza tracking URL to the seller's checkout/payment page.
3. Dev Plaza logs the listing, buyer, timestamp, and destination domain for analytics and abuse detection. It does not see or store payment details.
4. If the destination is unreachable or reported as malicious, the link is disabled and the seller is notified.

**External link rules**
- Only HTTPS links are accepted. Known payment and checkout domains are easier to approve; custom domains require domain or business verification.
- Links are checked against malware/phishing lists at submission and on a recurring basis.
- Dev Plaza may show the destination domain before redirect and may reject URL shorteners to keep destinations visible.
- Sellers may not ask buyers to pay through Dev Plaza, claim Dev Plaza buyer protection, or use Dev Plaza branding on their checkout pages.

**Developer-to-developer connection**
- Every seller has a public developer profile with bio, skills, links, and an "open to collaborate" status.
- Any logged-in user can message a profile directly. A full developer directory is planned for later.

### 8.4 Notifications

Email and in-app notifications for new messages, listing approval/rejection, verification decisions, subscription renewals and failures, boost credit use, and reports involving the user's listings.

## 9. Verification and trust

Verification operates at two levels: **account tiers** and **listing badges**.

### 9.1 Account verification tiers

| Tier | Name | Who it's for | Requirements | What it proves | Valid for |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **0** | Basic | Any account | Verified email and phone (OTP) | Account is reachable | Ongoing |
| **1** | Verified Developer | Individual sellers, freelancers, indie makers | Government ID + liveness selfie, verified email/phone, and one public work link (GitHub, portfolio, or equivalent) | Identity checks out and the person has a public body of work | 12 months |
| **2** | Verified Business | Agencies, studios, companies | Business registration document (e.g. CAC in Nigeria or local equivalent), authorized representative's Tier 1 identity check, and a business domain, email, or phone | The person represents a registered business | 12 months |

**Rules**

- Verification is optional for buying and for free listings.
- Tier 1 is required to buy a paid subscription or boost. Tier 2 is required for the Studio plan and team seats. This keeps paid, higher-reach accounts accountable.
- Verification fees are separate from subscriptions and cover the cost of review. Paying for verification never guarantees approval.
- Renewal requires rechecking identity/business status. Expired tiers remove the badge and paid-plan eligibility; listings beyond the Free cap are paused.
- Identity documents are stored encrypted, accessible only to the verification team, never shown publicly, and deleted according to the data retention policy. A specialist KYC provider should handle document capture and liveness where practical.

**What verification does not mean:** Dev Plaza does not warrant code quality, legality, ownership of every component, or buyer satisfaction. Those risks stay with the parties, and badges must never be presented as a guarantee or insurance.

### 9.2 Listing badges

Listing badges are checks performed on a specific listing. They are not account tiers.

| Badge | What Dev Plaza checks | MVP? |
| :--- | :--- | :--- |
| **Ownership checked** | Seller demonstrates control of the repo, domain, hosting, app-store account, or business, and signs the ownership declaration; manual review for exclusive sales | Yes |
| **Build checked** | Reviewer gets repo/preview access and confirms the project installs, builds, and runs as described within an agreed scope | Yes |
| **Demo checked** | A live demo or app exists and the core flow works | Yes |
| **Revenue checked** | Read-only access to payment/business dashboards confirms stated revenue range; only the range is published, with consent | Later |

- Sellers apply for badges per listing. Reviewers record the check performed and the date.
- Badges expire after 12 months or when the core product, ownership, or handover terms change.
- An exclusive/full-transfer listing cannot go live without an Ownership Check.

### 9.3 Reputation

Reputation signals are earned, not purchased: seller response time, response rate, account age, number of active and sold listings (marked sold by the seller), connection feedback, and upheld reports. A "Top Seller" style badge can launch after enough confirmed transaction volume exists; it is never for sale.

### 9.4 Safety and moderation

**Prohibited listings and behaviour**

- Stolen, leaked, cracked, or unlicensed code, or assets the seller has no right to resell
- Malware, spyware, phishing kits, credential dumps, or tools whose primary purpose is harm
- Fake demos, fabricated revenue/traffic claims, or misrepresented ownership
- Reselling templates/themes in breach of their licence
- Abuse, hate, sexual content involving minors, illegal goods, or regulated items
- Spam, duplicate listings, impersonation, fake reviews, or payment-link phishing
- Attempts to present Dev Plaza as a payment processor or dispute resolver for a sale

**Moderation flow**

- Every listing includes a binding ownership and rights declaration.
- Automated checks cover keywords, duplicate detection, link reputation, and new-account risk. Reports and flagged items enter a prioritised queue.
- Report reasons: stolen code/IP, scam or fraud, misleading listing, unsafe link, prohibited content, spam, other.
- Target response times: acknowledge reports within 24 hours and take action on clearly harmful listings within 72 hours. CSAM and active phishing are escalated immediately.
- Enforcement ladder: listing correction request → listing pause/removal → feature restriction (boosts, payouts links) → account suspension. Severe cases skip straight to suspension.
- Copyright owners can submit takedown notices with a defined counter-notice process. Repeat infringers are banned.
- Suspended accounts lose active listings and subscription benefits without refund for the unused period where allowed by law and the terms of service.
- Successful appeals restore listings and badges where appropriate.

### 9.5 Payments and transaction boundaries

Dev Plaza charges only its own fees (subscriptions, boosts, verification) through a third-party payment provider. That is separate from buyer–seller transactions.

- Sellers are responsible for their own tax, licence compliance, delivery, support, refunds, and chargebacks.
- Buyers and sellers resolve transaction disputes directly. Dev Plaza may remove content or accounts for policy violations, but does not adjudicate refunds or force a seller to deliver.
- Before any off-platform redirect, the buyer sees a clear, unskippable message that Dev Plaza is not handling the payment.
- Seller checkout pages must not use Dev Plaza logos or claim Dev Plaza buyer protection.
- Support responses about a completed transaction direct the user to the seller and, where relevant, the payment provider they used.

## 10. Monetization

### 10.1 Revenue streams

1. **Seller subscriptions** — monthly or annual plans that expand active listings, media, featured placements, analytics, seats, and support.
2. **Listing boosts** — paid featured placement for a fixed period, sold individually or included as plan credits.
3. **Verification fees** — annual Tier 1 and Tier 2 application/renewal fees, priced to cover review costs.
4. **Later:** category sponsorships, promoted developer profiles, and recruitment/collaboration features.

### 10.2 Subscription plans (initial hypothesis)

Plan limits are a starting point to validate with sellers, not final pricing.

| | **Free (Launch)** | **Pro** | **Studio** |
| :--- | :--- | :--- | :--- |
| **Best for** | Trying the platform | Active indie sellers | Agencies and studios |
| **Price** | ₦0 | TBD monthly / annual | TBD monthly / annual |
| **Active listings** | 2 | 15 | 50 |
| **Media per listing** | 5 images | 10 images + 1 video | 20 images + videos |
| **Featured coverage** | Standard search placement | 2 boost credits per month; priority human review | 8 boost credits per month; 1 category spotlight per month, subject to availability |
| **Team seats** | 1 | 1 | 3 (later 5) |
| **Analytics** | Views, messages | Views, unique views, messages, link clicks, listing conversion | Everything in Pro plus export and demand insights |
| **Profile** | Standard | Custom call-to-action and links | Custom call-to-action, links, and business profile |
| **Support** | Email | Priority email | Priority email and onboarding call |
| **Verification required** | Basic (Tier 0) | Verified Developer (Tier 1) | Verified Business (Tier 2) |

**What "more coverage" means**

- **Inventory coverage:** more active listings at once.
- **Media coverage:** more images and video on listings.
- **Visibility coverage:** included boost credits, category spotlights, and more eligible sponsored placements.
- **Audience coverage:** where available, inclusion in Dev Plaza's newsletter, social channels, or curated collections. This is at Dev Plaza's discretion and is not sold as a guaranteed slot.
- **Insight coverage:** deeper analytics and exports.
- **Team coverage:** more seats to manage listings.
- **Support coverage:** faster human review and support.

Plans never guarantee sales, leads, or ranking position. Sponsored placements remain labelled.

### 10.3 Billing and entitlement rules

- Currency and local payment methods follow the launch market. Annual plans receive a discount to be tested during validation.
- Upgrades take effect immediately and grant the new plan's credits from that point. Downgrades take effect at the end of the current billing period.
- Unused monthly boost credits expire at the end of the billing cycle. Purchased boosts keep their own fixed duration.
- Failed renewal payments enter a 7-day grace period with reminders. After that, the account drops to Free entitlements; excess listings are paused, not deleted.
- On cancellation, benefits continue until the period ends. Listings beyond the Free cap are paused with a 7-day grace period before further restriction.
- Dev Plaza fees are generally non-refundable once billed, except where required by law. Boost credits are non-refundable once served; verification fees are non-refundable once review starts.
- Sellers can see remaining listing slots and boost credits at any time in the dashboard. The system must block publishing or boosting when the entitlement is exhausted.

### 10.4 Boost rules

- A boost places a listing in labelled featured slots in its category, relevant search results, or the homepage for 7, 14, or 30 days.
- Boost inventory is capped per category and page so paid placements do not crowd out organic results.
- Boosts do not bypass verification, review, or moderation rules.
- If a listing is removed for a policy violation, unused boost days are forfeited.

## 11. Key user flows

### 11.1 Seller onboarding and first listing

1. Sign up with email and phone → Basic (Tier 0).
2. Complete developer profile (bio, links, skills, timezone).
3. Create a listing: type, description, stack, media, links, price, licence/handover, ownership declaration, payment link.
4. Automated checks run. Non-exclusive Free listings publish if clean; exclusive sales and flagged listings go to review.
5. Seller optionally applies for Verified Developer and/or listing badges.
6. Seller optionally upgrades to Pro, unlocking more slots, boost credits, and analytics.

### 11.2 Buyer finds a listing and connects

1. Buyer lands on search/category/home, filters by stack, type, price, and badges.
2. Opens a listing, reviews details and badges, and checks the seller profile.
3. Chooses **Message seller** or, when available, **Buy on seller's link**.
4. The payment-link flow shows the safety interstitial and redirects to the seller's checkout.
5. The seller receives the message or link-click lead and follows up directly.

### 11.3 Verification application

1. Seller selects a tier, pays the application fee, and submits documents.
2. Automated identity checks run; manual review resolves mismatches or business documents.
3. Approval adds the badge to the account and unlocks plan eligibility. Rejection includes a reason and appeal path.
4. Renewal reminders go out 30 days before expiry.

### 11.4 Report and takedown

1. User reports a listing, message, seller, or link.
2. Report is triaged by severity; urgent safety issues are escalated immediately.
3. Reviewer pauses, removes, or clears the item and notifies the reporter.
4. Repeat violations trigger account restrictions.

## 12. MVP release criteria

The MVP is ready for a pilot when all of these are true:

- A new seller can register, verify phone, publish a clean Free listing, and appear in search.
- A buyer can search/filter, open the listing, see verification information, message the seller, and go through the external-link interstitial to a seller's checkout.
- A seller can apply for Verified Developer; an admin can approve or reject it; the badge appears on the profile and listings and unlocks Pro purchase.
- A seller can subscribe to Pro and use a boost credit; entitlements and caps are enforced; cancellation and failed renewal behave as specified.
- An exclusive App listing requires Ownership Check before going live.
- An admin can review reports, remove a listing, suspend a seller, and disable an unsafe payment link.
- Dev Plaza stores no buyer–seller payment details and every outbound checkout link shows the payment disclaimer.
- Seller dashboard shows views, messages, and outbound link clicks. Admin analytics shows the core funnel and revenue metrics.

## 13. Success metrics

**North Star:** **Weekly qualified connections** — unique buyer–listing pairs where the buyer sends a message or clicks an outbound checkout link in the last 7 days, excluding sellers and flagged spam.

| Area | Metrics |
| :--- | :--- |
| **Supply** | Active listings, new listings per week, verified seller share, share of listings with at least one badge, Free-to-paid conversion |
| **Demand** | Weekly active buyers, search-to-listing-view rate, listing-view-to-connection rate, outbound-link click rate |
| **Matching quality** | Seller response rate and median first-response time, time to first connection for new listings, self-reported sold rate |
| **Trust** | Report rate per 1,000 listings, upheld report share, median report resolution time, verification approval rate, verification turnaround time |
| **Revenue** | MRR/ARR, paid conversion, boost attach rate, boost credit utilization, verification revenue, churn, ARPU |
| **Guardrails** | Spam message rate, broken outbound links, policy takedowns, payment-link complaints, repeat-offender rate |

GMV is not a primary metric because Dev Plaza does not observe payments. Self-reported "marked sold" data is a useful secondary signal only. Outbound-link clicks measure intent, not completed purchases.

## 14. Roadmap (indicative)

**Phase 0 — Validation (4–6 weeks)**
Interview 20–30 sellers and buyers. Run a landing page and a concierge board where listings are added manually. Test willingness to pay for Pro coverage and for verification. Confirm launch market, pricing, and payment-link behaviour.

**Phase 1 — MVP (8–12 weeks)**
Accounts, listings, search, profiles, messaging, external-link handoff, tiered verification, listing badges, subscriptions and boosts, admin console, safety and policy pages. Launch with seeded supply from a small group of verified sellers.

**Phase 2 — Growth**
Reviews, saved searches and alerts, Revenue Check for live apps, richer build verification, developer directory, collaboration board, annual plans, referral program, and deeper analytics.

**Phase 3 — Expansion**
Category sponsorships, team roles and workflows, international markets and currencies, native mobile apps if usage justifies them.

## 15. Risks and mitigations

| Risk | Why it matters | Mitigation |
| :--- | :--- | :--- |
| **Buyers are defrauded off-platform** | Dev Plaza earns from sellers but buyers take the payment risk | Visible verification tiers and listing badges, link domain checks, mandatory safety interstitial, fast report handling, ownership checks for exclusive sales, clear public disclaimers |
| **Stolen or leaked code is listed** | Harms original owners and destroys marketplace credibility | Ownership declaration, ownership checks, takedown/DMCA process, repeat-infringer bans, manual review for exclusive sales |
| **Payment links are used for phishing** | Turns Dev Plaza into a distribution channel for scams | HTTPS-only links, domain verification, URL reputation checks, no shorteners, interstitial showing destination, disable and review on reports |
| **Paid plans do not deliver leads** | Sellers churn quickly if coverage feels empty | Launch with focused supply, measure qualified connections per plan, show honest analytics, cap sponsored density so organic results stay useful, include boosts whose value is measurable |
| **Chicken-and-egg marketplace** | Buyers come for listings; sellers stay for buyers | Seed supply with verified sellers, focus on a narrow launch niche, publish useful content and collections, avoid opening too many categories at once |
| **Verification becomes a bottleneck or checkbox** | Slow reviews hurt good sellers; weak checks let bad actors through | Clear tier requirements and SLAs, third-party KYC for documents and liveness, risk-based manual review, annual re-verification, never sell guaranteed approval |
| **Users bypass the platform after first contact** | Reduces visibility and subscription value | Accept some leakage; monetize discovery and visibility rather than GMV; keep messaging and profiles useful enough that sellers want to stay |
| **Regulatory and platform liability** | Handling ID data and hosting listings creates obligations in different markets | Collect only what verification needs, encrypt and limit access, publish clear terms and privacy policy, consult local counsel before launch, localize as the market expands |
| **Verification badge is read as a guarantee** | Could increase complaints and liability when a deal goes wrong | Precise badge names and explanations, disclaimer on every badge and redirect, terms that state Dev Plaza is not a party to the sale |

## 16. Assumptions

- The launch market is Nigeria-first (the Jiji reference, local payment methods such as Paystack, and NGN pricing), while listings can be in English and buyers/sellers can be remote. Confirm before build.
- Sellers already have or can create their own checkout/payment links. Dev Plaza only links to them.
- In-app messaging is needed at launch because "connecting developers" is part of the value proposition, not a later add-on.
- The marketplace can attract enough quality supply before opening many categories. Launch categories should be narrow: SaaS starter kits/boilerplates and complete web/mobile apps.
- Dev Plaza will charge its own fees through a payment provider; that does not make it a party to buyer–seller transactions.

## 17. Open questions

| # | Question | Current recommendation |
| :--- | :--- | :--- |
| 1 | Which market and currency launch first? | Nigeria-first, NGN, English; validate demand before expanding |
| 2 | What are the final plan prices and limits? | Test the limits above with 20–30 sellers; run price tests before locking plans |
| 3 | Which payment/checkout link providers are accepted? | Allow common checkout providers and verified custom domains; no shorteners at launch |
| 4 | Do we in-app chat at launch or only contact reveal? | Build in-app chat; it is central to developer connection and keeps conversations reportable |
| 5 | Do we allow custom dev services/gigs? | Not in MVP. Profiles can show "open to work/collab" and accept DMs, but no service listings until supply and moderation capacity are proven |
| 6 | Are live revenue-generating app acquisitions in MVP? | Allow App listings with optional self-reported revenue fields; Verified Revenue badge comes later |
| 7 | Which KYC provider and retention period? | Choose a provider that supports Nigerian IDs and liveness; retain documents only as long as needed for verification, appeals, and legal obligations |
| 8 | Who is the billing provider for Dev Plaza's own fees? | Pick a provider that supports subscriptions, local cards, and transfers in the launch market |
| 9 | What is the product's final name and domain? | Keep "Dev Plaza" as working title until brand and domain checks are complete |
| 10 | Should Tier 1 verification be required before any paid plan? | Yes. It reduces fraud on higher-reach accounts and gives the badge real meaning |

## 18. Glossary

- **Listing:** A codebase or app put up for sale by a seller.
- **Connection:** A buyer-initiated message or outbound checkout-link click tied to a listing or profile.
- **Boost:** A paid, time-limited, labelled featured placement for a listing.
- **Coverage:** The combination of listing slots, media, paid placements, distribution, analytics, seats, and support included in a plan.
- **Verification tier:** Account-level identity or business verification (Basic, Verified Developer, Verified Business).
- **Listing badge:** A check performed on a specific listing (Ownership, Build, Demo, Revenue).
- **Payment link:** An external URL owned by the seller where the buyer pays. Dev Plaza links to it and never processes the payment.

# Marketplace Discovery & Search

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Delivers the public marketplace experience across `/`, `/listings`, and `/listings/$id`, including debounced keyword search, multi-facet filtering, sorting, capped labelled Sponsored/Featured slots, full listing detail views, view/unique-view tracking, and the unskippable **Buy on seller's link** off-platform payment safety interstitial with outbound tracking redirect.

## Key files

- `src/components/layout/public-shell.tsx` — shared public header (`PublicNavbar`) and footer (`PublicFooter`) linking to marketplace browse, categories, safety guide, policies, and dashboard/admin.
- `src/components/listings/listing-card.tsx` — marketplace card showing cover image/type placeholder, sponsored/featured badge, exclusive pill, stack tags, listing check badges, price, and seller verification tier.
- `src/routes/index.tsx` — marketplace landing page redesigned with Magic UI components (`AnimatedGridPattern`, `AnimatedShinyText`, `BorderBeam`, `Marquee`, `NumberTicker`, `MagicCard`, `ShineBorder`) plus lightweight CSS radial glow, dot, and grid backgrounds (stripped heavy `LightRays`, `DotPattern` motion nodes, `RetroGrid` WebGL shader, and `BlurFade` scroll blur animations for smooth 60fps rendering). Includes centered hero search bar, live marketplace stats, clickable tech-stack marquee, category quick filters, featured & latest listings grid, trust explainer spotlight cards, asset-type showcase cards, off-platform payment safety banner with amber shine border, and a closing seller CTA band.
- `src/routes/listings.index.tsx` — browse/search page with debounced keyword search (`use-debounce`), filters (type, category, stack, sale model, seller verification tier, listing badge, price range, contact-for-price, location/timezone), sort (`relevance`, `newest`, `price_asc`, `price_desc`), and capped Sponsored/Featured section (max 2 per page).
- `src/routes/listings.$id.tsx` — full listing detail page with image gallery, badges, description, demo/repo links, self-reported live-app metrics (for App listings), stack/tags/setup notes, rights & handover terms, seller trust card, **Message seller** CTA, **Report listing** / **Report link** dialogs, and the unskippable **Buy on seller's link** interstitial.
- `backend/internal/api/listings.go` — `POST /api/dev-plaza/listings/{id}/view` and `POST /api/dev-plaza/listings/{id}/outbound` (logs `outbound_clicks` with listing, buyer, timestamp, and destination domain; never stores payment details; blocks disabled links).

## Verification

1. `bun run typecheck` and `bun run build` pass.
2. Backend smoke test confirmed `views`, `uniqueViews`, and `outboundClicks` increment properly and log to `outbound_clicks`.
3. Prohibited keywords route listings to `in_review`, and URL shorteners (`bit.ly`) are rejected on payment links.

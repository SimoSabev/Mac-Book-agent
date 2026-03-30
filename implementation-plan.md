# Implementation Plan: MacBook Deal Tracker (Europe)

## Summary

A personal full-stack web app that scrapes MacBook deals across Europe every few hours, stores them in Supabase, sends SMS + email notifications when prices drop below thresholds, and displays all results on a clean frontend organised by model and condition.

**Stack:** Next.js 14 (App Router) · Supabase (PostgreSQL) · Vercel Free · GitHub Actions (cron) · ntfy.sh (SMS/push, free) · Resend (email, free)

**Live URL:** Your Vercel deployment link (share with no one — personal use)

**Notifications go to:**
- SMS: `+359885031865`
- Email: `sabevsimeon08@gmail.com`, `simeonsabev.webdev@gmail.com`

---

## Architecture Overview

```
GitHub Actions Cron (every 3h) ← FREE, replaces Vercel Pro
      │
      ▼
/api/scrape (Next.js API Route)
      │
      ├─► Scraper modules (one per source)
      │         │
      │         ▼
      │   Normalise to standard offer shape
      │         │
      │         ▼
      │   Supabase → offers table
      │         │
      │         ▼
      │   Compare vs thresholds
      │         │
      │         ▼
      │   Trigger notifications (Twilio + Resend)
      │
      └─► Return summary

Frontend (Next.js pages)
      │
      ▼
Supabase → read offers
      │
      ▼
Display in categories
```

---

## Phase 1 — Project Setup

### 1.1 Init Next.js Project
```bash
npx create-next-app@latest macbook-tracker \
  --typescript --tailwind --app --src-dir
cd macbook-tracker
```

### 1.2 Install Dependencies
```bash
npm install @supabase/supabase-js         # database
npm install node-fetch                     # for ntfy.sh push notifications (free SMS alternative)
npm install resend                         # email
npm install cheerio                        # HTML parsing
npm install playwright                     # JS-heavy scrapers
npm install @playwright/browser-chromium   # headless browser
npm install zod                            # data validation
npm install date-fns                       # date utils
```

### 1.3 Environment Variables
Create `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

NTFY_TOPIC=macbook-deals-your-secret-topic   # e.g. "macbook-simeon-abc123" — private

RESEND_API_KEY=your_resend_key

CRON_SECRET=random_secret_string_for_security
```

Add the same vars in Vercel Dashboard → Settings → Environment Variables.

---

## Phase 2 — Supabase Database

### 2.1 Create Tables

Run in Supabase SQL editor:

```sql
-- Main offers table
create table offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  model text not null,           -- 'air' | 'pro'
  chip text,                     -- 'm1' | 'm2' | 'm3' | 'm4' | 'm5'
  condition text not null,       -- 'new' | 'refurbished' | 'second-hand'
  price_eur numeric not null,
  price_original numeric,
  currency char(3),
  source text not null,
  source_url text not null,
  country char(2),
  grade text,
  ram_gb integer,
  storage_gb integer,
  screen_inch numeric,
  image_url text,
  in_stock boolean default true,
  scraped_at timestamptz default now(),
  created_at timestamptz default now()
);

-- Price history (for % below average calculation)
create table price_history (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  source_url text not null,
  price_eur numeric not null,
  recorded_at timestamptz default now()
);

-- Notification log (avoid duplicate alerts)
create table notifications_sent (
  id uuid primary key default gen_random_uuid(),
  offer_url text not null,
  price_eur numeric not null,
  sent_at timestamptz default now()
);

-- Indexes
create index on offers (model, condition, chip);
create index on offers (price_eur);
create index on offers (scraped_at desc);
```

### 2.2 Price Thresholds (hardcoded config — easy to change)

```typescript
// src/config/thresholds.ts
export const THRESHOLDS = {
  // Absolute price limits (EUR) — notify if below
  absolute: {
    'pro-new':          1700,
    'pro-refurbished':  1200,
    'pro-second-hand':  900,
    'air-new':          1000,
    'air-refurbished':  750,
    'air-second-hand':  550,
  },
  // % below rolling 30-day average — notify if deal is this % cheaper
  percentBelowAverage: 12,
}
```

---

## Phase 3 — Scraper Modules

Each scraper is a standalone TypeScript function that returns `Offer[]`.

### 3.1 Scraper Interface
```typescript
// src/scrapers/types.ts
export interface Offer {
  title: string
  model: 'air' | 'pro' | 'unknown'
  chip: string | null
  condition: 'new' | 'refurbished' | 'second-hand'
  price_eur: number
  price_original?: number
  currency: string
  source: string
  source_url: string
  country: string
  grade?: string
  ram_gb?: number
  storage_gb?: number
  in_stock: boolean
  image_url?: string
}

export type Scraper = () => Promise<Offer[]>
```

### 3.2 Scrapers to Build (Priority Order)

#### Tier 1 — Build First

**1. Apple Refurbished (all EU stores)**
```
File: src/scrapers/apple-refurbished.ts
Method: fetch + cheerio
URLs: apple.com/bg/shop/refurbished, /de/, /gb/, /fr/, /it/, /es/
Data: JSON embedded in page (Apple uses structured data)
Notes: Parse <script type="application/json"> — no JS render needed
```

**2. Back Market**
```
File: src/scrapers/back-market.ts
Method: Playwright (React SPA)
URL: backmarket.com/en-us/search?q=macbook (adjust per locale)
Notes: Has locale subdomains — scrape .fr, .de, .co.uk, .it, .es
Data: JSON in __NEXT_DATA__ script tag
```

**3. eMag Bulgaria**
```
File: src/scrapers/emag-bg.ts
Method: fetch + cheerio
URL: emag.bg/search/macbook
Notes: Straightforward HTML, easy to parse
```

**4. Pazaruvaj.com**
```
File: src/scrapers/pazaruvaj.ts
Method: fetch + cheerio
URL: pazaruvaj.com (search macbook)
Notes: Bulgarian price aggregator — gets many BG shops in one scrape
```

**5. Idealo**
```
File: src/scrapers/idealo.ts
Method: Playwright
URL: idealo.de/preisvergleich/Computer/MacBook.html
Notes: Covers DE, UK, FR, IT, ES — single scrape covers many markets
Data: JSON-LD structured data in page
```

**6. eBay (via Browse API)**
```
File: src/scrapers/ebay.ts
Method: eBay Browse API (free REST API)
Sites: ebay.de, ebay.co.uk, ebay.fr, ebay.it, ebay.es
Auth: Register at developer.ebay.com — free
Notes: Search "macbook pro m3" etc., filter condition
```

**7. CeX**
```
File: src/scrapers/cex.ts
Method: CeX has a public JSON endpoint
URL: uk.webuy.com/api/v3/boxes?q=macbook&categoryIds=2
Notes: Pure JSON, easiest scraper to write
Ships to BG from UK — worth the monitor
```

**8. OLX Bulgaria**
```
File: src/scrapers/olx-bg.ts
Method: fetch + cheerio
URL: olx.bg/ads/q-macbook/
Notes: Second-hand focus, private sellers — check price_eur manually
```

**9. Amazon DE (via Keepa API)**
```
File: src/scrapers/amazon-keepa.ts
Method: Keepa API (~€15/mo) or PA API (free, needs affiliate)
Notes: Tracks Warehouse deals, Lightning Deals, price drops
Covers: amazon.de, amazon.co.uk, amazon.fr, amazon.it, amazon.es
```

**10. Pepper/Mydealz RSS**
```
File: src/scrapers/pepper-rss.ts
Method: Parse RSS feed
URL: mydealz.de/rss/search/macbook
Notes: Free, zero scraping issues, human-curated deals
Also: dealabs.com/rss, hotukdeals.com/rss
```

#### Tier 2 — Add After Tier 1 Works

| Scraper | Method | Notes |
|---|---|---|
| `refurbed.ts` | fetch + cheerio | Austrian refurb |
| `cyberport.ts` | fetch + cheerio | German Apple specialist |
| `alternate.ts` | fetch + cheerio | DE/NL |
| `coolblue.ts` | fetch + cheerio | NL/BE |
| `pccomponentes.ts` | fetch + cheerio | Best Spain prices |
| `technopolis-bg.ts` | fetch + cheerio | Bulgarian retailer |
| `geizhals.ts` | Playwright | AT/DE/CH aggregator |
| `mediamarkt-de.ts` | fetch + cheerio | Germany's biggest |

#### Tier 3 — Nice to Have
- `leboncoin.ts`, `wallapop.ts`, `subito.ts` — country classifieds
- `allegro.ts`, `olx-ro.ts` — Eastern Europe second-hand
- `elkjop.ts` — Nordic

---

## Phase 4 — Normalisation & Storage

### 4.1 Price Normaliser (Currency → EUR)
```typescript
// src/utils/currency.ts
// Fetch ECB exchange rates daily and cache in Supabase
// Convert all prices to EUR for comparison
```

### 4.2 Model/Chip Detection
```typescript
// src/utils/classify.ts
// Parse title string → model ('air'|'pro') + chip ('m3'|'m4' etc.)
// Use regex patterns:
//   /macbook\s+pro/i → 'pro'
//   /macbook\s+air/i → 'air'
//   /\bm([1-5])\b/i → chip
//   /(\d+)gb?\s+ram/i → ram_gb
//   /(\d+)(gb|tb)\s+ssd/i → storage_gb
```

### 4.3 Deduplication
- Hash `source + source_url + price` — skip insert if already stored today
- Update `in_stock = false` for listings no longer found

---

## Phase 5 — Notifications

### 5.1 Notification Logic
```typescript
// src/lib/notifications.ts

async function shouldNotify(offer: Offer): Promise<boolean> {
  const key = `${offer.model}-${offer.condition}`
  const absoluteLimit = THRESHOLDS.absolute[key]

  // Check 1: absolute price threshold
  if (offer.price_eur < absoluteLimit) return true

  // Check 2: % below 30-day rolling average
  const avg = await get30DayAverage(offer.source_url)
  if (avg && offer.price_eur < avg * (1 - THRESHOLDS.percentBelowAverage / 100)) return true

  return false
}

async function sendNotifications(offer: Offer) {
  // Check if already notified for this URL at this price (within 24h)
  const alreadySent = await checkNotificationLog(offer.source_url, offer.price_eur)
  if (alreadySent) return

  await sendPushNotification(offer)  // ntfy.sh — free, instant on phone
  await sendEmail(offer)             // Resend — free
  await logNotification(offer)
}
```

### 5.2 Push Notification via ntfy.sh (FREE — replaces SMS cost)

**ntfy.sh** is a free, open-source push notification service. Install the ntfy app on your phone, subscribe to your private topic, and get instant push notifications — no cost, no account needed.

**Setup:**
1. Install `ntfy` app on your phone (Android / iOS)
2. Subscribe to topic: `macbook-deals-your-secret-topic` (make it unguessable)
3. Done — notifications arrive instantly

```typescript
// src/lib/push.ts
export async function sendPushNotification(offer: Offer) {
  const topic = process.env.NTFY_TOPIC  // e.g. "macbook-simeon-abc123"

  const message = [
    `€${offer.price_eur} — ${offer.title}`,
    `${offer.condition} | ${offer.source} (${offer.country})`,
    offer.source_url,
  ].join('\n')

  await fetch(`https://ntfy.sh/${topic}`, {
    method: 'POST',
    headers: {
      'Title': `MacBook Deal: €${offer.price_eur}`,
      'Priority': offer.chip?.startsWith('m3') || offer.chip?.startsWith('m4') ? 'urgent' : 'default',
      'Tags': 'apple,computer',
      'Click': offer.source_url,
    },
    body: message,
  })
}
```

> **Why ntfy over Twilio:** 100% free, instant push to phone, includes clickable link directly to offer. Twilio SMS costs ~€0.05 per message which adds up.

### 5.3 Email via Resend
```typescript
// src/lib/email.ts
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)
const RECIPIENTS = ['sabevsimeon08@gmail.com', 'simeonsabev.webdev@gmail.com']

export async function sendEmail(offer: Offer) {
  await resend.emails.send({
    from: 'MacBook Tracker <noreply@yourdomain.com>',
    to: RECIPIENTS,
    subject: `MacBook Deal: €${offer.price_eur} — ${offer.title}`,
    html: buildEmailHTML(offer), // styled HTML email
  })
}
```

---

## Phase 6 — API Routes (Vercel)

### 6.1 Scrape Trigger Endpoint
```typescript
// src/app/api/scrape/route.ts
// Protected by CRON_SECRET header
// Runs all scrapers in parallel (Promise.allSettled)
// Normalises, deduplicates, stores, checks thresholds, notifies
```

### 6.2 Offers API (for frontend)
```typescript
// src/app/api/offers/route.ts
// GET /api/offers?model=pro&condition=new&limit=50
// Reads from Supabase, returns JSON
```

---

## Phase 7 — Vercel Cron Job

### 7.1 GitHub Actions Cron (FREE — no Vercel Pro needed)

Create `.github/workflows/scrape.yml` in your repo:

```yaml
name: Scrape MacBook Deals
on:
  schedule:
    - cron: '0 */3 * * *'   # every 3 hours, all day
  workflow_dispatch:          # manual trigger button in GitHub UI

jobs:
  scrape:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger scrape endpoint
        run: |
          curl -s -o /dev/null -w "%{http_code}" \
            -X POST https://your-app.vercel.app/api/scrape \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}"
```

Add `CRON_SECRET` in GitHub repo → Settings → Secrets → Actions.

Free tier: **2000 minutes/month** — running every 3h costs ~240 min/month. Well within limits.

### 7.2 Protect the endpoint
```typescript
// In /api/scrape/route.ts
const secret = request.headers.get('authorization')
if (secret !== `Bearer ${process.env.CRON_SECRET}`) {
  return Response.json({ error: 'Unauthorized' }, { status: 401 })
}
```
Vercel automatically sends the auth header for cron jobs.

---

## Phase 8 — Frontend

### 8.1 Page Structure
```
/ (homepage)
  ├── Header: "MacBook Deal Tracker 🇪🇺"
  ├── Last updated: timestamp
  ├── Stats bar: total offers, cheapest new, cheapest refurb
  │
  ├── Tab: MacBook Air
  │   ├── Section: New
  │   │   └── Offer cards (sorted by price asc)
  │   ├── Section: Refurbished
  │   │   └── Offer cards
  │   └── Section: Second-Hand
  │       └── Offer cards
  │
  └── Tab: MacBook Pro
      ├── Section: New
      ├── Section: Refurbished
      └── Section: Second-Hand
```

### 8.2 Offer Card Component
Each card shows:
- Title (model + specs)
- Price in EUR (large, bold)
- Condition badge (green=new, yellow=refurb, orange=second-hand)
- Chip badge (M3, M4 highlighted differently)
- Source + country flag
- "View Deal" button → opens source_url in new tab
- Time since scraped

### 8.3 Filters (simple)
- Chip filter: All / M1 / M2 / M3 / M4 / M5
- Max price slider
- Country filter
- In-stock only toggle

### 8.4 Styling
- Tailwind CSS (already installed)
- Dark mode default (MacBook tracker should look dark and clean)
- Mobile-responsive (you'll check on phone after SMS notification)

### 8.5 Sample Component Structure
```
src/
  app/
    page.tsx              ← main page, server component, fetches data
    layout.tsx
  components/
    OfferCard.tsx
    ModelTabs.tsx
    ConditionSection.tsx
    FilterBar.tsx
    StatsBar.tsx
  lib/
    supabase.ts
    notifications.ts
    email.ts
    sms.ts
  scrapers/
    types.ts
    apple-refurbished.ts
    back-market.ts
    emag-bg.ts
    pazaruvaj.ts
    idealo.ts
    ebay.ts
    cex.ts
    olx-bg.ts
    pepper-rss.ts
    index.ts              ← runs all scrapers, exports runAllScrapers()
  utils/
    currency.ts
    classify.ts
    deduplicate.ts
  config/
    thresholds.ts
  app/
    api/
      scrape/route.ts
      offers/route.ts
```

---

## Phase 9 — Deployment

### 9.1 Supabase Setup
1. Create project at supabase.com (free tier is fine)
2. Run SQL from Phase 2 in SQL editor
3. Copy URL + anon key + service role key

### 9.2 Vercel Deployment
1. Push code to GitHub repo
2. Connect repo to Vercel
3. Add all env vars in Vercel dashboard
4. Deploy → get your personal URL
5. Verify cron job appears in Vercel dashboard

### 9.3 ntfy.sh Setup (FREE push notifications to phone)
1. Install the **ntfy** app on your phone — search "ntfy" on Google Play or App Store
2. Open app → tap "+" → subscribe to topic: `macbook-deals-YOUR-RANDOM-STRING`
   - Make the topic name hard to guess (e.g. `macbook-simeon-x7k2p9`) — it's your "password"
3. Add the topic to `.env.local`: `NTFY_TOPIC=macbook-simeon-x7k2p9`
4. Done — no account, no signup, completely free

### 9.4 Resend Setup
1. Sign up at resend.com (free: 100 emails/day)
2. Verify your sending domain or use their sandbox
3. Copy API key to env vars

---

## Phase 10 — Build Order (Fastest Path to Working App)

Follow this exact order to get something useful as fast as possible:

```
Week 1 — Core Pipeline
  [ ] Phase 1: Project setup + dependencies
  [ ] Phase 2: Supabase tables
  [ ] Phase 3: Build 3 scrapers (Apple Refurb + eMag BG + CeX)
  [ ] Phase 4: Normalisation + storage
  [ ] Phase 5: ntfy.sh push notification (free)
  [ ] Test manually: run scrape, get push on phone

Week 1 cont — Frontend + Email
  [ ] Phase 7: GitHub Actions cron (.github/workflows/scrape.yml)
  [ ] Phase 6: /api/scrape route
  [ ] Phase 8: Basic frontend (just a list, no styling yet)
  [ ] Phase 5: Add Resend email
  [ ] Deploy to Vercel — working end-to-end

Week 2 — More Scrapers + Polish
  [ ] Add Tier 1 scrapers: Back Market, Idealo, eBay, Pazaruvaj, Pepper RSS
  [ ] Improve frontend: tabs, cards, filters
  [ ] Add price history + % below average logic
  [ ] Add remaining Tier 2 scrapers
```

---

## Cost Estimate (Monthly) — ALL FREE

| Service | Plan | Cost |
|---|---|---|
| Vercel | Free tier | $0 |
| Supabase | Free tier (500MB, plenty) | $0 |
| GitHub Actions | Free (2000 min/mo, using ~240) | $0 |
| ntfy.sh | Free forever | $0 |
| Resend | Free (100 emails/day) | $0 |
| Keepa API | Skip — optional only | $0 |
| **TOTAL** | | **$0/mo** |

---

## Week 1 Goal: Get First Notification

If you build only these pieces you'll have a working system:
1. Supabase table (Phase 2)
2. 2 scrapers: Apple Refurb + eMag BG (Phase 3)
3. ntfy push + Resend email (Phase 5)
4. `/api/scrape` route (Phase 6)
5. GitHub Actions cron (Phase 7)
6. Deploy to Vercel (Phase 9)

**That's a working notification system in ~1-2 days of agentic coding.**
Add the frontend and more scrapers after.

---

## Quick Reference: Agentic Development Tips

When building this with Claude Code / Cursor / other AI IDEs:

1. **Build scrapers one at a time** — ask the AI to write one scraper, test it, then move to next
2. **Use `console.log` dumps** to inspect raw HTML before writing parsers
3. **Test scrapers locally** with `tsx src/scrapers/apple-refurbished.ts`
4. **Keep scraper files small** — one file per source, ~100 lines max
5. **Ask AI to classify titles** — feed it 20 raw titles, ask it to improve the regex classifier
6. **Playwright scrapers** — run locally first, then check if they work in Vercel's serverless environment (use `@sparticuz/chromium` for Vercel)

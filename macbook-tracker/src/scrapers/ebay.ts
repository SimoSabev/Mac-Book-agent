import { Offer } from './types'
import { classifyOffer } from '@/utils/classify'

// eBay Browse API — register free at developer.ebay.com
// Uses OAuth client credentials flow

const EBAY_SITES = [
  { siteId: 'EBAY_DE', country: 'DE', currency: 'EUR', marketplaceId: 'EBAY_DE' },
  { siteId: 'EBAY_GB', country: 'GB', currency: 'GBP', marketplaceId: 'EBAY_GB' },
  { siteId: 'EBAY_FR', country: 'FR', currency: 'EUR', marketplaceId: 'EBAY_FR' },
  { siteId: 'EBAY_IT', country: 'IT', currency: 'EUR', marketplaceId: 'EBAY_IT' },
  { siteId: 'EBAY_ES', country: 'ES', currency: 'EUR', marketplaceId: 'EBAY_ES' },
]

let cachedToken: { token: string; expires: number } | null = null

async function getEbayToken(): Promise<string | null> {
  if (cachedToken && cachedToken.expires > Date.now()) return cachedToken.token

  const appId = process.env.EBAY_APP_ID
  const secret = process.env.EBAY_CLIENT_SECRET
  if (!appId || !secret) return null

  try {
    const credentials = Buffer.from(`${appId}:${secret}`).toString('base64')
    const res = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
    })
    if (!res.ok) return null
    const data = await res.json()
    cachedToken = {
      token: data.access_token,
      expires: Date.now() + (data.expires_in - 60) * 1000,
    }
    return cachedToken.token
  } catch (e) {
    console.error('[ebay] token error:', e)
    return null
  }
}

async function scrapeMarketplace(site: typeof EBAY_SITES[0], token: string): Promise<Offer[]> {
  const offers: Offer[] = []

  try {
    const queries = ['macbook pro m3', 'macbook pro m4', 'macbook air m2', 'macbook air m3']
    for (const q of queries) {
      const params = new URLSearchParams({
        q,
        limit: '50',
        filter: 'itemLocationCountry:' + site.country,
        sort: 'price',
      })
      const res = await fetch(`https://api.ebay.com/buy/browse/v1/item_summary/search?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'X-EBAY-C-MARKETPLACE-ID': site.marketplaceId,
          'Content-Type': 'application/json',
        },
      })
      if (!res.ok) continue
      const data = await res.json()
      const items = data.itemSummaries ?? []

      for (const item of items) {
        const title: string = item.title ?? ''
        const price = parseFloat(item.price?.value ?? 0)
        const currency: string = item.price?.currency ?? site.currency
        if (!price || !title.toLowerCase().includes('macbook')) continue

        const condition: string = (item.condition ?? '').toLowerCase()
        let offerCondition: Offer['condition'] = 'second-hand'
        if (condition.includes('new')) offerCondition = 'new'
        else if (condition.includes('refurb') || condition.includes('seller refurb')) offerCondition = 'refurbished'

        const classified = classifyOffer(title)
        offers.push({
          title,
          model: classified.model,
          chip: classified.chip,
          condition: offerCondition,
          price_eur: currency === 'EUR' ? price : price, // currency.ts normalises
          price_original: price,
          currency,
          source: `eBay ${site.country}`,
          source_url: item.itemWebUrl ?? `https://www.ebay.${site.country.toLowerCase()}/itm/${item.itemId}`,
          country: site.country,
          ram_gb: classified.ram_gb,
          storage_gb: classified.storage_gb,
          in_stock: item.buyingOptions?.includes('FIXED_PRICE') ?? true,
          image_url: item.image?.imageUrl ?? undefined,
        })
      }
    }
  } catch (e) {
    console.error(`[ebay] error for ${site.country}:`, e)
  }

  return offers
}

export async function scrapeEbay(): Promise<Offer[]> {
  const token = await getEbayToken()
  if (!token) {
    console.warn('[ebay] no token — skip. Set EBAY_APP_ID and EBAY_CLIENT_SECRET in env.')
    return []
  }

  const results = await Promise.allSettled(EBAY_SITES.map(s => scrapeMarketplace(s, token)))
  return results.flatMap(r => r.status === 'fulfilled' ? r.value : [])
}

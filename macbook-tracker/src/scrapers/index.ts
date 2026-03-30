import { Offer } from './types'
import { scrapeAppleRefurbished } from './apple-refurbished'
import { scrapeBackMarket } from './back-market'
import { scrapeEmagBg } from './emag-bg'
import { scrapePazaruvaj } from './pazaruvaj'
import { scrapeIdealo } from './idealo'
import { scrapeEbay } from './ebay'
import { scrapeCex } from './cex'
import { scrapeOlxBg } from './olx-bg'
import { scrapePepperRss } from './pepper-rss'
import { toEur } from '@/utils/currency'

export interface ScraperResult {
  name: string
  count: number
  error?: string
}

async function normaliseOffer(offer: Offer): Promise<Offer> {
  const priceEur = await toEur(offer.price_original ?? offer.price_eur, offer.currency)
  return { ...offer, price_eur: priceEur }
}

export async function runAllScrapers(): Promise<{ offers: Offer[]; results: ScraperResult[] }> {
  const scrapers = [
    { name: 'Apple Refurbished', fn: scrapeAppleRefurbished },
    { name: 'Back Market', fn: scrapeBackMarket },
    { name: 'eMag Bulgaria', fn: scrapeEmagBg },
    { name: 'Pazaruvaj', fn: scrapePazaruvaj },
    { name: 'Idealo', fn: scrapeIdealo },
    { name: 'eBay', fn: scrapeEbay },
    { name: 'CeX', fn: scrapeCex },
    { name: 'OLX Bulgaria', fn: scrapeOlxBg },
    { name: 'Pepper RSS', fn: scrapePepperRss },
  ]

  const settled = await Promise.allSettled(scrapers.map(s => s.fn()))

  const results: ScraperResult[] = []
  const rawOffers: Offer[] = []

  settled.forEach((result, i) => {
    if (result.status === 'fulfilled') {
      results.push({ name: scrapers[i].name, count: result.value.length })
      rawOffers.push(...result.value)
    } else {
      results.push({ name: scrapers[i].name, count: 0, error: String(result.reason) })
    }
  })

  // Normalise all prices to EUR
  const normalised = await Promise.all(rawOffers.map(normaliseOffer))

  // Filter out obviously wrong prices
  const valid = normalised.filter(o => o.price_eur > 100 && o.price_eur < 20000)

  return { offers: valid, results }
}

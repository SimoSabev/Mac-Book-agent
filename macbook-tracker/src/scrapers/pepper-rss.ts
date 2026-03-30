import { Offer } from './types'
import { classifyOffer } from '@/utils/classify'

interface RssItem {
  title: string
  link: string
  description: string
  pubDate: string
}

async function fetchRss(url: string): Promise<RssItem[]> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MacBookTracker/1.0)' },
    next: { revalidate: 0 },
  })
  if (!res.ok) return []
  const xml = await res.text()

  const items: RssItem[] = []
  const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/g)
  for (const match of itemMatches) {
    const block = match[1]
    const title = (block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) ?? block.match(/<title>(.*?)<\/title>/))?.[1] ?? ''
    const link = (block.match(/<link>(.*?)<\/link>/) ?? block.match(/<guid>(.*?)<\/guid>/))?.[1] ?? ''
    const description = (block.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/) ?? block.match(/<description>(.*?)<\/description>/))?.[1] ?? ''
    const pubDate = block.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] ?? ''
    if (title && link) items.push({ title, link, description, pubDate })
  }
  return items
}

function extractPrice(text: string): number | null {
  const match = text.match(/[€£]\s?(\d[\d.,]+)/) ?? text.match(/(\d[\d.,]+)\s?[€£]/)
  if (!match) return null
  return parseFloat(match[1].replace(',', '.').replace(/\./g, (_m, offset, str) =>
    str.lastIndexOf('.') === offset ? '.' : ''))
}

const RSS_FEEDS = [
  { url: 'https://www.mydealz.de/rss/search/macbook', country: 'DE', currency: 'EUR' },
  { url: 'https://www.hotukdeals.com/rss/search/macbook', country: 'GB', currency: 'GBP' },
  { url: 'https://www.dealabs.com/rss/search/macbook', country: 'FR', currency: 'EUR' },
  { url: 'https://www.pepper.pl/rss/search/macbook', country: 'PL', currency: 'PLN' },
]

export async function scrapePepperRss(): Promise<Offer[]> {
  const offers: Offer[] = []

  for (const feed of RSS_FEEDS) {
    try {
      const items = await fetchRss(feed.url)
      for (const item of items) {
        if (!item.title.toLowerCase().includes('macbook')) continue

        const price = extractPrice(item.description) ?? extractPrice(item.title)
        if (!price) continue

        const classified = classifyOffer(item.title)
        offers.push({
          title: item.title.replace(/<[^>]*>/g, '').trim(),
          model: classified.model,
          chip: classified.chip,
          condition: 'new', // deals community usually posts new deals
          price_eur: feed.currency === 'EUR' ? price : price * 1.15, // rough, currency.ts corrects
          price_original: price,
          currency: feed.currency,
          source: `Pepper/${feed.country}`,
          source_url: item.link,
          country: feed.country,
          ram_gb: classified.ram_gb,
          storage_gb: classified.storage_gb,
          in_stock: true,
        })
      }
    } catch (e) {
      console.error(`[pepper-rss] error for ${feed.country}:`, e)
    }
  }

  return offers
}

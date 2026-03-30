import * as cheerio from 'cheerio'
import { Offer } from './types'
import { classifyOffer } from '@/utils/classify'

// Idealo covers DE, UK, FR, IT, ES, AT, PL markets
const TARGETS = [
  { url: 'https://www.idealo.de/preisvergleich/Computer/Apple-MacBook.html?q=macbook', country: 'DE', currency: 'EUR' },
  { url: 'https://www.idealo.co.uk/preisvergleich/Computer/Apple-MacBook.html?q=macbook', country: 'GB', currency: 'GBP' },
  { url: 'https://www.idealo.fr/preisvergleich/Computer/Apple-MacBook.html?q=macbook', country: 'FR', currency: 'EUR' },
  { url: 'https://www.idealo.it/prezzi/Computer/Apple-MacBook.html?q=macbook', country: 'IT', currency: 'EUR' },
  { url: 'https://www.idealo.es/precios/Computer/Apple-MacBook.html?q=macbook', country: 'ES', currency: 'EUR' },
]

async function scrapeTarget(target: typeof TARGETS[0]): Promise<Offer[]> {
  const offers: Offer[] = []

  try {
    const res = await fetch(target.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      next: { revalidate: 0 },
    })
    if (!res.ok) return []
    const html = await res.text()
    const $ = cheerio.load(html)

    // Try JSON-LD structured data first
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const json = JSON.parse($(el).html() ?? '{}')
        const items = Array.isArray(json) ? json : [json]
        for (const item of items) {
          if (item['@type'] !== 'Product' && item['@type'] !== 'ItemList') continue
          const listItems = item.itemListElement ?? [item]
          for (const li of listItems) {
            const product = li.item ?? li
            const title: string = product.name ?? ''
            if (!title.toLowerCase().includes('macbook')) continue
            const price = parseFloat(product.offers?.lowPrice ?? product.offers?.price ?? 0)
            if (!price) continue
            const classified = classifyOffer(title)
            offers.push({
              title,
              model: classified.model,
              chip: classified.chip,
              condition: 'new',
              price_eur: target.currency === 'EUR' ? price : price,
              price_original: price,
              currency: target.currency,
              source: `Idealo ${target.country}`,
              source_url: product.url ?? product.offers?.url ?? target.url,
              country: target.country,
              ram_gb: classified.ram_gb,
              storage_gb: classified.storage_gb,
              in_stock: true,
            })
          }
        }
      } catch (_) { /* skip bad JSON */ }
    })

    if (offers.length > 0) return offers

    // HTML fallback
    $('[class*="productCard"], [class*="ProductCard"], .sr-resultList__item').each((_, el) => {
      const title = $(el).find('[class*="productCard__description"], [class*="productName"], h2, h3').first().text().trim()
      if (!title.toLowerCase().includes('macbook')) return
      const priceText = $(el).find('[class*="price__primary"], .sr-resultList__price').first().text().trim()
      const price = parseFloat(priceText.replace(/[^0-9.,]/g, '').replace(',', '.'))
      if (!price) return
      const href = $(el).find('a').first().attr('href') ?? ''
      const classified = classifyOffer(title)
      offers.push({
        title,
        model: classified.model,
        chip: classified.chip,
        condition: 'new',
        price_eur: price,
        price_original: price,
        currency: target.currency,
        source: `Idealo ${target.country}`,
        source_url: href.startsWith('http') ? href : `https://www.idealo.de${href}`,
        country: target.country,
        ram_gb: classified.ram_gb,
        storage_gb: classified.storage_gb,
        in_stock: true,
      })
    })
  } catch (e) {
    console.error(`[idealo] error for ${target.country}:`, e)
  }

  return offers
}

export async function scrapeIdealo(): Promise<Offer[]> {
  const results = await Promise.allSettled(TARGETS.map(scrapeTarget))
  return results.flatMap(r => r.status === 'fulfilled' ? r.value : [])
}

import * as cheerio from 'cheerio'
import { Offer } from './types'
import { classifyOffer } from '@/utils/classify'

// Apple stores to scrape — each has a refurbished section
const STORES = [
  { country: 'BG', currency: 'BGN', url: 'https://www.apple.com/bg/shop/refurbished/mac/macbook' },
  { country: 'DE', currency: 'EUR', url: 'https://www.apple.com/de/shop/refurbished/mac/macbook' },
  { country: 'GB', currency: 'GBP', url: 'https://www.apple.com/uk/shop/refurbished/mac/macbook' },
  { country: 'FR', currency: 'EUR', url: 'https://www.apple.com/fr/shop/refurbished/mac/macbook' },
  { country: 'IT', currency: 'EUR', url: 'https://www.apple.com/it/shop/refurbished/mac/macbook' },
  { country: 'ES', currency: 'EUR', url: 'https://www.apple.com/es/shop/refurbished/mac/macbook' },
  { country: 'NL', currency: 'EUR', url: 'https://www.apple.com/nl/shop/refurbished/mac/macbook' },
  { country: 'SE', currency: 'SEK', url: 'https://www.apple.com/se/shop/refurbished/mac/macbook' },
  { country: 'PL', currency: 'PLN', url: 'https://www.apple.com/pl/shop/refurbished/mac/macbook' },
  { country: 'AT', currency: 'EUR', url: 'https://www.apple.com/at/shop/refurbished/mac/macbook' },
]

async function scrapeStore(store: typeof STORES[0]): Promise<Offer[]> {
  const offers: Offer[] = []
  try {
    const res = await fetch(store.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      next: { revalidate: 0 },
    })
    if (!res.ok) return []
    const html = await res.text()

    // Apple embeds product data as JSON in a script tag
    const jsonMatch = html.match(/window\.APPLESHOPPINGPAGE_REDUX_STATE\s*=\s*({[\s\S]*?});\s*<\/script>/)
      ?? html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)

    if (jsonMatch) {
      try {
        const data = JSON.parse(jsonMatch[1])
        const products = data?.products ?? data?.page?.sections?.flatMap((s: any) => s.items ?? []) ?? []
        for (const p of products) {
          const title: string = p.name ?? p.title ?? ''
          const priceStr: string = p.priceCurrent?.raw ?? p.price?.raw ?? String(p.price ?? '')
          const price = parseFloat(priceStr.replace(/[^0-9.]/g, ''))
          if (!price || !title.toLowerCase().includes('macbook')) continue

          const classified = classifyOffer(title)
          offers.push({
            title,
            model: classified.model,
            chip: classified.chip,
            condition: 'refurbished',
            price_eur: store.currency === 'EUR' ? price : price, // currency.ts normalises later
            price_original: price,
            currency: store.currency,
            source: 'Apple Refurbished',
            source_url: p.url ? `https://www.apple.com${p.url}` : store.url,
            country: store.country,
            grade: 'Apple Certified',
            ram_gb: classified.ram_gb,
            storage_gb: classified.storage_gb,
            in_stock: p.inStock ?? true,
            image_url: p.imageUrl ?? undefined,
          })
        }
        return offers
      } catch (_) {
        // fall through to HTML parsing
      }
    }

    // Fallback: parse HTML directly
    const $ = cheerio.load(html)
    $('.refurbished-category-grid-no-js .refurbished-product, .as-producttile').each((_, el) => {
      const title = $(el).find('.rf-refurbished-category-grid-no-js-name, h3, .as-producttile-title').text().trim()
      if (!title.toLowerCase().includes('macbook')) return
      const priceText = $(el).find('.rf-refurbished-category-grid-no-js-price, .as-pricepoint-fullprice').text().trim()
      const price = parseFloat(priceText.replace(/[^0-9.,]/g, '').replace(',', '.'))
      if (!price) return

      const href = $(el).find('a').first().attr('href') ?? ''
      const classified = classifyOffer(title)
      offers.push({
        title,
        model: classified.model,
        chip: classified.chip,
        condition: 'refurbished',
        price_eur: price,
        price_original: price,
        currency: store.currency,
        source: 'Apple Refurbished',
        source_url: href.startsWith('http') ? href : `https://www.apple.com${href}`,
        country: store.country,
        grade: 'Apple Certified',
        ram_gb: classified.ram_gb,
        storage_gb: classified.storage_gb,
        in_stock: true,
      })
    })
  } catch (e) {
    console.error(`[apple-refurbished] error for ${store.country}:`, e)
  }
  return offers
}

export async function scrapeAppleRefurbished(): Promise<Offer[]> {
  const results = await Promise.allSettled(STORES.map(scrapeStore))
  return results.flatMap(r => r.status === 'fulfilled' ? r.value : [])
}

import * as cheerio from 'cheerio'
import { Offer } from './types'
import { classifyOffer } from '@/utils/classify'

// Back Market locales to scrape
const LOCALES = [
  { locale: 'fr-fr', country: 'FR', currency: 'EUR' },
  { locale: 'de-de', country: 'DE', currency: 'EUR' },
  { locale: 'en-gb', country: 'GB', currency: 'GBP' },
  { locale: 'es-es', country: 'ES', currency: 'EUR' },
  { locale: 'it-it', country: 'IT', currency: 'EUR' },
  { locale: 'nl-nl', country: 'NL', currency: 'EUR' },
  { locale: 'en-be', country: 'BE', currency: 'EUR' },
]

async function scrapeLocale(loc: typeof LOCALES[0]): Promise<Offer[]> {
  const offers: Offer[] = []
  const url = `https://www.backmarket.com/${loc.locale}/search?q=macbook`

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      next: { revalidate: 0 },
    })
    if (!res.ok) return []
    const html = await res.text()

    // Back Market is Next.js — try __NEXT_DATA__ first
    const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)
    if (nextDataMatch) {
      try {
        const nextData = JSON.parse(nextDataMatch[1])
        // Navigate the Next.js state to find product listings
        const pageProps = nextData?.props?.pageProps
        const products =
          pageProps?.products ??
          pageProps?.searchResults?.hits ??
          pageProps?.initialData?.hits ??
          []

        for (const p of products) {
          const title: string = p.title ?? p.name ?? ''
          if (!title.toLowerCase().includes('macbook')) continue

          const price = parseFloat(p.price?.amount ?? p.price ?? p.priceNew ?? 0)
          if (!price) continue

          const classified = classifyOffer(title)
          offers.push({
            title,
            model: classified.model,
            chip: classified.chip,
            condition: 'refurbished',
            price_eur: loc.currency === 'EUR' ? price : price,
            price_original: price,
            currency: loc.currency,
            source: `Back Market ${loc.country}`,
            source_url: p.url ? `https://www.backmarket.com${p.url}` : url,
            country: loc.country,
            grade: p.grade ?? p.condition ?? undefined,
            ram_gb: classified.ram_gb,
            storage_gb: classified.storage_gb,
            in_stock: true,
            image_url: p.image?.src ?? p.imageUrl ?? undefined,
          })
        }
        if (offers.length > 0) return offers
      } catch (_) {
        // fall through to HTML parse
      }
    }

    // Fallback: HTML cheerio parsing
    const $ = cheerio.load(html)
    $('[data-qa="productCard"], .product-card, article').each((_, el) => {
      const title = $(el).find('[data-qa="productTitle"], h2, h3').first().text().trim()
      if (!title.toLowerCase().includes('macbook')) return

      const priceText = $(el).find('[data-qa="productPrice"], .price').first().text().trim()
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
        currency: loc.currency,
        source: `Back Market ${loc.country}`,
        source_url: href.startsWith('http') ? href : `https://www.backmarket.com${href}`,
        country: loc.country,
        ram_gb: classified.ram_gb,
        storage_gb: classified.storage_gb,
        in_stock: true,
      })
    })
  } catch (e) {
    console.error(`[back-market] error for ${loc.country}:`, e)
  }

  return offers
}

export async function scrapeBackMarket(): Promise<Offer[]> {
  const results = await Promise.allSettled(LOCALES.map(scrapeLocale))
  return results.flatMap(r => r.status === 'fulfilled' ? r.value : [])
}

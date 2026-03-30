import * as cheerio from 'cheerio'
import { Offer } from './types'
import { classifyOffer } from '@/utils/classify'

export async function scrapeOlxBg(): Promise<Offer[]> {
  const offers: Offer[] = []

  try {
    const url = 'https://www.olx.bg/ads/q-macbook/'
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'bg-BG,bg;q=0.9',
      },
      next: { revalidate: 0 },
    })
    if (!res.ok) return []

    const html = await res.text()
    const $ = cheerio.load(html)

    $('[data-cy="l-card"]').each((_, el) => {
      const titleEl = $(el).find('h6, [data-testid="ad-title"]')
      const title = titleEl.text().trim()
      if (!title.toLowerCase().includes('macbook')) return

      const priceText = $(el).find('[data-testid="ad-price"]').text().trim()
      const priceMatch = priceText.match(/[\d\s]+/)
      const price = priceMatch ? parseFloat(priceMatch[0].replace(/\s/g, '')) : null
      if (!price) return

      const href = $(el).find('a').first().attr('href')
      const sourceUrl = href?.startsWith('http') ? href : `https://www.olx.bg${href ?? ''}`

      const imageUrl = $(el).find('img').first().attr('src') ?? undefined

      const isBGN = priceText.includes('лв') || priceText.includes('BGN')
      const priceEur = isBGN ? Math.round(price / 1.9558) : price

      const classified = classifyOffer(title)
      offers.push({
        title,
        model: classified.model,
        chip: classified.chip,
        condition: 'second-hand',
        price_eur: priceEur,
        price_original: price,
        currency: isBGN ? 'BGN' : 'EUR',
        source: 'OLX Bulgaria',
        source_url: sourceUrl,
        country: 'BG',
        ram_gb: classified.ram_gb,
        storage_gb: classified.storage_gb,
        in_stock: true,
        image_url: imageUrl,
      })
    })
  } catch (e) {
    console.error('[olx-bg] scrape error:', e)
  }

  return offers
}

import * as cheerio from 'cheerio'
import { Offer } from './types'
import { classifyOffer } from '@/utils/classify'

const PAGES = 3 // scrape first 3 pages

async function scrapePage(page: number): Promise<Offer[]> {
  const offers: Offer[] = []
  const url = `https://www.emag.bg/search/macbook/p${page}/c`

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
        'Accept-Language': 'bg-BG,bg;q=0.9,en;q=0.8',
      },
      next: { revalidate: 0 },
    })
    if (!res.ok) return []
    const html = await res.text()
    const $ = cheerio.load(html)

    $('.card-item, [data-id]').each((_, el) => {
      const title = $(el).find('.card-v2-title, .product-title, h2, h3').first().text().trim()
      if (!title.toLowerCase().includes('macbook')) return

      const priceText = $(el).find('.product-new-price, .price-over, [data-price]').first().text().trim()
      const priceMatch = priceText.match(/[\d\s.,]+/)
      if (!priceMatch) return
      const price = parseFloat(priceMatch[0].replace(/\s/g, '').replace(',', '.'))
      if (!price || isNaN(price)) return

      const href = $(el).find('a').first().attr('href') ?? ''
      const sourceUrl = href.startsWith('http') ? href : `https://www.emag.bg${href}`
      const imageUrl = $(el).find('img').first().attr('src') ?? undefined

      // Check if it's a marketplace seller or eMag direct (affects condition)
      const isRefurb = title.toLowerCase().includes('refurb')
        || title.toLowerCase().includes('употребяван')
        || $(el).find('.marketplace').length > 0

      const isBGN = priceText.includes('лв') || !priceText.includes('€')
      const priceEur = isBGN ? Math.round((price / 1.9558) * 100) / 100 : price

      const classified = classifyOffer(title)
      offers.push({
        title,
        model: classified.model,
        chip: classified.chip,
        condition: isRefurb ? 'refurbished' : 'new',
        price_eur: priceEur,
        price_original: price,
        currency: isBGN ? 'BGN' : 'EUR',
        source: 'eMag Bulgaria',
        source_url: sourceUrl,
        country: 'BG',
        ram_gb: classified.ram_gb,
        storage_gb: classified.storage_gb,
        in_stock: true,
        image_url: imageUrl,
      })
    })
  } catch (e) {
    console.error(`[emag-bg] page ${page} error:`, e)
  }

  return offers
}

export async function scrapeEmagBg(): Promise<Offer[]> {
  const pages = await Promise.allSettled(
    Array.from({ length: PAGES }, (_, i) => scrapePage(i + 1))
  )
  return pages.flatMap(r => r.status === 'fulfilled' ? r.value : [])
}

import * as cheerio from 'cheerio'
import { Offer } from './types'
import { classifyOffer } from '@/utils/classify'

export async function scrapePazaruvaj(): Promise<Offer[]> {
  const offers: Offer[] = []

  try {
    const url = 'https://pazaruvaj.com/search/?q=macbook&sort=price_asc'
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
        'Accept-Language': 'bg-BG,bg;q=0.9',
      },
      next: { revalidate: 0 },
    })
    if (!res.ok) return []

    const html = await res.text()
    const $ = cheerio.load(html)

    // pazaruvaj.com product cards
    $('.product-card, .prod, [class*="product"]').each((_, el) => {
      const title = $(el).find('a[title], .product-name, h2, h3').first().text().trim()
        || $(el).find('a').first().attr('title') || ''
      if (!title.toLowerCase().includes('macbook')) return

      const priceText = $(el).find('.price, [class*="price"]').first().text().trim()
      const priceMatch = priceText.match(/[\d\s,\.]+/)
      if (!priceMatch) return
      const price = parseFloat(priceMatch[0].replace(/\s/g, '').replace(',', '.'))
      if (!price || isNaN(price)) return

      const href = $(el).find('a').first().attr('href') ?? ''
      const sourceUrl = href.startsWith('http') ? href : `https://pazaruvaj.com${href}`
      const imageUrl = $(el).find('img').first().attr('src') ?? undefined

      const isBGN = priceText.includes('лв') || priceText.includes('BGN') || !priceText.includes('€')
      const priceEur = isBGN ? Math.round((price / 1.9558) * 100) / 100 : price

      const classified = classifyOffer(title)
      offers.push({
        title,
        model: classified.model,
        chip: classified.chip,
        condition: 'new',
        price_eur: priceEur,
        price_original: price,
        currency: isBGN ? 'BGN' : 'EUR',
        source: 'Pazaruvaj',
        source_url: sourceUrl,
        country: 'BG',
        ram_gb: classified.ram_gb,
        storage_gb: classified.storage_gb,
        in_stock: true,
        image_url: imageUrl,
      })
    })
  } catch (e) {
    console.error('[pazaruvaj] scrape error:', e)
  }

  return offers
}

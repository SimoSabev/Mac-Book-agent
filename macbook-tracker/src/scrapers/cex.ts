import { Offer } from './types'
import { classifyOffer } from '@/utils/classify'

// CeX has a public JSON API — easiest scraper
export async function scrapeCex(): Promise<Offer[]> {
  const offers: Offer[] = []

  try {
    const url = 'https://wss2.cex.uk.webuy.io/v3/boxes?q=macbook&categoryIds=747&inStockOnline=1&inStock=1'
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MacBookTracker/1.0)' },
      next: { revalidate: 0 },
    })

    if (!res.ok) return []

    const data = await res.json()
    const boxes = data?.response?.data?.boxes ?? []

    for (const box of boxes) {
      const title: string = box.boxName ?? ''
      const price: number = parseFloat(box.ecommercePrice ?? box.sellPrice ?? 0)
      if (!price || price <= 0) continue
      if (!title.toLowerCase().includes('macbook')) continue

      const classified = classifyOffer(title)
      offers.push({
        title,
        model: classified.model,
        chip: classified.chip,
        condition: 'second-hand',
        price_eur: Math.round(price * 1.15), // GBP → EUR approx, currency.ts will correct at runtime
        price_original: price,
        currency: 'GBP',
        source: 'CeX',
        source_url: `https://uk.webuy.com/product-detail?id=${box.boxId}`,
        country: 'GB',
        grade: box.gradingText ?? undefined,
        ram_gb: classified.ram_gb,
        storage_gb: classified.storage_gb,
        in_stock: true,
        image_url: box.imageUrls?.large ?? undefined,
      })
    }
  } catch (e) {
    console.error('[cex] scrape error:', e)
  }

  return offers
}

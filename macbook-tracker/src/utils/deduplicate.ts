import { Offer } from '@/scrapers/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseClient = any

function makeKey(offer: Offer): string {
  // Unique key: source URL + rounded price (to avoid tiny float differences)
  return `${offer.source_url}::${Math.round(offer.price_eur)}`
}

export async function deduplicateOffers(
  offers: Offer[],
  supabase: SupabaseClient
): Promise<Offer[]> {
  if (offers.length === 0) return []

  // Get all source_urls scraped in the last 12 hours
  const urls = [...new Set(offers.map(o => o.source_url))]
  const { data: existing } = await supabase
    .from('offers')
    .select('source_url, price_eur')
    .in('source_url', urls)
    .gte('scraped_at', new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString())

  const existingKeys = new Set<string>(
    (existing ?? []).map((r: { source_url: string; price_eur: number }) =>
      `${r.source_url}::${Math.round(r.price_eur)}`)
  )

  return offers.filter(o => !existingKeys.has(makeKey(o)))
}

export async function markOutOfStock(
  activeUrls: string[],
  source: string,
  supabase: SupabaseClient
): Promise<void> {
  if (activeUrls.length === 0) return
  // Mark previously seen listings from this source as out of stock if not in current batch
  await supabase
    .from('offers')
    .update({ in_stock: false })
    .eq('source', source)
    .not('source_url', 'in', `(${activeUrls.map(u => `"${u}"`).join(',')})`)
    .eq('in_stock', true)
}

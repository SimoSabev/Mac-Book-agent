import { Offer } from '@/scrapers/types'
import { THRESHOLDS } from '@/config/thresholds'
import { createServiceClient } from './supabase'
import { sendPushNotification } from './push'
import { sendEmail } from './email'

async function get30DayAverage(sourceUrl: string): Promise<number | null> {
  const supabase = createServiceClient()
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

  const { data } = await supabase
    .from('price_history')
    .select('price_eur')
    .eq('source_url', sourceUrl)
    .gte('recorded_at', since)

  if (!data || data.length < 3) return null // need at least 3 data points
  const avg = data.reduce((sum: number, r: { price_eur: number }) => sum + r.price_eur, 0) / data.length
  return Math.round(avg * 100) / 100
}

async function wasRecentlyNotified(sourceUrl: string, priceEur: number): Promise<boolean> {
  const supabase = createServiceClient()
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const { data } = await supabase
    .from('notifications_sent')
    .select('id')
    .eq('offer_url', sourceUrl)
    .gte('sent_at', since)
    .gte('price_eur', priceEur * 0.97) // within 3% of same price
    .limit(1)

  return (data?.length ?? 0) > 0
}

export async function shouldNotify(offer: Offer): Promise<boolean> {
  const key = `${offer.model}-${offer.condition}`
  const absoluteLimit = THRESHOLDS.absolute[key] ?? THRESHOLDS.absolute[`unknown-${offer.condition}`] ?? 9999

  // Check 1: absolute price threshold
  if (offer.price_eur < absoluteLimit) return true

  // Check 2: % below 30-day rolling average
  const avg = await get30DayAverage(offer.source_url)
  if (avg && offer.price_eur < avg * (1 - THRESHOLDS.percentBelowAverage / 100)) return true

  return false
}

export async function processNotifications(offers: Offer[]): Promise<number> {
  const supabase = createServiceClient()
  let notified = 0

  for (const offer of offers) {
    try {
      const notify = await shouldNotify(offer)
      if (!notify) continue

      const alreadySent = await wasRecentlyNotified(offer.source_url, offer.price_eur)
      if (alreadySent) continue

      await Promise.allSettled([
        sendPushNotification(offer),
        sendEmail(offer),
      ])

      // Log the notification
      await supabase.from('notifications_sent').insert({
        offer_url: offer.source_url,
        price_eur: offer.price_eur,
      })

      notified++
    } catch (e) {
      console.error('[notifications] error for offer:', offer.source_url, e)
    }
  }

  return notified
}

export async function recordPriceHistory(offers: Offer[]): Promise<void> {
  if (offers.length === 0) return
  const supabase = createServiceClient()

  const rows = offers.map(o => ({
    source: o.source,
    source_url: o.source_url,
    price_eur: o.price_eur,
  }))

  await supabase.from('price_history').insert(rows)
}

import { NextRequest, NextResponse } from 'next/server'
import { runAllScrapers } from '@/scrapers/index'
import { deduplicateOffers } from '@/utils/deduplicate'
import { processNotifications, recordPriceHistory } from '@/lib/notifications'
import { createServiceClient } from '@/lib/supabase'

export const maxDuration = 300 // 5 minutes — Vercel max for hobby plan functions

export async function POST(req: NextRequest) {
  // Protect with CRON_SECRET
  const auth = req.headers.get('authorization')
  const secret = process.env.CRON_SECRET
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const startTime = Date.now()
  const supabase = createServiceClient()

  try {
    // 1. Run all scrapers
    console.log('[scrape] starting scrape run...')
    const { offers: allOffers, results } = await runAllScrapers()
    console.log(`[scrape] scraped ${allOffers.length} raw offers`)

    // 2. Deduplicate against recent DB entries
    const newOffers = await deduplicateOffers(allOffers, supabase)
    console.log(`[scrape] ${newOffers.length} new offers after dedup`)

    // 3. Store new offers in DB
    if (newOffers.length > 0) {
      const { error } = await supabase.from('offers').insert(
        newOffers.map(o => ({
          title: o.title,
          model: o.model,
          chip: o.chip,
          condition: o.condition,
          price_eur: o.price_eur,
          price_original: o.price_original,
          currency: o.currency,
          source: o.source,
          source_url: o.source_url,
          country: o.country,
          grade: o.grade,
          ram_gb: o.ram_gb,
          storage_gb: o.storage_gb,
          screen_inch: o.screen_inch,
          image_url: o.image_url,
          in_stock: o.in_stock,
        }))
      )
      if (error) console.error('[scrape] insert error:', error)
    }

    // 4. Record price history for all offers (for trend calculations)
    await recordPriceHistory(allOffers)

    // 5. Check thresholds and send notifications
    const notified = await processNotifications(newOffers)
    console.log(`[scrape] sent ${notified} notifications`)

    const duration = Math.round((Date.now() - startTime) / 1000)
    return NextResponse.json({
      success: true,
      totalScraped: allOffers.length,
      newOffers: newOffers.length,
      notified,
      duration: `${duration}s`,
      scrapers: results,
    })
  } catch (e) {
    console.error('[scrape] fatal error:', e)
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

// Allow GET for manual browser trigger during development
export async function GET(req: NextRequest) {
  return POST(req)
}

import { createPublicClient } from '@/lib/supabase'
import { StatsBar } from '@/components/StatsBar'
import { ModelTabs } from '@/components/ModelTabs'

export const revalidate = 1800 // revalidate page every 30 minutes

async function getOffers() {
  try {
    const supabase = createPublicClient()
    const since = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
    const { data, error } = await supabase
      .from('offers')
      .select('*')
      .gte('scraped_at', since)
      .eq('in_stock', true)
      .order('price_eur', { ascending: true })
      .limit(500)

    if (error) throw error
    return data ?? []
  } catch (e) {
    console.error('[page] fetch offers error:', e)
    return []
  }
}

export default async function Home() {
  const offers = await getOffers()
  const lastUpdated = offers.length > 0
    ? offers.reduce((latest, o) => o.scraped_at > latest ? o.scraped_at : latest, offers[0].scraped_at)
    : null

  return (
    <main className="max-w-screen-2xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">MacBook Deal Tracker 🇪🇺</h1>
          <p className="text-sm text-slate-400 mt-1">Searching across Europe — new, refurbished &amp; second-hand</p>
        </div>
        <a
          href="/api/scrape"
          className="text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 px-3 py-1.5 rounded-lg transition-colors"
        >
          Force refresh
        </a>
      </div>

      {/* Stats */}
      <StatsBar offers={offers} lastUpdated={lastUpdated} />

      {/* Offer grid with tabs */}
      {offers.length === 0 ? (
        <div className="text-center py-24">
          <p className="text-slate-500 text-lg mb-2">No offers yet.</p>
          <p className="text-slate-600 text-sm">
            Set up your environment variables and trigger a scrape run to populate data.
          </p>
          <a
            href="/api/scrape"
            className="inline-block mt-4 bg-sky-600 hover:bg-sky-500 text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Run first scrape →
          </a>
        </div>
      ) : (
        <ModelTabs offers={offers} />
      )}
    </main>
  )
}

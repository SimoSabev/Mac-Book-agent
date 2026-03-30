interface Offer {
  price_eur: number
  condition: string
  model: string
  chip: string | null
  scraped_at: string
}

interface StatsBarProps {
  offers: Offer[]
  lastUpdated: string | null
}

export function StatsBar({ offers, lastUpdated }: StatsBarProps) {
  const newOffers = offers.filter(o => o.condition === 'new')
  const refurbOffers = offers.filter(o => o.condition === 'refurbished')
  const usedOffers = offers.filter(o => o.condition === 'second-hand')

  const cheapestNew = newOffers.length > 0 ? Math.min(...newOffers.map(o => o.price_eur)) : null
  const cheapestRefurb = refurbOffers.length > 0 ? Math.min(...refurbOffers.map(o => o.price_eur)) : null
  const cheapestUsed = usedOffers.length > 0 ? Math.min(...usedOffers.map(o => o.price_eur)) : null
  const m3plus = offers.filter(o => o.chip && /m[345]/.test(o.chip)).length

  const stats = [
    { label: 'Total Offers', value: offers.length.toString(), color: 'text-sky-400' },
    { label: 'Cheapest New', value: cheapestNew ? `€${cheapestNew.toFixed(0)}` : '—', color: 'text-green-400' },
    { label: 'Cheapest Refurb', value: cheapestRefurb ? `€${cheapestRefurb.toFixed(0)}` : '—', color: 'text-yellow-400' },
    { label: 'Cheapest Used', value: cheapestUsed ? `€${cheapestUsed.toFixed(0)}` : '—', color: 'text-orange-400' },
    { label: 'M3/M4/M5 Offers', value: m3plus.toString(), color: 'text-violet-400' },
  ]

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 mb-6">
      <div className="flex flex-wrap gap-6 items-center justify-between">
        <div className="flex flex-wrap gap-6">
          {stats.map(s => (
            <div key={s.label} className="flex flex-col">
              <span className={`text-xl font-bold ${s.color}`}>{s.value}</span>
              <span className="text-xs text-slate-500">{s.label}</span>
            </div>
          ))}
        </div>
        {lastUpdated && (
          <div className="text-xs text-slate-500">
            Last updated: {new Date(lastUpdated).toLocaleString('en-GB')}
          </div>
        )}
      </div>
    </div>
  )
}

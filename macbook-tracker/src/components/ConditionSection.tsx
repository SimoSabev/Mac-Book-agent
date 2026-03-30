import { OfferCard } from './OfferCard'

interface Offer {
  id: string
  title: string
  model: string
  chip: string | null
  condition: string
  price_eur: number
  source: string
  source_url: string
  country: string
  grade?: string
  ram_gb?: number
  storage_gb?: number
  screen_inch?: number
  image_url?: string
  scraped_at: string
}

interface ConditionSectionProps {
  condition: 'new' | 'refurbished' | 'second-hand'
  offers: Offer[]
}

const CONDITION_META = {
  new: { label: 'New', color: 'text-green-400', dot: 'bg-green-400' },
  refurbished: { label: 'Refurbished', color: 'text-yellow-400', dot: 'bg-yellow-400' },
  'second-hand': { label: 'Second-hand', color: 'text-orange-400', dot: 'bg-orange-400' },
}

export function ConditionSection({ condition, offers }: ConditionSectionProps) {
  const meta = CONDITION_META[condition]
  const sorted = [...offers].sort((a, b) => a.price_eur - b.price_eur)

  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-4">
        <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
        <h3 className={`text-sm font-semibold uppercase tracking-wider ${meta.color}`}>
          {meta.label}
        </h3>
        <span className="text-xs text-slate-500 ml-1">({sorted.length})</span>
      </div>

      {sorted.length === 0 ? (
        <p className="text-slate-600 text-sm italic">No {meta.label.toLowerCase()} offers found yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {sorted.map(offer => (
            <OfferCard key={offer.id} offer={offer} />
          ))}
        </div>
      )}
    </div>
  )
}

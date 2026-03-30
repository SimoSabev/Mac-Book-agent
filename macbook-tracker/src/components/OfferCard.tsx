'use client'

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

const COUNTRY_FLAGS: Record<string, string> = {
  BG: '🇧🇬', DE: '🇩🇪', GB: '🇬🇧', FR: '🇫🇷', IT: '🇮🇹',
  ES: '🇪🇸', NL: '🇳🇱', BE: '🇧🇪', SE: '🇸🇪', PL: '🇵🇱',
  AT: '🇦🇹', CH: '🇨🇭', DK: '🇩🇰', FI: '🇫🇮', NO: '🇳🇴',
  PT: '🇵🇹', RO: '🇷🇴', CZ: '🇨🇿', HU: '🇭🇺',
}

const CONDITION_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  new: { bg: 'bg-green-500/20', text: 'text-green-400', label: 'New' },
  refurbished: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', label: 'Refurbished' },
  'second-hand': { bg: 'bg-orange-500/20', text: 'text-orange-400', label: 'Second-hand' },
}

function formatStorage(gb?: number): string | null {
  if (!gb) return null
  return gb >= 1024 ? `${gb / 1024}TB` : `${gb}GB`
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const h = Math.floor(diff / 3600000)
  if (h < 1) return 'just now'
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export function OfferCard({ offer }: { offer: Offer }) {
  const cond = CONDITION_STYLES[offer.condition] ?? CONDITION_STYLES['second-hand']
  const flag = COUNTRY_FLAGS[offer.country] ?? '🌍'

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex flex-col gap-3 hover:border-sky-500/50 transition-colors">
      {/* Price + condition */}
      <div className="flex items-start justify-between gap-2">
        <span className="text-2xl font-bold text-sky-400">€{offer.price_eur.toFixed(0)}</span>
        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${cond.bg} ${cond.text}`}>
          {cond.label}
        </span>
      </div>

      {/* Title */}
      <p className="text-sm text-slate-200 leading-snug line-clamp-2">{offer.title}</p>

      {/* Specs row */}
      <div className="flex flex-wrap gap-1.5">
        {offer.chip && (
          <span className="text-xs bg-violet-500/20 text-violet-400 px-2 py-0.5 rounded-full font-medium">
            {offer.chip.toUpperCase()}
          </span>
        )}
        {offer.ram_gb && (
          <span className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full">
            {offer.ram_gb}GB RAM
          </span>
        )}
        {offer.storage_gb && (
          <span className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full">
            {formatStorage(offer.storage_gb)} SSD
          </span>
        )}
        {offer.screen_inch && (
          <span className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full">
            {offer.screen_inch}&rdquo;
          </span>
        )}
      </div>

      {/* Source + country + time */}
      <div className="flex items-center justify-between text-xs text-slate-500 mt-auto pt-2 border-t border-slate-700">
        <span>{flag} {offer.source}</span>
        <span>{timeAgo(offer.scraped_at)}</span>
      </div>

      {/* CTA */}
      <a
        href={offer.source_url}
        target="_blank"
        rel="noopener noreferrer"
        className="block text-center bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold py-2 rounded-lg transition-colors"
      >
        View Deal →
      </a>
    </div>
  )
}

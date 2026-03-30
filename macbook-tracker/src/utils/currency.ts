// ECB exchange rates — fetched from a free public API
// Rates are cached in memory for the process lifetime (refreshed each scrape run)

const BGN_PER_EUR = 1.9558 // BGN is pegged to EUR, never changes

interface Rates {
  [currency: string]: number // rate = 1 EUR = X currency
}

let cachedRates: Rates | null = null
let cacheTime = 0
const CACHE_TTL = 6 * 60 * 60 * 1000 // 6 hours

async function fetchRates(): Promise<Rates> {
  if (cachedRates && Date.now() - cacheTime < CACHE_TTL) return cachedRates

  try {
    // Free ECB exchange rate API
    const res = await fetch('https://api.frankfurter.app/latest?base=EUR', {
      next: { revalidate: 21600 }, // 6h cache
    })
    if (res.ok) {
      const data = await res.json()
      cachedRates = { EUR: 1, ...data.rates, BGN: BGN_PER_EUR }
      cacheTime = Date.now()
      return cachedRates!
    }
  } catch (_) { /* fall through */ }

  // Fallback: hardcoded approximate rates (updated occasionally)
  return {
    EUR: 1,
    BGN: 1.9558,
    GBP: 0.86,
    PLN: 4.25,
    CZK: 25.3,
    SEK: 11.5,
    NOK: 11.8,
    DKK: 7.46,
    CHF: 0.96,
    HUF: 390,
    RON: 4.97,
    USD: 1.08,
  }
}

export async function toEur(amount: number, currency: string): Promise<number> {
  if (currency === 'EUR') return Math.round(amount * 100) / 100
  const rates = await fetchRates()
  const rate = rates[currency.toUpperCase()]
  if (!rate) return amount // unknown currency, return as-is
  return Math.round((amount / rate) * 100) / 100
}

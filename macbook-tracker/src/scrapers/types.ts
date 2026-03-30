export interface Offer {
  title: string
  model: 'air' | 'pro' | 'unknown'
  chip: string | null
  condition: 'new' | 'refurbished' | 'second-hand'
  price_eur: number
  price_original?: number
  currency: string
  source: string
  source_url: string
  country: string
  grade?: string
  ram_gb?: number
  storage_gb?: number
  screen_inch?: number
  in_stock: boolean
  image_url?: string
}

export type Scraper = () => Promise<Offer[]>

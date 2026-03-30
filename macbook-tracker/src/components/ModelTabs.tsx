'use client'

import { useState, useMemo } from 'react'
import { ConditionSection } from './ConditionSection'
import { FilterBar, Filters } from './FilterBar'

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
  in_stock?: boolean
  scraped_at: string
}

interface ModelTabsProps {
  offers: Offer[]
}

const TABS = [
  { key: 'pro', label: 'MacBook Pro', icon: '💻' },
  { key: 'air', label: 'MacBook Air', icon: '🌬️' },
  { key: 'unknown', label: 'Other / Unknown', icon: '📦' },
] as const

export function ModelTabs({ offers }: ModelTabsProps) {
  const [activeTab, setActiveTab] = useState<'pro' | 'air' | 'unknown'>('pro')
  const [filters, setFilters] = useState<Filters>({
    chip: 'all',
    maxPrice: '',
    country: 'all',
    inStockOnly: true,
  })

  const tabOffers = useMemo(() => {
    return offers
      .filter(o => o.model === activeTab)
      .filter(o => filters.chip === 'all' || o.chip?.startsWith(filters.chip))
      .filter(o => !filters.maxPrice || o.price_eur <= parseFloat(filters.maxPrice))
      .filter(o => filters.country === 'all' || o.country === filters.country)
      .filter(o => !filters.inStockOnly || o.in_stock !== false)
  }, [offers, activeTab, filters])

  const byCondition = (condition: string) => tabOffers.filter(o => o.condition === condition)

  return (
    <div>
      {/* Tab switcher */}
      <div className="flex gap-2 mb-6 border-b border-slate-700 pb-1">
        {TABS.map(tab => {
          const count = offers.filter(o => o.model === tab.key).length
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg text-sm font-medium transition-colors border-b-2 -mb-[1px] ${
                activeTab === tab.key
                  ? 'border-sky-500 text-sky-400 bg-slate-800'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
              <span className="text-xs bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded-full">{count}</span>
            </button>
          )
        })}
      </div>

      {/* Filters */}
      <FilterBar filters={filters} onChange={setFilters} />

      {/* Condition sections */}
      <ConditionSection condition="new" offers={byCondition('new')} />
      <ConditionSection condition="refurbished" offers={byCondition('refurbished')} />
      <ConditionSection condition="second-hand" offers={byCondition('second-hand')} />
    </div>
  )
}

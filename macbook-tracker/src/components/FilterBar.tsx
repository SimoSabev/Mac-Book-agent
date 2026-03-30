'use client'

export interface Filters {
  chip: string
  maxPrice: string
  country: string
  inStockOnly: boolean
}

interface FilterBarProps {
  filters: Filters
  onChange: (f: Filters) => void
}

const CHIPS = ['all', 'm1', 'm2', 'm3', 'm3-pro', 'm3-max', 'm4', 'm4-pro', 'm4-max', 'm5']
const COUNTRIES = ['all', 'BG', 'DE', 'GB', 'FR', 'IT', 'ES', 'NL', 'BE', 'SE', 'PL', 'AT']

export function FilterBar({ filters, onChange }: FilterBarProps) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 mb-6 flex flex-wrap gap-4 items-end">
      {/* Chip filter */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-slate-400 font-medium">Chip</label>
        <select
          value={filters.chip}
          onChange={e => onChange({ ...filters, chip: e.target.value })}
          className="bg-slate-700 border border-slate-600 text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-sky-500"
        >
          {CHIPS.map(c => (
            <option key={c} value={c}>{c === 'all' ? 'All chips' : c.toUpperCase()}</option>
          ))}
        </select>
      </div>

      {/* Max price */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-slate-400 font-medium">Max Price (€)</label>
        <input
          type="number"
          placeholder="e.g. 1500"
          value={filters.maxPrice}
          onChange={e => onChange({ ...filters, maxPrice: e.target.value })}
          className="bg-slate-700 border border-slate-600 text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-sky-500 w-32"
        />
      </div>

      {/* Country */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-slate-400 font-medium">Country</label>
        <select
          value={filters.country}
          onChange={e => onChange({ ...filters, country: e.target.value })}
          className="bg-slate-700 border border-slate-600 text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-sky-500"
        >
          {COUNTRIES.map(c => (
            <option key={c} value={c}>{c === 'all' ? 'All countries' : c}</option>
          ))}
        </select>
      </div>

      {/* In stock toggle */}
      <label className="flex items-center gap-2 cursor-pointer pb-1">
        <input
          type="checkbox"
          checked={filters.inStockOnly}
          onChange={e => onChange({ ...filters, inStockOnly: e.target.checked })}
          className="w-4 h-4 rounded accent-sky-500"
        />
        <span className="text-sm text-slate-300">In stock only</span>
      </label>
    </div>
  )
}

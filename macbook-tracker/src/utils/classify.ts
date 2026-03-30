interface ClassifiedOffer {
  model: 'air' | 'pro' | 'unknown'
  chip: string | null
  ram_gb: number | undefined
  storage_gb: number | undefined
  screen_inch: number | undefined
}

export function classifyOffer(title: string): ClassifiedOffer {
  const t = title.toLowerCase()

  // Model
  let model: ClassifiedOffer['model'] = 'unknown'
  if (/macbook\s*pro/i.test(t)) model = 'pro'
  else if (/macbook\s*air/i.test(t)) model = 'air'

  // Chip — match M1/M2/M3/M4/M5 with optional Pro/Max/Ultra suffix
  const chipMatch = t.match(/\bm([1-5])(\s*(pro|max|ultra))?\b/)
  const chip = chipMatch ? `m${chipMatch[1]}${chipMatch[3] ? `-${chipMatch[3]}` : ''}` : null

  // RAM — e.g. "16GB RAM", "16 GB", "16GB Unified Memory"
  const ramMatch = t.match(/(\d+)\s*gb\s*(ram|unified|memory)?/i)
    ?? t.match(/(\d+)\s*gb/i)
  const ram_gb = ramMatch ? parseInt(ramMatch[1]) : undefined

  // Storage — e.g. "512GB SSD", "1TB", "2TB SSD"
  const storageMatch = t.match(/(\d+)\s*(gb|tb)\s*(ssd|storage|flash)?/gi)
  let storage_gb: number | undefined
  if (storageMatch) {
    for (const m of storageMatch) {
      const inner = m.match(/(\d+)\s*(gb|tb)/i)
      if (!inner) continue
      const val = parseInt(inner[1])
      const unit = inner[2].toLowerCase()
      const gb = unit === 'tb' ? val * 1024 : val
      // Pick the largest value as storage (RAM is usually smaller)
      if (!storage_gb || gb > storage_gb) storage_gb = gb
    }
    // If we also detected RAM, and storage_gb === ram_gb, try to differentiate
    if (ram_gb && storage_gb === ram_gb) storage_gb = undefined
  }

  // Re-extract storage more specifically
  const storageSpecific = t.match(/(\d+)\s*(gb|tb)\s*(ssd|nvme|flash|storage)/i)
  if (storageSpecific) {
    const val = parseInt(storageSpecific[1])
    const unit = storageSpecific[2].toLowerCase()
    storage_gb = unit === 'tb' ? val * 1024 : val
  }

  // Screen size — e.g. '13"', '14"', '16"', '13.6"', '13 inch'
  const screenMatch = t.match(/(\d+\.?\d*)\s*[""']\s*(macbook|laptop|screen|display)?/)
    ?? t.match(/(\d+\.?\d*)\s*inch/i)
  const screen_inch = screenMatch ? parseFloat(screenMatch[1]) : undefined

  return { model, chip, ram_gb, storage_gb, screen_inch }
}

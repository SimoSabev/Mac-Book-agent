export const THRESHOLDS = {
  // Absolute price limits (EUR) — notify if price drops below
  absolute: {
    'pro-new': 1700,
    'pro-refurbished': 1200,
    'pro-second-hand': 900,
    'air-new': 1000,
    'air-refurbished': 750,
    'air-second-hand': 550,
    'unknown-new': 900,
    'unknown-refurbished': 700,
    'unknown-second-hand': 500,
  } as Record<string, number>,

  // Notify if price is this % below the 30-day rolling average
  percentBelowAverage: 12,
}

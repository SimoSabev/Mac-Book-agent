import { NextRequest, NextResponse } from 'next/server'
import { createPublicClient } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const model = searchParams.get('model')         // 'air' | 'pro'
  const condition = searchParams.get('condition') // 'new' | 'refurbished' | 'second-hand'
  const chip = searchParams.get('chip')           // 'm3' | 'm4' etc.
  const maxPrice = searchParams.get('maxPrice')
  const country = searchParams.get('country')
  const inStockOnly = searchParams.get('inStock') !== 'false'
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '200'), 500)

  const supabase = createPublicClient()
  let query = supabase
    .from('offers')
    .select('*')
    .order('price_eur', { ascending: true })
    .limit(limit)

  if (model) query = query.eq('model', model)
  if (condition) query = query.eq('condition', condition)
  if (chip) query = query.ilike('chip', `${chip}%`)
  if (maxPrice) query = query.lte('price_eur', parseFloat(maxPrice))
  if (country) query = query.eq('country', country.toUpperCase())
  if (inStockOnly) query = query.eq('in_stock', true)

  // Only show offers scraped in the last 48 hours (keep it fresh)
  const since = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
  query = query.gte('scraped_at', since)

  const { data, error } = await query
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    offers: data ?? [],
    total: data?.length ?? 0,
    freshSince: since,
  })
}

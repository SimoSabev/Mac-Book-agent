import { Offer } from '@/scrapers/types'

export async function sendPushNotification(offer: Offer): Promise<void> {
  const topic = process.env.NTFY_TOPIC
  if (!topic) {
    console.warn('[push] NTFY_TOPIC not set — skipping push notification')
    return
  }

  const isHighPriority = offer.chip?.startsWith('m3') || offer.chip?.startsWith('m4') || offer.chip?.startsWith('m5')
  const conditionEmoji = offer.condition === 'new' ? '🆕' : offer.condition === 'refurbished' ? '♻️' : '🔄'

  const body = [
    `${conditionEmoji} ${offer.condition.toUpperCase()} | ${offer.source} (${offer.country})`,
    offer.chip ? `Chip: ${offer.chip.toUpperCase()}` : '',
    offer.ram_gb ? `RAM: ${offer.ram_gb}GB` : '',
    offer.storage_gb ? `Storage: ${offer.storage_gb >= 1024 ? `${offer.storage_gb / 1024}TB` : `${offer.storage_gb}GB`}` : '',
  ].filter(Boolean).join('\n')

  try {
    const res = await fetch(`https://ntfy.sh/${topic}`, {
      method: 'POST',
      headers: {
        Title: `MacBook ${offer.model.toUpperCase()} Deal: €${offer.price_eur}`,
        Priority: isHighPriority ? 'urgent' : 'default',
        Tags: 'apple,computer,moneybag',
        Click: offer.source_url,
        'Content-Type': 'text/plain',
      },
      body: `${offer.title}\n${body}`,
    })
    if (!res.ok) {
      console.error('[push] ntfy.sh error:', res.status, await res.text())
    }
  } catch (e) {
    console.error('[push] ntfy.sh fetch error:', e)
  }
}

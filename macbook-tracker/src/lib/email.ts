import { Resend } from 'resend'
import { Offer } from '@/scrapers/types'

const RECIPIENTS = ['sabevsimeon08@gmail.com', 'simeonsabev.webdev@gmail.com']

function formatStorage(gb?: number): string {
  if (!gb) return ''
  return gb >= 1024 ? `${gb / 1024}TB` : `${gb}GB`
}

function buildEmailHtml(offer: Offer): string {
  const conditionColor = offer.condition === 'new' ? '#22c55e' : offer.condition === 'refurbished' ? '#eab308' : '#f97316'
  const specs = [
    offer.chip && `Chip: <strong>${offer.chip.toUpperCase()}</strong>`,
    offer.ram_gb && `RAM: <strong>${offer.ram_gb}GB</strong>`,
    offer.storage_gb && `Storage: <strong>${formatStorage(offer.storage_gb)}</strong>`,
    offer.screen_inch && `Screen: <strong>${offer.screen_inch}"</strong>`,
  ].filter(Boolean).join(' &bull; ')

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0f172a;color:#e2e8f0;margin:0;padding:20px">
  <div style="max-width:600px;margin:0 auto;background:#1e293b;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.4)">
    <div style="background:#0ea5e9;padding:20px 24px">
      <h1 style="margin:0;font-size:20px;color:#fff"> MacBook Deal Alert</h1>
    </div>
    <div style="padding:24px">
      <h2 style="margin:0 0 16px;font-size:16px;color:#f1f5f9">${offer.title}</h2>
      <div style="font-size:36px;font-weight:700;color:#38bdf8;margin-bottom:16px">€${offer.price_eur}</div>
      ${specs ? `<p style="margin:0 0 12px;font-size:14px;color:#94a3b8">${specs}</p>` : ''}
      <div style="margin-bottom:20px">
        <span style="background:${conditionColor};color:#fff;padding:4px 10px;border-radius:20px;font-size:12px;font-weight:600;text-transform:uppercase">${offer.condition}</span>
        <span style="background:#334155;color:#94a3b8;padding:4px 10px;border-radius:20px;font-size:12px;margin-left:8px">${offer.source} · ${offer.country}</span>
        ${offer.chip ? `<span style="background:#7c3aed;color:#fff;padding:4px 10px;border-radius:20px;font-size:12px;margin-left:8px">${offer.chip.toUpperCase()}</span>` : ''}
      </div>
      <a href="${offer.source_url}" style="display:inline-block;background:#0ea5e9;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:15px">View Deal →</a>
    </div>
    <div style="padding:16px 24px;border-top:1px solid #334155;font-size:12px;color:#475569">
      MacBook Tracker · Personal use · Unsubscribe by removing email from env
    </div>
  </div>
</body>
</html>`
}

export async function sendEmail(offer: Offer): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey || apiKey.startsWith('re_your')) {
    console.warn('[email] RESEND_API_KEY not set — skipping email')
    return
  }

  const resend = new Resend(apiKey)
  try {
    await resend.emails.send({
      from: 'MacBook Tracker <onboarding@resend.dev>', // update with your verified domain
      to: RECIPIENTS,
      subject: `MacBook Deal: €${offer.price_eur} — ${offer.title.substring(0, 60)}`,
      html: buildEmailHtml(offer),
    })
  } catch (e) {
    console.error('[email] resend error:', e)
  }
}

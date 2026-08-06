// Normalizes an Indian mobile number for wa.me: strips formatting and ensures the 91 country code.
export function normalizeIndianMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`
  if (digits.length === 12 && digits.startsWith('91')) return digits
  return digits.length >= 10 ? digits : null
}

export function openWhatsAppMessage(mobile: string, message: string): void {
  const normalized = normalizeIndianMobile(mobile)
  if (!normalized) return
  const url = `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

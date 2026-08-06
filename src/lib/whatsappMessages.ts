import type { Replacement, SaleListItem } from '../types/db'

function formatDateForMessage(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function buildSaleWhatsAppMessage(sale: SaleListItem, customerName: string): string {
  const dateLabel = formatDateForMessage(sale.sale_date)
  const itemLines = sale.sale_item.map((item) => `• ${item.description} x${item.quantity}`).join('\n')
  const dispatchDetail = !sale.is_carrying
    ? [sale.transport_company, sale.lr_number && `LR No. ${sale.lr_number}`].filter(Boolean).join(', ')
    : ''
  const closingLine = sale.is_paid
    ? 'Payment mil chuki hai, dhanyavaad! Agar part mein kabhi koi dikkat aaye to bataiyega, hum turant sort kar denge.'
    : 'Jab bhi suvidha ho payment complete kar dijiyega — aur agar part mein kahin koi dikkat ho to bhi bataiyega, hum jaldi solve kar denge.'

  const lines = [
    `Namaste ${customerName} ji,`,
    '',
    `Aapka order (${dateLabel}):`,
    itemLines,
    '',
    `Status: ${sale.is_paid ? 'Paid' : 'Unpaid'}`,
  ]

  if (dispatchDetail) lines.push(`Transport: ${dispatchDetail}`)

  lines.push('', closingLine, '', 'Dhanyavaad,', 'ZamZam Autoparts')

  return lines.join('\n')
}

export function buildReplacementReminderMessage(replacement: Replacement): string {
  return [
    `Namaste ${replacement.customer_name} ji,`,
    '',
    `Aapka replacement part - ${replacement.item_name} - hume yahan se already bhej diya gaya hai.`,
    '',
    'Please apna pending/purana part jab bhi suvidha ho hume bhijwa dijiyega, taaki process complete ho sake.',
    '',
    'Dhanyavaad,',
    'ZamZam Autoparts',
  ].join('\n')
}

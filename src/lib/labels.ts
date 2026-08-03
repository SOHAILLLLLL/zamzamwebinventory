import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { ACCENT, fitWithinBox, INK, loadCroppedLogo, MUTED } from './pdf'

export interface LabelData {
  id: string
  sku: string
  // What the QR code actually encodes — an absolute item URL, not the bare SKU. Kept
  // separate from `sku` because the printed text under the QR must stay the short,
  // human-readable code even though the scannable payload is now a full link.
  qrValue: string
  shelfLocation: string | null
  // Donor vehicle make (e.g. "Volkswagen") — rendered as a brand-initials badge since we
  // have no licensed manufacturer logos on file for the dozens of makes that pass through
  // the yard.
  make: string | null
  // Full part number/OEM number — only its last two characters are printed, as a quick
  // visual tag for telling similar SKUs apart at a glance.
  partNumber: string | null
}

export interface LabelSheetOptions {
  // Fine-tune alignment (mm) against the physical sticker sheet — printers rarely land
  // pixel-perfect on a 0-margin layout, so a small nudge avoids reprinting the whole batch.
  offsetXMm?: number
  offsetYMm?: number
}

// Matches the current sticker sheet: 3 columns x 8 rows of 70 x 37.125mm labels,
// filling the full 210 x 297mm A4 page with no gutter (3 x 70 = 210, 8 x 37.125 = 297).
const COLUMNS = 3
const ROWS = 8
const LABEL_WIDTH_MM = 70
const LABEL_HEIGHT_MM = 37.125
const LABELS_PER_PAGE = COLUMNS * ROWS

const CELL_PADDING_MM = 2.5

// Layout: logo + brand badge + QR side by side across the top (logo pinned left, QR pinned
// right, both the same height so neither dominates), an accent rule, then SKU + rack location
// centered below — full label width, since there's no QR column eating into the text anymore.
const TOP_ROW_HEIGHT_MM = 17
const LOGO_QR_GAP_MM = 3
const QR_SIZE_MM = 17
const DIVIDER_GAP_MM = 0.8
const TEXT_START_OFFSET_MM = 3
const SKU_LOCATION_GAP_MM = 0.8

// Brand badge — sits between the logo and the QR, same height as both. Stacked in two
// halves when there's both a make and a part-number tail; a single centered line when only
// one is present; skipped entirely (logo gets the full row) when neither applies.
const BADGE_WIDTH_MM = 11
const BADGE_CORNER_RADIUS_MM = 1.4
const BADGE_TEXT_PADDING_MM = 1
const BADGE_DIVIDER_INSET_MM = 1
const MAKE_FONT_TIERS = [6.5, 6, 5.5, 5, 4.5]
const PART_TAIL_FONT_TIERS = [8, 7, 6.5, 6]

// Known makes get their conventional short form; anything else is derived from its words'
// initials so an unlisted make still reads as a plausible badge rather than getting clipped.
const MAKE_ABBREVIATIONS: Record<string, string> = {
  volkswagen: 'VW',
  'maruti suzuki': 'MSIL',
  maruti: 'MSIL',
  'mercedes-benz': 'MB',
  'mercedes benz': 'MB',
  'land rover': 'LR',
  'tata motors': 'TATA',
  mahindra: 'M&M',
  'mahindra & mahindra': 'M&M',
}

function brandInitials(make: string | null): string | null {
  const trimmed = make?.trim()
  if (!trimmed) return null
  const override = MAKE_ABBREVIATIONS[trimmed.toLowerCase()]
  if (override) return override
  const words = trimmed.split(/\s+/)
  if (words.length > 1) return words.map((word) => word[0]).join('').slice(0, 4).toUpperCase()
  return trimmed.length <= 4 ? trimmed.toUpperCase() : trimmed.slice(0, 3).toUpperCase()
}

function partNumberTail(partNumber: string | null): string | null {
  const trimmed = partNumber?.trim()
  return trimmed ? trimmed.slice(-2).toUpperCase() : null
}

// Picks the largest font tier that fits maxWidth (falling back to the smallest), then draws
// `text` centered on both axes at (x, y) — 'middle' baseline avoids hand-rolled ascent math.
function drawFittedBadgeText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  color: [number, number, number],
  fontTiers: number[],
) {
  doc.setFont('helvetica', 'bold')
  let chosenSize = fontTiers[fontTiers.length - 1]
  for (const size of fontTiers) {
    doc.setFontSize(size)
    if (doc.getTextWidth(text) <= maxWidth || size === fontTiers[fontTiers.length - 1]) {
      chosenSize = size
      break
    }
  }
  doc.setFontSize(chosenSize)
  doc.setTextColor(...color)
  doc.text(text, x, y, { align: 'center', baseline: 'middle' })
}

// Every item is always printed with its full SKU/location text, never clipped or
// silently dropped — but jsPDF doesn't clip text to a box, so anything that wraps
// more than expected bleeds straight onto the label below. SKU tries largest-first;
// location's line count is computed from actual remaining space, not guessed.
const SKU_FONT_SIZE_TIERS = [10, 9, 8, 7, 6.5]
const LOCATION_FONT_SIZE = 7.5

// 200px is plenty for a QR printed at ~17mm — modules are flat black/white, not
// photographic detail, so scan quality doesn't need a large raster.
async function qrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, { margin: 0, width: 200, errorCorrectionLevel: 'M' })
}

export async function buildLabelSheetPdf(items: LabelData[], options: LabelSheetOptions = {}): Promise<Blob> {
  const offsetX = options.offsetXMm ?? 0
  const offsetY = options.offsetYMm ?? 0
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const logo = await loadCroppedLogo()

  // One QR render per unique payload — bulk print of the same item list never repeats work.
  const qrCache = new Map<string, string>()
  async function getQr(value: string): Promise<string> {
    let dataUrl = qrCache.get(value)
    if (!dataUrl) {
      dataUrl = await qrDataUrl(value)
      qrCache.set(value, dataUrl)
    }
    return dataUrl
  }

  for (let index = 0; index < items.length; index++) {
    const item = items[index]
    const positionOnPage = index % LABELS_PER_PAGE
    if (index > 0 && positionOnPage === 0) doc.addPage('a4', 'portrait')

    const row = Math.floor(positionOnPage / COLUMNS)
    const col = positionOnPage % COLUMNS
    const cellX = offsetX + col * LABEL_WIDTH_MM
    const cellY = offsetY + row * LABEL_HEIGHT_MM

    const usableLeft = cellX + CELL_PADDING_MM
    const usableRight = cellX + LABEL_WIDTH_MM - CELL_PADDING_MM
    const usableWidth = usableRight - usableLeft
    const topY = cellY + CELL_PADDING_MM
    const centerX = cellX + LABEL_WIDTH_MM / 2
    // The hard bottom edge of this cell — nothing may be drawn past this, or it lands
    // on the label in the row below.
    const bottomLimitMm = cellY + LABEL_HEIGHT_MM - CELL_PADDING_MM

    const qr = await getQr(item.qrValue)
    const qrX = usableRight - QR_SIZE_MM
    // jsPDF stores addImage data uncompressed by default — for a page full of raster
    // images that turns a ~200KB document into 10+MB. 'FAST' compression is essential here.
    doc.addImage(qr, 'PNG', qrX, topY, QR_SIZE_MM, QR_SIZE_MM, undefined, 'FAST')

    const makeInitials = brandInitials(item.make)
    const partTail = partNumberTail(item.partNumber)
    const hasBadge = Boolean(makeInitials || partTail)
    const badgeX = hasBadge ? qrX - LOGO_QR_GAP_MM - BADGE_WIDTH_MM : null

    if (logo) {
      const logoRightBound = badgeX !== null ? badgeX - LOGO_QR_GAP_MM : qrX - LOGO_QR_GAP_MM
      const maxLogoWidth = logoRightBound - usableLeft
      const box = fitWithinBox(logo.width, logo.height, maxLogoWidth, TOP_ROW_HEIGHT_MM)
      const logoY = topY + (TOP_ROW_HEIGHT_MM - box.height) / 2
      doc.addImage(logo.dataUrl, 'PNG', usableLeft, logoY, box.width, box.height, undefined, 'FAST')
    }

    if (badgeX !== null) {
      const badgeCenterX = badgeX + BADGE_WIDTH_MM / 2
      const innerMaxWidth = BADGE_WIDTH_MM - BADGE_TEXT_PADDING_MM * 2

      doc.setDrawColor(...ACCENT)
      doc.setLineWidth(0.4)
      doc.roundedRect(badgeX, topY, BADGE_WIDTH_MM, TOP_ROW_HEIGHT_MM, BADGE_CORNER_RADIUS_MM, BADGE_CORNER_RADIUS_MM, 'S')

      if (makeInitials && partTail) {
        const dividerY = topY + TOP_ROW_HEIGHT_MM / 2
        drawFittedBadgeText(doc, makeInitials, badgeCenterX, topY + TOP_ROW_HEIGHT_MM * 0.28, innerMaxWidth, INK, MAKE_FONT_TIERS)
        doc.setDrawColor(...MUTED)
        doc.setLineWidth(0.3)
        doc.line(badgeX + BADGE_DIVIDER_INSET_MM, dividerY, badgeX + BADGE_WIDTH_MM - BADGE_DIVIDER_INSET_MM, dividerY)
        drawFittedBadgeText(
          doc,
          partTail,
          badgeCenterX,
          topY + TOP_ROW_HEIGHT_MM * 0.74,
          innerMaxWidth,
          ACCENT,
          PART_TAIL_FONT_TIERS,
        )
      } else {
        const soloText = makeInitials ?? (partTail as string)
        const soloColor = makeInitials ? INK : ACCENT
        const soloTiers = makeInitials ? MAKE_FONT_TIERS : PART_TAIL_FONT_TIERS
        drawFittedBadgeText(doc, soloText, badgeCenterX, topY + TOP_ROW_HEIGHT_MM / 2, innerMaxWidth, soloColor, soloTiers)
      }
    }

    const dividerY = topY + TOP_ROW_HEIGHT_MM + DIVIDER_GAP_MM
    doc.setDrawColor(...ACCENT)
    doc.setLineWidth(0.5)
    doc.line(usableLeft, dividerY, usableRight, dividerY)

    let textY = dividerY + TEXT_START_OFFSET_MM

    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...INK)
    let skuFontSize = SKU_FONT_SIZE_TIERS[SKU_FONT_SIZE_TIERS.length - 1]
    for (const size of SKU_FONT_SIZE_TIERS) {
      doc.setFontSize(size)
      if (doc.getTextWidth(item.sku) <= usableWidth || size === SKU_FONT_SIZE_TIERS[SKU_FONT_SIZE_TIERS.length - 1]) {
        skuFontSize = size
        break
      }
    }
    doc.setFontSize(skuFontSize)
    // Real SKUs always fit on one line at the largest tier — this still measures the
    // actual wrap so textY can never desync from what's really drawn, even for a
    // non-conforming/legacy SKU that doesn't fit even at the smallest tier.
    const skuLines = doc.splitTextToSize(item.sku, usableWidth) as string[]
    doc.text(skuLines, centerX, textY, { align: 'center' })
    // getLineHeight() is always in points regardless of the doc's unit — divide by
    // scaleFactor (~2.8346 for 'mm') to get millimeters, the same conversion jsPDF's
    // own internals use.
    const skuLineHeightMm = doc.getLineHeight() / doc.internal.scaleFactor
    textY += skuLines.length * skuLineHeightMm + SKU_LOCATION_GAP_MM

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(LOCATION_FONT_SIZE)
    doc.setTextColor(...MUTED)
    const locationLineHeightMm = doc.getLineHeight() / doc.internal.scaleFactor
    const maxLocationLines = Math.max(0, Math.floor((bottomLimitMm - textY) / locationLineHeightMm))
    const locationLines = (doc.splitTextToSize(item.shelfLocation || '—', usableWidth) as string[]).slice(
      0,
      maxLocationLines,
    )
    if (locationLines.length > 0) doc.text(locationLines, centerX, textY, { align: 'center' })
  }

  return doc.output('blob')
}

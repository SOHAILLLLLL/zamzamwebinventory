import { FileDown } from 'lucide-react'
import { useState } from 'react'
import { buildSalesReportPdf } from '../lib/salesReport'
import { sharePdf } from '../lib/pdf'
import type { SaleListItem } from '../types/db'
import { Modal } from './Modal'
import styles from './SalesReportModal.module.css'

interface SalesReportModalProps {
  sales: SaleListItem[]
  // When set, the report covers exactly these sales (from the Sales page's Select mode) —
  // the date range picker is skipped entirely. Omit for the normal date-range report.
  selectedSales?: SaleListItem[]
  onClose: () => void
}

function todayStr(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function formatRangeLabel(from: string, to: string): string {
  const fromLabel = new Date(from).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  if (from === to) return fromLabel
  const toLabel = new Date(to).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  return `${fromLabel} – ${toLabel}`
}

export function SalesReportModal({ sales, selectedSales, onClose }: SalesReportModalProps) {
  const isSelection = selectedSales != null
  const [from, setFrom] = useState(todayStr())
  const [to, setTo] = useState(todayStr())
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const matchCount = isSelection ? selectedSales.length : sales.filter((sale) => sale.sale_date >= from && sale.sale_date <= to).length

  async function handleGenerate() {
    if (!isSelection && from > to) {
      setError('Start date must be before the end date.')
      return
    }
    setError(null)
    setGenerating(true)
    try {
      const rows = isSelection ? selectedSales : sales.filter((sale) => sale.sale_date >= from && sale.sale_date <= to)
      const rangeLabel = isSelection ? `${rows.length} selected sale${rows.length === 1 ? '' : 's'}` : formatRangeLabel(from, to)
      const blob = await buildSalesReportPdf({ sales: rows, rangeLabel })
      const filename = isSelection ? `zamzam-sales-report-selected-${rows.length}.pdf` : `zamzam-sales-report-${from}-to-${to}.pdf`
      await sharePdf(blob, filename, 'ZamZam sales report')
      onClose()
    } catch {
      setError("Couldn't generate the report. Try again.")
    } finally {
      setGenerating(false)
    }
  }

  return (
    <Modal title={isSelection ? 'Print selected sales' : 'Download sales report'} onClose={onClose}>
      {isSelection ? (
        <p className={styles.hint}>Paid and unpaid sales are listed separately, with a summary at the end.</p>
      ) : (
        <>
          <p className={styles.hint}>
            Pick a single day (same start/end date) or a range. Paid and unpaid sales are listed separately, with a summary at
            the end.
          </p>

          <div className={styles.dateRow}>
            <label className={styles.dateField}>
              <span>From</span>
              <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className={styles.dateField}>
              <span>To</span>
              <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
          </div>

          <div className={styles.quickRow}>
            <button type="button" className={styles.quickButton} onClick={() => { setFrom(todayStr()); setTo(todayStr()) }}>
              Today
            </button>
            <button
              type="button"
              className={styles.quickButton}
              onClick={() => {
                const start = new Date()
                start.setDate(start.getDate() - 6)
                setFrom(`${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`)
                setTo(todayStr())
              }}
            >
              Last 7 days
            </button>
            <button
              type="button"
              className={styles.quickButton}
              onClick={() => {
                const start = new Date()
                start.setDate(start.getDate() - 29)
                setFrom(`${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`)
                setTo(todayStr())
              }}
            >
              Last 30 days
            </button>
          </div>
        </>
      )}

      <p className={styles.summary}>
        {matchCount} sale{matchCount === 1 ? '' : 's'} {isSelection ? 'selected' : 'in this range'}
      </p>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.actions}>
        <button type="button" className={styles.cancelButton} onClick={onClose} disabled={generating}>
          Cancel
        </button>
        <button type="button" className={styles.generateButton} onClick={handleGenerate} disabled={generating || matchCount === 0}>
          <FileDown size={15} />
          {generating ? 'Generating…' : 'Download PDF'}
        </button>
      </div>
    </Modal>
  )
}

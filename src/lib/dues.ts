import type { CustomerOutstanding, SaleBalance, SaleListItem } from '../types/db'

// Two "paid" systems exist on the shared DB today and nothing keeps them in sync:
//   1. sale.is_paid — a manual tick (mobile "Mark Paid", Reminders screen, web sale form).
//   2. payment rows → sale_balances view (FIFO) — what Receivables / ledger / dues use.
// Staff use both, so they disagree. This module only *detects* disagreement; it never
// computes money. Every amount shown comes straight from a sale_balances row or sale.total_amount.

export type MismatchKind =
  /** Ticked Paid, but recorded payments don't cover it — dues still counts it as owed. */
  | 'ticked_not_recorded'
  /** Recorded payments cover it, but it isn't ticked Paid — mobile Reminders still chases it. */
  | 'recorded_not_ticked'
  /** Unpaid sale with no customer attached — invisible to dues and cannot be chased. */
  | 'walk_in_unpaid'

export interface SaleMismatch {
  kind: MismatchKind
  sale: SaleListItem
  /** Null only for walk-in sales, which the ledger can't allocate payments to. */
  balance: SaleBalance | null
}

export function findMismatches(sales: SaleListItem[], balances: SaleBalance[]): SaleMismatch[] {
  const balanceBySaleId = new Map(balances.map((balance) => [balance.sale_id, balance]))
  const mismatches: SaleMismatch[] = []

  for (const sale of sales) {
    // sale_balances already drops cancelled/deleted sales; skip them here too so the two
    // sides compare the same population.
    if (sale.is_cancelled || sale.deleted_at) continue

    if (!sale.customer_id) {
      if (!sale.is_paid && sale.total_amount > 0) mismatches.push({ kind: 'walk_in_unpaid', sale, balance: null })
      continue
    }

    const balance = balanceBySaleId.get(sale.id)
    if (!balance) continue

    if (sale.is_paid && balance.status !== 'paid') {
      mismatches.push({ kind: 'ticked_not_recorded', sale, balance })
    } else if (!sale.is_paid && balance.status === 'paid') {
      mismatches.push({ kind: 'recorded_not_ticked', sale, balance })
    }
  }

  // Oldest first — the oldest disagreements are the ones most likely to be chased wrongly.
  return mismatches.sort((a, b) => a.sale.sale_date.localeCompare(b.sale.sale_date))
}

export type AgingTone = 'success' | 'warning' | 'danger' | 'critical'

/** Same thresholds as the mobile Receivables screen: ≤30 / 31–60 / 61–90 / 90+. */
export function agingTone(days: number | null): AgingTone {
  if (days == null || days <= 30) return 'success'
  if (days <= 60) return 'warning'
  if (days <= 90) return 'danger'
  return 'critical'
}

export interface DuesTotals {
  total: number
  bucket_0_30: number
  bucket_31_60: number
  bucket_61_90: number
  bucket_90_plus: number
  customers: number
}

// Display-only roll-up of per-customer SQL figures (mirrors mobile useReceivablesTotals).
// No allocation or balance logic happens here — it only adds up already-computed columns.
export function sumDues(rows: CustomerOutstanding[]): DuesTotals {
  return rows.reduce<DuesTotals>(
    (acc, row) => ({
      total: acc.total + row.total_outstanding,
      bucket_0_30: acc.bucket_0_30 + row.bucket_0_30,
      bucket_31_60: acc.bucket_31_60 + row.bucket_31_60,
      bucket_61_90: acc.bucket_61_90 + row.bucket_61_90,
      bucket_90_plus: acc.bucket_90_plus + row.bucket_90_plus,
      customers: acc.customers + 1,
    }),
    { total: 0, bucket_0_30: 0, bucket_31_60: 0, bucket_61_90: 0, bucket_90_plus: 0, customers: 0 },
  )
}

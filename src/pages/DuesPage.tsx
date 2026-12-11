import { ChevronDown, CircleAlert, HandCoins, MapPin, Phone } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '../components/Badge'
import { SearchBar } from '../components/SearchBar'
import { SortMenu } from '../components/SortMenu'
import tabStyles from '../components/SalesTypeTabs.module.css'
import { useCustomers } from '../hooks/useCustomers'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useCustomerOutstanding, useSaleBalances } from '../hooks/useDues'
import { useSales } from '../hooks/useSales'
import { agingTone, findMismatches, sumDues, type MismatchKind, type SaleMismatch } from '../lib/dues'
import type { Customer, CustomerOutstanding, SaleBalance } from '../types/db'
import styles from './DuesPage.module.css'

// Read-only collections overview (Step 1 of the unpaid-sales plan). Every amount on this page
// comes from the SQL ledger views — see src/lib/dues.ts. Nothing here writes to the database.

type DuesTab = 'owes' | 'check'
type DuesSort = 'oldest' | 'amount' | 'name'

const sortOptions: { value: DuesSort; label: string }[] = [
  { value: 'oldest', label: 'Oldest debt first' },
  { value: 'amount', label: 'Highest amount' },
  { value: 'name', label: 'Name A–Z' },
]

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function daysLabel(days: number): string {
  return days === 1 ? '1 day' : `${days} days`
}

export function DuesPage() {
  const [tab, setTab] = useState<DuesTab>('owes')

  const outstandingQuery = useCustomerOutstanding()
  const balancesQuery = useSaleBalances()
  const salesQuery = useSales()
  const customersQuery = useCustomers()

  const mismatches = useMemo(
    () => (salesQuery.data && balancesQuery.data ? findMismatches(salesQuery.data, balancesQuery.data) : []),
    [salesQuery.data, balancesQuery.data],
  )

  const checkReady = salesQuery.isSuccess && balancesQuery.isSuccess

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Dues</h1>
        <p className={styles.subtitle}>
          Who owes money, worked out from payments recorded in the app — oldest bill cleared first. A Paid tick on
          its own doesn’t count here.
        </p>
      </div>

      <div className={tabStyles.bar} role="tablist" aria-label="Dues view">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'owes'}
          className={`${tabStyles.tab} ${tab === 'owes' ? tabStyles.tabActive : ''}`}
          onClick={() => setTab('owes')}
        >
          Who owes
          {outstandingQuery.isSuccess && <span className={tabStyles.count}>({outstandingQuery.data.length})</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'check'}
          className={`${tabStyles.tab} ${tab === 'check' ? tabStyles.tabActive : ''}`}
          onClick={() => setTab('check')}
        >
          <span className={`${tabStyles.dot} ${tabStyles['dot-warning']}`} aria-hidden="true" />
          Check these
          {checkReady && <span className={tabStyles.count}>({mismatches.length})</span>}
        </button>
      </div>

      {tab === 'owes' ? (
        <WhoOwes
          rowsQuery={outstandingQuery}
          balances={balancesQuery.data}
          balancesLoading={balancesQuery.isLoading}
          balancesError={balancesQuery.isError}
          customers={customersQuery.data}
        />
      ) : (
        <CheckThese
          ready={checkReady}
          loading={salesQuery.isLoading || balancesQuery.isLoading}
          error={salesQuery.isError || balancesQuery.isError}
          mismatches={mismatches}
        />
      )}
    </div>
  )
}

// ── Who owes ──────────────────────────────────────────────────────────────────

interface WhoOwesProps {
  rowsQuery: ReturnType<typeof useCustomerOutstanding>
  balances: SaleBalance[] | undefined
  balancesLoading: boolean
  balancesError: boolean
  customers: Customer[] | undefined
}

function WhoOwes({ rowsQuery, balances, balancesLoading, balancesError, customers }: WhoOwesProps) {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)
  const [sort, setSort] = useState<DuesSort>('oldest')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const customerById = useMemo(() => new Map((customers ?? []).map((c) => [c.id, c])), [customers])

  const openBillsByCustomer = useMemo(() => {
    const map = new Map<string, SaleBalance[]>()
    for (const balance of balances ?? []) {
      if (!balance.customer_id || balance.outstanding <= 0) continue
      const list = map.get(balance.customer_id) ?? []
      list.push(balance)
      map.set(balance.customer_id, list)
    }
    for (const list of map.values()) list.sort((a, b) => a.sale_date.localeCompare(b.sale_date))
    return map
  }, [balances])

  const totals = useMemo(() => sumDues(rowsQuery.data ?? []), [rowsQuery.data])

  const visibleRows = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    let rows = rowsQuery.data ?? []
    if (query) {
      rows = rows.filter((row) => {
        const customer = customerById.get(row.customer_id)
        return [row.name, customer?.mobile, customer?.city].filter(Boolean).join(' ').toLowerCase().includes(query)
      })
    }
    const sorted = [...rows]
    if (sort === 'oldest') sorted.sort((a, b) => (b.oldest_open_days ?? 0) - (a.oldest_open_days ?? 0))
    else if (sort === 'amount') sorted.sort((a, b) => b.total_outstanding - a.total_outstanding)
    else sorted.sort((a, b) => a.name.localeCompare(b.name))
    return sorted
  }, [rowsQuery.data, debouncedSearch, sort, customerById])

  if (rowsQuery.isLoading) return <p className={styles.status}>Loading dues…</p>
  if (rowsQuery.isError || !rowsQuery.data) {
    return <p className={styles.statusError}>Couldn’t load dues. Try refreshing.</p>
  }

  if (rowsQuery.data.length === 0) {
    return (
      <div className={styles.empty}>
        <HandCoins size={32} strokeWidth={1.5} className={styles.emptyIcon} />
        <p>Nobody owes anything according to recorded payments.</p>
        <p className={styles.emptyHint}>
          If you know someone owes money, their sales may be ticked Paid without a payment — see “Check these”.
        </p>
      </div>
    )
  }

  return (
    <>
      <section className={styles.summary} aria-label="Total dues">
        <div className={styles.summaryTotal}>
          <span className={styles.summaryLabel}>Total owed</span>
          <span className={`${styles.summaryAmount} tabular-nums`}>{currency.format(totals.total)}</span>
          <span className={styles.summaryMeta}>
            {totals.customers} {totals.customers === 1 ? 'customer' : 'customers'}
          </span>
        </div>
        <div className={styles.buckets}>
          <Bucket label="0–30 days" amount={totals.bucket_0_30} tone="success" />
          <Bucket label="31–60 days" amount={totals.bucket_31_60} tone="warning" />
          <Bucket label="61–90 days" amount={totals.bucket_61_90} tone="danger" />
          <Bucket label="90+ days" amount={totals.bucket_90_plus} tone="critical" />
        </div>
      </section>

      <div className={styles.controls}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search customer…" />
        <SortMenu value={sort} onChange={setSort} options={sortOptions} />
      </div>

      {visibleRows.length === 0 ? (
        <p className={styles.status}>No customers match your search.</p>
      ) : (
        <ul className={styles.list}>
          {visibleRows.map((row) => (
            <DuesRow
              key={row.customer_id}
              row={row}
              customer={customerById.get(row.customer_id)}
              bills={openBillsByCustomer.get(row.customer_id) ?? []}
              billsLoading={balancesLoading}
              billsError={balancesError}
              expanded={expandedId === row.customer_id}
              onToggle={() => setExpandedId((prev) => (prev === row.customer_id ? null : row.customer_id))}
            />
          ))}
        </ul>
      )}
    </>
  )
}

function Bucket({ label, amount, tone }: { label: string; amount: number; tone: string }) {
  return (
    <div className={styles.bucket}>
      <span className={styles.bucketLabel}>
        <span className={`${styles.swatch} ${styles[`tone-${tone}`]}`} aria-hidden="true" />
        {label}
      </span>
      <span className={`${styles.bucketAmount} tabular-nums`}>{currency.format(amount)}</span>
    </div>
  )
}

interface DuesRowProps {
  row: CustomerOutstanding
  customer: Customer | undefined
  bills: SaleBalance[]
  billsLoading: boolean
  billsError: boolean
  expanded: boolean
  onToggle: () => void
}

function DuesRow({ row, customer, bills, billsLoading, billsError, expanded, onToggle }: DuesRowProps) {
  const tone = agingTone(row.oldest_open_days)
  const location = [customer?.city, customer?.state].filter(Boolean).join(', ')
  const segments = [
    { tone: 'success', amount: row.bucket_0_30 },
    { tone: 'warning', amount: row.bucket_31_60 },
    { tone: 'danger', amount: row.bucket_61_90 },
    { tone: 'critical', amount: row.bucket_90_plus },
  ].filter((segment) => segment.amount > 0)
  const panelId = `dues-bills-${row.customer_id}`

  return (
    <li className={styles.row}>
      <button type="button" className={styles.rowMain} onClick={onToggle} aria-expanded={expanded} aria-controls={panelId}>
        <div className={styles.rowTop}>
          <span className={styles.rowName}>{row.name}</span>
          <span className={`${styles.rowAmount} tabular-nums`}>{currency.format(row.total_outstanding)}</span>
        </div>

        <div className={styles.rowMeta}>
          {row.oldest_open_days != null && (
            <span className={`${styles.age} ${styles[`age-${tone}`]}`}>
              Oldest bill {daysLabel(row.oldest_open_days)}
            </span>
          )}
          {location && (
            <span className={styles.metaItem}>
              <MapPin size={13} />
              {location}
            </span>
          )}
          <ChevronDown size={16} className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`} aria-hidden="true" />
        </div>

        <div className={styles.bar} aria-hidden="true">
          {segments.map((segment) => (
            <span
              key={segment.tone}
              className={`${styles.barSegment} ${styles[`tone-${segment.tone}`]}`}
              style={{ flexGrow: segment.amount }}
            />
          ))}
        </div>
      </button>

      {customer?.mobile && (
        <a href={`tel:${customer.mobile}`} className={styles.call}>
          <Phone size={13} />
          {customer.mobile}
        </a>
      )}

      {expanded && (
        <div className={styles.bills} id={panelId}>
          {billsLoading && <p className={styles.billsStatus}>Loading bills…</p>}
          {billsError && <p className={styles.billsError}>Couldn’t load this customer’s bills.</p>}
          {!billsLoading && !billsError && bills.length === 0 && (
            <p className={styles.billsStatus}>No open bills found.</p>
          )}
          {bills.length > 0 && (
            <table className={styles.billsTable}>
              <thead>
                <tr>
                  <th scope="col">Bill date</th>
                  <th scope="col" className={styles.num}>Bill</th>
                  <th scope="col" className={styles.num}>Paid</th>
                  <th scope="col" className={styles.num}>Owed</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => (
                  <tr key={bill.sale_id}>
                    <td>
                      <span className={styles.billDate}>{formatDate(bill.sale_date)}</span>
                      <span className={`${styles.billAge} ${styles[`age-${agingTone(bill.age_days)}`]}`}>
                        {daysLabel(bill.age_days)}
                        {bill.status === 'partial' && ' · part paid'}
                      </span>
                    </td>
                    <td className={`${styles.num} tabular-nums`}>{currency.format(bill.total_amount)}</td>
                    <td className={`${styles.num} tabular-nums`}>
                      {bill.allocated_paid > 0 ? currency.format(bill.allocated_paid) : '—'}
                    </td>
                    <td className={`${styles.num} ${styles.owed} tabular-nums`}>{currency.format(bill.outstanding)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </li>
  )
}

// ── Check these ───────────────────────────────────────────────────────────────

const GROUPS: { kind: MismatchKind; title: string; explain: string }[] = [
  {
    kind: 'ticked_not_recorded',
    title: 'Ticked Paid, but no payment recorded',
    explain:
      'These still count as owed in Dues and Receivables. If the customer really paid, a payment needs recording; if not, the tick is wrong.',
  },
  {
    kind: 'recorded_not_ticked',
    title: 'Payment recorded, but not ticked Paid',
    explain: 'Payments already cover these, but the mobile Reminders screen will keep asking you to chase them.',
  },
  {
    kind: 'walk_in_unpaid',
    title: 'Unpaid, no customer attached',
    explain: 'Nobody to chase — these never appear in Dues. Attach a customer to the sale, or tick it Paid if settled.',
  },
]

interface CheckTheseProps {
  ready: boolean
  loading: boolean
  error: boolean
  mismatches: SaleMismatch[]
}

function CheckThese({ ready, loading, error, mismatches }: CheckTheseProps) {
  if (loading) return <p className={styles.status}>Comparing ticks with recorded payments…</p>
  if (error || !ready) return <p className={styles.statusError}>Couldn’t load sales and payments. Try refreshing.</p>

  if (mismatches.length === 0) {
    return (
      <div className={styles.empty}>
        <HandCoins size={32} strokeWidth={1.5} className={styles.emptyIcon} />
        <p>All clear — every Paid tick matches the recorded payments.</p>
      </div>
    )
  }

  return (
    <>
      <p className={styles.checkIntro}>
        <CircleAlert size={15} aria-hidden="true" />
        <span>
          Look-only list. Nothing here changes any sale — fixing these comes in the next step, one sale at a time.
        </span>
      </p>

      {GROUPS.map((group) => {
        const items = mismatches.filter((mismatch) => mismatch.kind === group.kind)
        if (items.length === 0) return null
        return (
          <section key={group.kind} className={styles.group}>
            <h2 className={styles.groupTitle}>
              {group.title} <span className={styles.groupCount}>({items.length})</span>
            </h2>
            <p className={styles.groupExplain}>{group.explain}</p>
            <ul className={styles.list}>
              {items.map((mismatch) => (
                <MismatchRow key={mismatch.sale.id} mismatch={mismatch} />
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}

function MismatchRow({ mismatch }: { mismatch: SaleMismatch }) {
  const { sale, balance, kind } = mismatch
  const items = sale.sale_item.map((item) => `${item.description}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`)

  return (
    <li className={styles.checkRow}>
      <div className={styles.rowTop}>
        <span className={styles.rowName}>{sale.customer?.name ?? 'Walk-in'}</span>
        <span className={`${styles.rowAmount} tabular-nums`}>{currency.format(sale.total_amount)}</span>
      </div>
      <div className={styles.rowMeta}>
        <span className={styles.metaItem}>{formatDate(sale.sale_date)}</span>
        <Badge tone={sale.is_paid ? 'success' : 'warning'}>{sale.is_paid ? 'Ticked Paid' : 'Not ticked'}</Badge>
        {kind === 'ticked_not_recorded' && balance && (
          <Badge tone="danger">
            Payments say {currency.format(balance.outstanding)} owed
          </Badge>
        )}
        {kind === 'recorded_not_ticked' && <Badge tone="success">Covered by payments</Badge>}
      </div>
      {items.length > 0 && <p className={styles.items}>{items.join(', ')}</p>}
    </li>
  )
}

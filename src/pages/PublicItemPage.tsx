import { ArrowLeft, LogIn } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, formatStatus, statusTone } from '../components/Badge'
import detailStyles from '../components/DetailModal.module.css'
import { DetailRow, DetailSection } from '../components/DetailRow'
import { PhotoGallery } from '../components/PhotoGallery'
import { usePublicItemBySku } from '../hooks/usePublicItemBySku'
import { LoginPage } from './LoginPage'
import styles from './ItemDetailPage.module.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function formatYesNo(value: boolean | null) {
  if (value === null) return 'Unknown'
  return value ? 'Yes' : 'No'
}

// Unauthenticated /items/:sku destination for scanned sticker QR codes — see
// src/App.tsx, which renders this instead of the login wall for this one route when
// there's no session. Reads from the column-whitelisted public_item_lookup view via
// usePublicItemBySku, never the staff-only useInventoryItemBySku query — no edit,
// delete, print, or share actions here, since those need an authenticated mutation
// anyway.
export function PublicItemPage() {
  const { sku } = useParams<{ sku: string }>()
  const itemQuery = usePublicItemBySku(sku)
  const item = itemQuery.data
  const [showLogin, setShowLogin] = useState(false)

  // Once signIn() succeeds inside LoginPage, useAuth's onAuthStateChange fires and
  // App.tsx's top-level branch re-renders into the full authenticated tree at this same
  // URL, landing on the real ItemDetailPage for this sku — no redirect needed.
  if (showLogin) return <LoginPage />

  if (itemQuery.isLoading) {
    return (
      <div className={styles.page}>
        <p className={styles.status}>Loading item…</p>
      </div>
    )
  }

  if (itemQuery.isError || !item) {
    return (
      <div className={styles.page}>
        <p className={itemQuery.isError ? styles.statusError : styles.status}>
          {itemQuery.isError ? "Couldn't load this item. Try refreshing." : 'Item not found.'}
        </p>
      </div>
    )
  }

  const available = item.status === 'available'

  return (
    <div className={styles.page}>
      <PhotoGallery bucket="part-photos" paths={available ? item.photos : []} alt={item.item_name ?? item.sku} />

      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1 className={styles.title}>{item.item_name ?? item.sku}</h1>
          <span className={styles.sku}>{item.sku}</span>
        </div>
        <div className={styles.badgeRow}>
          <Badge tone={statusTone(item.status)}>{formatStatus(item.status)}</Badge>
          {available && item.condition_grade && <Badge tone="neutral">Grade {item.condition_grade}</Badge>}
        </div>
      </div>

      {available ? (
        <>
          <DetailSection title="Part">
            <DetailRow label="SKU" value={item.sku} />
            <DetailRow label="Part number" value={item.part_number || item.primary_oem_number || '—'} />
            <DetailRow label="Type" value={item.part_type || '—'} />
            <DetailRow label="Category" value={item.category || '—'} />
            {item.side && <DetailRow label="Side" value={item.side} />}
            {item.part_description && <DetailRow label="Description" value={item.part_description} />}
          </DetailSection>

          <DetailSection title="Vehicle fitment">
            <DetailRow label="Make" value={item.make || '—'} />
            <DetailRow label="Model" value={item.model || '—'} />
            <DetailRow label="Generation" value={item.generation_code || '—'} />
            {item.variant && <DetailRow label="Variant" value={item.variant} />}
            <DetailRow
              label="Years"
              value={item.year_from && item.year_to ? `${item.year_from}–${item.year_to}` : '—'}
            />
            {item.body_style && <DetailRow label="Body style" value={item.body_style} />}
          </DetailSection>

          <DetailSection title="Condition">
            <DetailRow label="Tested" value={formatYesNo(item.tested)} />
            <DetailRow label="Price" value={item.price != null ? currency.format(item.price) : '—'} />
            <DetailRow label="Quantity" value={String(item.quantity ?? 1)} />
          </DetailSection>
        </>
      ) : (
        <p className={styles.status}>This item is no longer available.</p>
      )}

      <button type="button" className={detailStyles.editButton} onClick={() => setShowLogin(true)}>
        <LogIn size={14} />
        Staff? Log in
      </button>

      <Link to="/" className={styles.backLink}>
        <ArrowLeft size={15} />
        ZamZam Auto Parts
      </Link>
    </div>
  )
}

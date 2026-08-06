import { MapPin, Phone, User } from 'lucide-react'
import type { Customer } from '../types/db'
import styles from './CustomerCard.module.css'

interface CustomerCardProps {
  customer: Customer
}

export function CustomerCard({ customer }: CustomerCardProps) {
  const location = [customer.city, customer.state].filter(Boolean).join(', ')

  return (
    <article className={styles.row}>
      <div className={styles.avatar} aria-hidden="true">
        <User size={16} strokeWidth={2} />
      </div>

      <div className={styles.body}>
        <h3 className={styles.name}>{customer.name}</h3>

        <div className={styles.meta}>
          {customer.mobile && (
            <a href={`tel:${customer.mobile}`} className={styles.mobile}>
              <Phone size={13} />
              {customer.mobile}
            </a>
          )}
          {location && (
            <span className={styles.location}>
              <MapPin size={13} />
              {location}
            </span>
          )}
        </div>

        {customer.address && <p className={styles.address}>{customer.address}</p>}
      </div>
    </article>
  )
}

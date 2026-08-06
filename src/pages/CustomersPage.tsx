import { Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ChunkedGrid } from '../components/ChunkedGrid'
import { CustomerCard } from '../components/CustomerCard'
import { SearchBar } from '../components/SearchBar'
import { useCustomers } from '../hooks/useCustomers'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import type { Customer } from '../types/db'
import styles from './CustomersPage.module.css'

function matchesCustomerSearch(customer: Customer, query: string): boolean {
  const haystack = [customer.name, customer.mobile, customer.city, customer.state, customer.address]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  return haystack.includes(query)
}

export function CustomersPage() {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)

  const customersQuery = useCustomers()

  const filteredCustomers = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    const items = customersQuery.data ?? []
    if (!query) return items
    return items.filter((customer) => matchesCustomerSearch(customer, query))
  }, [customersQuery.data, debouncedSearch])

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Customers</h1>
        <p className={styles.subtitle}>{customersQuery.data?.length ?? 0} customers on record.</p>
      </div>

      <div className={styles.controls}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search name, mobile, city…" />
      </div>

      {customersQuery.isLoading && <p className={styles.status}>Loading customers…</p>}
      {customersQuery.isError && <p className={styles.statusError}>Couldn't load customers. Try refreshing.</p>}
      {customersQuery.isSuccess && filteredCustomers.length === 0 && (
        <div className={styles.empty}>
          <Users size={32} strokeWidth={1.5} className={styles.emptyIcon} />
          <p>
            {debouncedSearch
              ? 'No customers match your search.'
              : 'No customers yet. They’ll show up here once a sale records one.'}
          </p>
        </div>
      )}
      {customersQuery.isSuccess && filteredCustomers.length > 0 && (
        <ChunkedGrid
          items={filteredCustomers}
          keyFor={(customer) => customer.id}
          resetKey={debouncedSearch}
          emptyMessage="No customers match your search."
          layout="list"
          renderItem={(customer) => <CustomerCard customer={customer} />}
        />
      )}
    </div>
  )
}

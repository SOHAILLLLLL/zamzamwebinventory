import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { CustomerOutstanding, SaleBalance } from '../types/db'

// Read-only hooks over the SQL ledger views (mobile repo migration 006). These views are the
// single source of truth for who owes what: FIFO allocation of recorded `payment` rows against
// a customer's sales, oldest first. Nothing in this file writes to the database.

const FETCH_CAP = 5000

// PostgREST serializes `numeric` as a JSON number today, but coerce defensively so a driver or
// config change that returns strings can never turn `+` into string concatenation.
function num(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function useCustomerOutstanding() {
  return useQuery({
    queryKey: ['ledger', 'customer-outstanding'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customer_outstanding')
        .select('*')
        .gt('total_outstanding', 0)
        .order('total_outstanding', { ascending: false })
        .limit(FETCH_CAP)

      if (error) throw error
      return (data ?? []).map(
        (row): CustomerOutstanding => ({
          customer_id: row.customer_id,
          name: row.name,
          total_outstanding: num(row.total_outstanding),
          bucket_0_30: num(row.bucket_0_30),
          bucket_31_60: num(row.bucket_31_60),
          bucket_61_90: num(row.bucket_61_90),
          bucket_90_plus: num(row.bucket_90_plus),
          oldest_open_days: row.oldest_open_days == null ? null : num(row.oldest_open_days),
        }),
      )
    },
    staleTime: 15_000,
  })
}

export function useSaleBalances() {
  return useQuery({
    queryKey: ['ledger', 'sale-balances'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sale_balances')
        .select('*')
        .order('sale_date', { ascending: false })
        .limit(FETCH_CAP)

      if (error) throw error
      return (data ?? []).map(
        (row): SaleBalance => ({
          sale_id: row.sale_id,
          customer_id: row.customer_id,
          sale_date: row.sale_date,
          total_amount: num(row.total_amount),
          allocated_paid: num(row.allocated_paid),
          outstanding: num(row.outstanding),
          status: row.status,
          age_days: num(row.age_days),
        }),
      )
    },
    staleTime: 15_000,
  })
}

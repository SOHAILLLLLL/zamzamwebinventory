import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { PublicItemView } from '../types/db'

// Powers the unauthenticated /items/:sku QR-scan page. Queries the column-whitelisted
// public_item_lookup view (not inventory_item directly) -- see
// supabase/migrations/20260728120000_public_item_view.sql for exactly which columns
// are safe to expose to anon. Never widen this to select('*') from inventory_item;
// that would defeat the whole point of the view.
export function usePublicItemBySku(sku: string | undefined) {
  return useQuery({
    queryKey: ['public-item', sku],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('public_item_lookup')
        .select('*')
        .eq('sku', sku as string)
        .maybeSingle()

      if (error) throw error
      return data as PublicItemView | null
    },
    enabled: !!sku,
    staleTime: 30_000,
  })
}

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

export interface UpdateCustomerMobileInput {
  id: string
  mobile: string
}

export function useUpdateCustomerMobile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, mobile }: UpdateCustomerMobileInput) => {
      const { error } = await supabase.from('customer').update({ mobile }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.invalidateQueries({ queryKey: ['sales'] })
    },
  })
}

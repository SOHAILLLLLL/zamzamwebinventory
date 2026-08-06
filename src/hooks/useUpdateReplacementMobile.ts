import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

export interface UpdateReplacementMobileInput {
  id: string
  mobile: string
}

export function useUpdateReplacementMobile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, mobile }: UpdateReplacementMobileInput) => {
      const { error } = await supabase.from('replacement').update({ customer_mobile: mobile }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['replacements'] })
    },
  })
}

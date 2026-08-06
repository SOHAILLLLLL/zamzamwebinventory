import { MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { Modal } from './Modal'
import styles from './WhatsAppNumberModal.module.css'

interface WhatsAppNumberModalProps {
  customerName: string
  onSubmit: (mobile: string) => void
  onClose: () => void
}

export function WhatsAppNumberModal({ customerName, onSubmit, onClose }: WhatsAppNumberModalProps) {
  const [mobile, setMobile] = useState('')
  const canSubmit = mobile.replace(/\D/g, '').length >= 10

  function handleSubmit() {
    if (!canSubmit) return
    onSubmit(mobile.trim())
  }

  return (
    <Modal title="Add WhatsApp number" onClose={onClose}>
      <p className={styles.hint}>
        <strong>{customerName}</strong> ke liye koi mobile number saved nahi hai. Message bhejne ke liye number daaliye.
      </p>

      <label className={styles.field}>
        <span>
          Mobile number <span className={styles.required}>*</span>
        </span>
        <input
          type="tel"
          value={mobile}
          onChange={(event) => setMobile(event.target.value)}
          placeholder="e.g. 98765 43210"
          autoFocus
        />
      </label>

      <div className={styles.actions}>
        <button type="button" className={styles.cancelButton} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className={styles.submitButton} onClick={handleSubmit} disabled={!canSubmit}>
          <MessageCircle size={15} />
          Send message
        </button>
      </div>
    </Modal>
  )
}

import { HandCoins, PackageSearch, Receipt, RefreshCw, Users } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import styles from './BottomNav.module.css'

const tabs = [
  { to: '/', label: 'Inventory', icon: PackageSearch, end: true },
  { to: '/sales', label: 'Sales', icon: Receipt, end: false },
  { to: '/dues', label: 'Dues', icon: HandCoins, end: false },
  { to: '/replacements', label: 'Replacements', icon: RefreshCw, end: false },
  { to: '/customers', label: 'Customers', icon: Users, end: false },
]

export function BottomNav() {
  return (
    <nav className={styles.nav} aria-label="Primary">
      {tabs.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}
        >
          <Icon size={20} strokeWidth={2} />
          <span className={styles.label}>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

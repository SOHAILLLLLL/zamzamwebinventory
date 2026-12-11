import { HandCoins, LogOut, PackageSearch, Receipt, RefreshCw, Users } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import styles from './Navbar.module.css'

const links = [
  { to: '/', label: 'Inventory', icon: PackageSearch, end: true },
  { to: '/sales', label: 'Sales', icon: Receipt, end: false },
  { to: '/dues', label: 'Dues', icon: HandCoins, end: false },
  { to: '/replacements', label: 'Replacements', icon: RefreshCw, end: false },
  { to: '/customers', label: 'Customers', icon: Users, end: false },
]

export function Navbar() {
  const { signOut } = useAuth()

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <span className={styles.brand}>
          <span className={styles.logoWrap}>
            <img src="/zamzam.png" alt="ZamZam Auto Parts" className={styles.logo} />
          </span>
        </span>

        <div className={styles.actions}>
          <nav className={styles.desktopNav}>
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `${styles.link} ${isActive ? styles.linkActive : ''}`}
              >
                <Icon size={16} />
                {label}
              </NavLink>
            ))}
          </nav>

          <button type="button" className={styles.signOut} onClick={() => void signOut()}>
            <LogOut size={16} />
            <span className={styles.signOutLabel}>Sign out</span>
          </button>
        </div>
      </div>
    </header>
  )
}

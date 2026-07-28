import { matchPath, Route, Routes, useLocation } from 'react-router-dom'
import { CarUploadStatusBar } from './components/CarUploadStatusBar'
import { Navbar } from './components/Navbar'
import { useAuth } from './hooks/useAuth'
import { CarDetailPage } from './pages/CarDetailPage'
import { InventoryPage } from './pages/InventoryPage'
import { ItemDetailPage } from './pages/ItemDetailPage'
import { LoginPage } from './pages/LoginPage'
import { PublicItemPage } from './pages/PublicItemPage'
import { ReplacementsPage } from './pages/ReplacementsPage'
import { SalesPage } from './pages/SalesPage'

// The only route that must render without a session — QR stickers on physical
// inventory link here, and must work for a logged-out staff tab or a customer's phone.
// Every other path stays behind the LoginPage wall exactly as before.
const PUBLIC_ROUTE_PATTERN = '/items/:sku'

function App() {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) return null

  if (!session) {
    if (matchPath(PUBLIC_ROUTE_PATTERN, location.pathname)) {
      return (
        <Routes>
          <Route path={PUBLIC_ROUTE_PATTERN} element={<PublicItemPage />} />
        </Routes>
      )
    }
    return <LoginPage />
  }

  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<InventoryPage />} />
          <Route path="/items/:sku" element={<ItemDetailPage />} />
          <Route path="/cars/:id" element={<CarDetailPage />} />
          <Route path="/sales" element={<SalesPage />} />
          <Route path="/replacements" element={<ReplacementsPage />} />
        </Routes>
      </main>
      <CarUploadStatusBar />
    </>
  )
}

export default App

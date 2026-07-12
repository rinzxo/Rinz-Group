import { AnimatePresence, motion } from 'framer-motion'
import { Outlet, useLocation } from 'react-router-dom'
import { MainSiteNavbar } from './MainSiteNavbar'
import { MainSiteFooter } from './MainSiteFooter'

import type { LogoLibraryItem, CompanyProfile } from '../types/portfolio'

export function MainSiteLayout({ logoLibrary, company }: { logoLibrary?: LogoLibraryItem[], company?: CompanyProfile }) {
  const location = useLocation()
  
  const mainLogo = logoLibrary && logoLibrary.length > 0 ? logoLibrary[0].public_id : undefined

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none fixed inset-0 grid-glow opacity-30" />
      <MainSiteNavbar logoPublicId={mainLogo} companyName={company?.name} />
      <div className="flex min-h-screen flex-col">
        <div className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
        <MainSiteFooter />
      </div>
    </div>
  )
}

import { lazy, Suspense, useEffect } from 'react'
import { Closing } from './components/sections/Closing'
import { Demo } from './components/sections/Demo'
import { HandOff } from './components/sections/HandOff'
import { Header } from './components/sections/Header'
import { Hero } from './components/sections/Hero'
import { ReviewVideo } from './components/sections/ReviewVideo'
import { useQueryState } from './hooks/use-query-state'

const PipeViewer = lazy(() => import('./components/viewer/PipeViewer'))

/** Where the visitor was on the landing page when the demo opened. */
let landingScroll = 0

function Landing() {
  // The sections render after load, so the browser cannot jump to a deep link on its own.
  useEffect(() => {
    const target = window.location.hash ? document.querySelector(window.location.hash) : null
    if (target) target.scrollIntoView({ behavior: 'instant' })
    else window.scrollTo({ top: landingScroll, behavior: 'instant' })

    const remember = () => {
      landingScroll = window.scrollY
    }
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [])

  return (
    <>
      <Header />
      <main id="main">
        <Hero />
        <HandOff />
        <Demo />
        <ReviewVideo />
      </main>
      <Closing />
    </>
  )
}

export default function App() {
  const [demo] = useQueryState('demo')
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to Content
      </a>
      {demo === null ? (
        <Landing />
      ) : (
        <Suspense
          fallback={
            <p className="page-loading" role="status">
              Loading demo model…
            </p>
          }
        >
          <PipeViewer view={demo} />
        </Suspense>
      )}
    </>
  )
}

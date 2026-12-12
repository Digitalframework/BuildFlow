import type { ReactNode } from 'react'
import { followInPage } from '@/hooks/use-query-state'
import { Button as AnimateButton } from '@/components/animate-ui/primitives/buttons/button'

/** A real link, animated with the Animate UI button primitive. */
export function Cta({ href, kind = 'solid', children }: { href: string; kind?: 'solid' | 'line' | 'invert'; children: ReactNode }) {
  return (
    <AnimateButton asChild hoverScale={1.02} tapScale={0.98}>
      <a href={href} onClick={href.startsWith('?') ? followInPage : undefined} className={`cta cta-${kind}`}>
        {children}
      </a>
    </AnimateButton>
  )
}

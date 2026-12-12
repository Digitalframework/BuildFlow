import { MenuOutlined } from '@ant-design/icons'
import { Button, Drawer } from 'antd'
import { useState } from 'react'
import { followInPage } from '@/hooks/use-query-state'
import { site } from '@/config/site'

const links = [
  { href: '#handoff', label: 'What You Hand Off' },
  { href: '?demo=outside', label: 'Demo Model' },
  { href: '#rules', label: 'Rule Check' },
  { href: '#review', label: 'Review by Hand' },
]

export function Header() {
  const [open, setOpen] = useState(false)
  return (
    <header className="site-header">
      <a href="#main" className="wordmark" translate="no">
        {site.name}
      </a>
      <nav aria-label="Main" className="nav-desktop">
        {links.map((l) => (
          <a key={l.href} href={l.href} onClick={l.href.startsWith('?') ? followInPage : undefined}>
            {l.label}
          </a>
        ))}
      </nav>
      <div className="nav-mobile">
        <Button type="text" aria-label="Open Menu" icon={<MenuOutlined aria-hidden />} onClick={() => setOpen(true)} />
      </div>
      <Drawer title="Menu" open={open} onClose={() => setOpen(false)} size={300} styles={{ body: { overscrollBehavior: 'contain' } }}>
        <nav aria-label="Mobile" className="drawer-nav">
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={(e) => {
                setOpen(false)
                if (l.href.startsWith('?')) followInPage(e)
              }}>
              {l.label}
            </a>
          ))}
        </nav>
      </Drawer>
    </header>
  )
}

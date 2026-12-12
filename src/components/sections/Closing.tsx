import { site } from '@/config/site'
import { Cta } from '../Cta'

export function Closing() {
  return (
    <footer className="closing">
      <h2>Spend the Day on Engineering</h2>
      <Cta href="?demo=outside" kind="invert">
        Open Demo Model
      </Cta>
      <div className="foot">
        <span translate="no">{site.name}</span>
        {site.contactEmail && <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>}
        <span>Demo values follow the German model building code. Your state code applies to real projects.</span>
      </div>
    </footer>
  )
}

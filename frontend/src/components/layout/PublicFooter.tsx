import brandLogo from '@/assets/brand/AI Learning Book Logo.png'
import { Logo } from '@/components/ui/logo'
import { usePublicSettings } from '@/features/platform/api'
import { Link } from '@/lib/router'

import './public-footer.css'

type FooterLink = { label: string; to: string }
const YEAR = new Date().getFullYear()

function footerColumns(contact: string, platform: string, shop: boolean) {
  const mail = (subject: string) => (contact ? `mailto:${contact}?subject=${encodeURIComponent(subject)}` : '')
  const keep = (links: FooterLink[]) => links.filter((link) => link.to && (shop || !['/plans', '/teach'].includes(link.to)))
  return [
    { title: 'Learn', links: keep([{ label: 'Browse courses', to: '/courses' }, { label: 'Plans and pricing', to: '/plans' }, { label: 'Verify a certificate', to: '/verify' }]) },
    { title: 'Business', links: keep([{ label: 'Training for teams', to: shop ? '/plans#teams' : '/business/marketplace' }, { label: 'Book a demo', to: mail(`${platform} demo`) }]) },
    { title: platform, links: keep([{ label: `Teach on ${platform}`, to: '/teach' }, { label: 'Help centre', to: '/help' }, { label: 'Help and support', to: '/support' }, { label: 'Contact us', to: mail('Hello') }]) },
    { title: 'Legal', links: [{ label: 'Privacy policy', to: '/privacy' }, { label: 'Terms of use', to: '/terms' }, { label: 'Cookies', to: '/privacy#cookies' }] },
  ]
}

export function PublicFooter({ shop, reserveBottomNav }: { shop: boolean; reserveBottomNav: boolean }) {
  const { settings } = usePublicSettings()
  const platform = settings['general.platform_name'] || 'Learnova'
  const columns = footerColumns(settings['general.contact_email'], platform, shop)

  return (
    <footer className="public-footer" data-bottom-nav={reserveBottomNav}>
      <img
        className="public-footer__background"
        src="/images/footer-study-background.webp"
        alt=""
        width="2048"
        height="683"
        loading="lazy"
        decoding="async"
      />

      <div className="public-footer__inner">
        <div className="public-footer__main">
          <div className="public-footer__intro">
            <Link to="/" className="public-footer__brand" aria-label={`${platform} home`}>
              <Logo src={brandLogo} className="public-footer__logo" />
              <span>{platform}</span>
            </Link>
            <p>Courses from expert instructors, and compliance training your whole team can keep up with.</p>
          </div>

          <nav className="public-footer__navigation" aria-label="Footer">
            {columns.map(({ title, links }) => (
              <div className="public-footer__column" key={title}>
                <h2>{title}</h2>
                <ul>
                  {links.map(({ label, to }) => (
                    <li key={label}>
                      {to.startsWith('mailto:') ? <a href={to}>{label}</a> : <Link to={to}>{label}</Link>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

        </div>

        <div className="public-footer__copyright">
          <p>© {YEAR} {platform}. All rights reserved.</p>
        </div>
      </div>

    </footer>
  )
}

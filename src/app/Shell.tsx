// The frame: a sidebar you navigate from, the active screen, and the detail panel that slides in over
// both. On a narrow screen the sidebar becomes a drawer behind a menu button.
import { useEffect, useState, type ComponentType } from 'react'
import clsx from 'clsx'
import { SCREENS, type ScreenId } from './screens'
import { useNavigation } from './navigation'
import { useData } from './state'
import { Assumptions } from '../components/Assumptions'
import { EntityPanelHost } from '../components/EntityPanel'
import { IconBox, IconClose, IconDoc, IconFlask, IconGauge, IconGithub, IconHelp, IconLogo, IconMenu, IconSend, IconUsers } from './icons'
import { OverviewScreen } from '../screens/Overview'
import { ProvidersScreen } from '../screens/Providers'
import { ClientsScreen } from '../screens/Clients'
import { WhatIfScreen } from '../screens/WhatIf'
import { SourcesScreen } from '../screens/Sources'
import { ReportScreen } from '../screens/Report'
import { AboutScreen } from '../screens/About'

const COMPONENTS: Record<ScreenId, ComponentType> = {
  overview: OverviewScreen, providers: ProvidersScreen, clients: ClientsScreen,
  whatif: WhatIfScreen, sources: SourcesScreen, report: ReportScreen, about: AboutScreen,
}

const ICONS: Record<ScreenId, typeof IconGauge> = {
  overview: IconGauge, providers: IconUsers, clients: IconBox,
  whatif: IconFlask, sources: IconDoc, report: IconSend, about: IconHelp,
}

export function Shell() {
  const nav = useNavigation()
  const { dataset } = useData()
  const [menu, setMenu] = useState(false)
  const Active = COMPONENTS[nav.screen]
  useEffect(() => { setMenu(false) }, [nav.screen, nav.param])
  const repo = dataset.network.repo

  const link = (id: ScreenId) => {
    const Icon = ICONS[id]
    const def = SCREENS.find((s) => s.id === id)!
    return (
      <a key={id} href={'#' + id} aria-current={nav.screen === id ? 'page' : undefined}
        onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); nav.go(id) } }} title={def.blurb}>
        <Icon />{def.title}
      </a>
    )
  }

  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      {menu && <div className="scrim" onClick={() => setMenu(false)} aria-hidden="true" style={{ zIndex: 79 }} />}
      <aside className={clsx('sidebar', menu && 'open')}>
        <a className="brand" href="#overview" onClick={(e) => { e.preventDefault(); nav.go('overview') }}>
          <IconLogo className="logo" />
          <span><b>Client Diversity</b><span>Ethereum validators</span></span>
        </a>
        <nav className="nav" aria-label="Sections">
          {SCREENS.filter((s) => s.group === 'main').map((s) => link(s.id))}
          <div className="nav-label">More</div>
          {SCREENS.filter((s) => s.group === 'more').map((s) => link(s.id))}
        </nav>
        {nav.screen !== 'overview' && <Assumptions />}
        <div className="side-foot">
          {repo && <a className="btn block" href={repo} target="_blank" rel="noopener noreferrer"><IconGithub />Open on GitHub</a>}
          <p className="snapshot">
            Stake shares from {dataset.network.source.split('·')[0].trim()}, {dataset.network.snapshot}.
            {' '}Open data, open method — corrections welcome.
          </p>
        </div>
      </aside>
      <main id="main" className="main">
        <button type="button" className="menu-btn" onClick={() => setMenu(true)} aria-expanded={menu}>
          {menu ? <IconClose /> : <IconMenu />}Menu
        </button>
        <Active />
      </main>
      <EntityPanelHost />
    </div>
  )
}

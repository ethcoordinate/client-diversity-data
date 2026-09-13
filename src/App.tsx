import { loadDataset } from './data/load'
import { StateProvider } from './app/state'
import { NavigationProvider } from './app/navigation'
import { EntityPanelProvider } from './components/EntityPanel'
import { Shell } from './app/Shell'

const loaded = loadDataset()

export default function App() {
  if (!loaded.dataset) {
    return (
      <div className="fatal">
        <h1>The dataset did not load</h1>
        <p className="muted" style={{ margin: '8px 0 12px' }}>These files under <code>data/</code> need fixing. <code>npm test</code> reports the same list.</p>
        <pre>{loaded.errors.join('\n')}</pre>
      </div>
    )
  }
  return (
    <StateProvider dataset={loaded.dataset}>
      <NavigationProvider>
        <EntityPanelProvider>
          <Shell />
        </EntityPanelProvider>
      </NavigationProvider>
    </StateProvider>
  )
}

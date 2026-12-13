import { useState } from 'react'
import BookView from './components/BookView.jsx'
import SearchView from './components/SearchView.jsx'
import PresetView from './preset/PresetView.jsx'
import FoldersView from './folders/FoldersView.jsx'
import NotesView from './notes/NotesView.jsx'
import TreasuryView from './treasury/TreasuryView.jsx'
import { UiProvider } from './components/ToastContext.jsx'

const TABS = [
  { id: 'book', icon: '⚖', label: 'Code pénal' },
  { id: 'search', icon: '🔎', label: 'Recherche' },
  { id: 'preset', icon: '📜', label: 'Documents' },
  { id: 'folders', icon: '📁', label: 'Dossiers' },
  { id: 'treasury', icon: '🪙', label: 'Trésorerie' },
  { id: 'notes', icon: '📌', label: 'Post-it' },
]

export default function App() {
  const [tab, setTab] = useState('book')

  return (
    <UiProvider>
      <div className="app">
        <header className="app-header">
          <div className="brand">
            <img
              className="brand-logo"
              src="/asset-balance-justice.png"
              alt="Balance de la Justice"
              draggable={false}
            />
            <h1>Code pénal d'Elyndra</h1>
          </div>
          <nav className="tabs">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={tab === t.id ? 'tab active' : 'tab'}
                onClick={() => setTab(t.id)}
              >
                <span className="tab-icon" aria-hidden="true">
                  {t.icon}
                </span>
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
        </header>

        <main className="app-main">
          {tab === 'book' ? (
            <BookView />
          ) : tab === 'search' ? (
            <SearchView />
          ) : tab === 'preset' ? (
            <PresetView />
          ) : tab === 'folders' ? (
            <FoldersView />
          ) : tab === 'treasury' ? (
            <TreasuryView />
          ) : (
            <NotesView />
          )}
        </main>
      </div>
    </UiProvider>
  )
}

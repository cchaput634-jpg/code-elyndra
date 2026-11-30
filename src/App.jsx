import { useState } from 'react'
import BookView from './components/BookView.jsx'
import SearchView from './components/SearchView.jsx'
import PresetView from './preset/PresetView.jsx'
import FoldersView from './folders/FoldersView.jsx'
import NotesView from './notes/NotesView.jsx'

export default function App() {
  const [tab, setTab] = useState('book')

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="sigil">❖</span>
          <h1>Code pénal d'Elyndra</h1>
        </div>
        <nav className="tabs">
          <button
            className={tab === 'book' ? 'tab active' : 'tab'}
            onClick={() => setTab('book')}
          >
            Code pénal
          </button>
          <button
            className={tab === 'search' ? 'tab active' : 'tab'}
            onClick={() => setTab('search')}
          >
            Recherche
          </button>
          <button
            className={tab === 'preset' ? 'tab active' : 'tab'}
            onClick={() => setTab('preset')}
          >
            Documents
          </button>
          <button
            className={tab === 'folders' ? 'tab active' : 'tab'}
            onClick={() => setTab('folders')}
          >
            Dossiers
          </button>
          <button
            className={tab === 'notes' ? 'tab active' : 'tab'}
            onClick={() => setTab('notes')}
          >
            Post-it
          </button>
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
        ) : (
          <NotesView />
        )}
      </main>
    </div>
  )
}

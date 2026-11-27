import { useEffect, useReducer, useCallback, useRef, useState } from 'react';
import type { AppState, AppAction, ServiceTag, UnitType } from './types';
import { fetchUnits, fetchMeta, filterAndSort, ApiError, type DataMeta } from './services/api';
import Header from './components/Header';
import Footer from './components/Footer';
import SearchHero from './components/SearchHero';
import ResultsView from './components/ResultsView';
import UnitDetails from './components/UnitDetails';
import SamuAlert from './components/SamuAlert';
import AccessibilityPanel from './components/AccessibilityPanel';
import { AboutPage, PrivacyPage } from './components/StaticPages';

// Navegação privada/armazenamento bloqueado lança exceção: sem isso o site abriria em branco.
const store = {
  get(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key: string, value: string): void {
    try { localStorage.setItem(key, value); } catch { /* sem armazenamento: só não lembra a preferência */ }
  },
};

const initialState: AppState = {
  searchTerm: '',
  selectedServices: [],
  selectedUnitType: '',
  childMode: false,
  userLocation: null,
  units: [],
  filteredUnits: [],
  selectedUnit: null,
  theme: (store.get('vemsus-theme') as 'light' | 'dark') || 'light',
  view: 'home',
  loading: true,
  error: null,
  accessibilitySettings: {
    fontSize: (store.get('vemsus-fontsize') as AppState['accessibilitySettings']['fontSize']) || 'normal',
    highContrast: store.get('vemsus-highcontrast') === 'true',
    simplifiedUI: false,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  },
};

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_SEARCH': return { ...state, searchTerm: action.payload };
    case 'SET_SERVICES': return { ...state, selectedServices: action.payload };
    case 'TOGGLE_SERVICE': {
      const has = state.selectedServices.includes(action.payload);
      return { ...state, selectedServices: has ? state.selectedServices.filter(s => s !== action.payload) : [...state.selectedServices, action.payload] };
    }
    case 'SET_UNIT_TYPE': return { ...state, selectedUnitType: action.payload };
    case 'SET_CHILD_MODE': return { ...state, childMode: action.payload };
    case 'SET_LOCATION': return { ...state, userLocation: action.payload };
    case 'SET_UNITS': return { ...state, units: action.payload };
    case 'SET_FILTERED': return { ...state, filteredUnits: action.payload };
    case 'SELECT_UNIT': return { ...state, selectedUnit: action.payload, view: action.payload ? 'unit' : state.view };
    case 'SET_THEME': return { ...state, theme: action.payload };
    case 'SET_VIEW': return { ...state, view: action.payload, selectedUnit: null };
    case 'SET_LOADING': return { ...state, loading: action.payload };
    case 'SET_ERROR': return { ...state, error: action.payload };
    case 'SET_ACCESSIBILITY': return { ...state, accessibilitySettings: { ...state.accessibilitySettings, ...action.payload } };
    case 'SEARCH': {
      const filtered = filterAndSort(state.units, state.searchTerm, state.selectedServices, state.selectedUnitType, state.childMode, state.userLocation);
      return { ...state, filteredUnits: filtered, view: 'results' };
    }
    default: return state;
  }
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [meta, setMeta] = useState<DataMeta | null>(null);
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Carrega as unidades (e a data da base) ao abrir e quando o usuário pede "Tentar novamente".
  const loadData = useCallback(() => {
    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({ type: 'SET_LOADING', payload: true });
    fetchUnits()
      .then((units) => dispatch({ type: 'SET_UNITS', payload: units }))
      .catch((e: unknown) => dispatch({
        type: 'SET_ERROR',
        payload: e instanceof ApiError && e.message ? e.message : 'Os dados oficiais estão temporariamente indisponíveis.',
      }))
      .finally(() => dispatch({ type: 'SET_LOADING', payload: false }));
    fetchMeta().then(setMeta).catch(() => setMeta(null)); // sem metadados a tela só omite a data
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Apply theme
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', state.theme === 'dark');
    store.set('vemsus-theme', state.theme);
  }, [state.theme]);

  // Apply accessibility settings
  useEffect(() => {
    const root = document.documentElement;
    const sizes = { normal: '16px', large: '19px', xlarge: '22px' };
    root.style.fontSize = sizes[state.accessibilitySettings.fontSize];
    root.classList.toggle('high-contrast', state.accessibilitySettings.highContrast);
    store.set('vemsus-fontsize', state.accessibilitySettings.fontSize);
    store.set('vemsus-highcontrast', String(state.accessibilitySettings.highContrast));
  }, [state.accessibilitySettings]);

  const handleSearch = useCallback((term: string) => {
    dispatch({ type: 'SET_SEARCH', payload: term });
    clearTimeout(searchDebounce.current);
    searchDebounce.current = setTimeout(() => {
      if (term.trim()) {
        const filtered = filterAndSort(state.units, term, state.selectedServices, state.selectedUnitType, state.childMode, state.userLocation);
        dispatch({ type: 'SET_FILTERED', payload: filtered });
      }
    }, 300);
  }, [state.units, state.selectedServices, state.selectedUnitType, state.childMode, state.userLocation]);

  const handleSubmit = useCallback(() => {
    dispatch({ type: 'SEARCH' });
  }, []);

  const handleTagClick = useCallback((tag: ServiceTag) => {
    dispatch({ type: 'SET_SEARCH', payload: tag });
    const filtered = filterAndSort(state.units, tag, [], '', state.childMode, state.userLocation);
    dispatch({ type: 'SET_FILTERED', payload: filtered });
    dispatch({ type: 'SET_VIEW', payload: 'results' });
  }, [state.units, state.childMode, state.userLocation]);

  const handleRequestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setNotice('Seu navegador não oferece localização. Pesquise por bairro ou endereço.');
      return;
    }
    setNotice(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // A posição fica só neste aparelho: a distância é calculada aqui, nada é enviado ao servidor.
        dispatch({ type: 'SET_LOCATION', payload: { lat: pos.coords.latitude, lng: pos.coords.longitude } });
        setLocating(false);
        dispatch({ type: 'SEARCH' });
      },
      () => {
        setLocating(false);
        setNotice('Não conseguimos acessar sua localização. Verifique a permissão do navegador ou pesquise por bairro ou endereço.');
      },
      { timeout: 15000, maximumAge: 60000 },
    );
  }, []);

  const handleToggleService = useCallback((s: ServiceTag) => {
    dispatch({ type: 'TOGGLE_SERVICE', payload: s });
    setTimeout(() => dispatch({ type: 'SEARCH' }), 0);
  }, []);

  const handleSetUnitType = useCallback((t: UnitType | '') => {
    dispatch({ type: 'SET_UNIT_TYPE', payload: t });
    setTimeout(() => dispatch({ type: 'SEARCH' }), 0);
  }, []);

  const handleClearFilters = useCallback(() => {
    dispatch({ type: 'SET_SERVICES', payload: [] });
    dispatch({ type: 'SET_UNIT_TYPE', payload: '' });
    setTimeout(() => dispatch({ type: 'SEARCH' }), 0);
  }, []);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--background)',
        color: 'var(--foreground)',
      }}
      className={state.accessibilitySettings.simplifiedUI ? 'simplified' : ''}
    >
      <Header
        theme={state.theme}
        onToggleTheme={() => dispatch({ type: 'SET_THEME', payload: state.theme === 'dark' ? 'light' : 'dark' })}
        onNavigate={(view) => dispatch({ type: 'SET_VIEW', payload: view })}
        currentView={state.view}
        onToggleAccessibility={() => setA11yOpen(v => !v)}
      />

      {a11yOpen && (
        <AccessibilityPanel
          settings={state.accessibilitySettings}
          onUpdate={(s) => dispatch({ type: 'SET_ACCESSIBILITY', payload: s })}
          onClose={() => setA11yOpen(false)}
        />
      )}

      <div style={{ flex: 1 }}>
        {/* Home */}
        {state.view === 'home' && (
          <>
            {/* SAMU prominent banner */}
            <div style={{ background: '#C62828', color: 'white', padding: '10px 24px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>🚑 Emergência? Ligue</span>
              <a href="tel:192" style={{ fontSize: 20, fontWeight: 700, color: 'white', textDecoration: 'none', letterSpacing: '0.05em' }}>192</a>
              <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.8)' }}>— SAMU</span>
              <button
                onClick={() => dispatch({ type: 'SET_VIEW', payload: 'samu' })}
                style={{ marginLeft: 8, fontSize: 12, color: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,255,255,0.5)', background: 'transparent', padding: '2px 10px', cursor: 'pointer', fontWeight: 600 }}
                aria-label="Saiba mais sobre o SAMU"
              >
                Saiba mais
              </button>
            </div>

            {notice && <Notice text={notice} onClose={() => setNotice(null)} />}
            {state.error && <DataError message={state.error} onRetry={loadData} />}

            <SearchHero
              searchTerm={state.searchTerm}
              onSearch={handleSearch}
              onSubmit={handleSubmit}
              childMode={state.childMode}
              onChildMode={(v) => dispatch({ type: 'SET_CHILD_MODE', payload: v })}
              onRequestLocation={handleRequestLocation}
              locating={locating}
            />

            {/* How it works — simplified Bauhaus flow */}
            {!state.accessibilitySettings.simplifiedUI && (
              <section aria-labelledby="how-heading" style={{ padding: '48px 0', background: 'var(--background)' }}>
                <div className="max-w-5xl mx-auto px-4">
                  <h2 id="how-heading" style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)', marginBottom: 32, textAlign: 'center' }}>
                    Como funciona
                  </h2>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 0 }}>
                    {[
                      { n: '01', label: 'O que você precisa?' },
                      { n: '02', label: 'Sua localização' },
                      { n: '03', label: 'Unidades compatíveis' },
                      { n: '04', label: 'Mapa + distância' },
                      { n: '05', label: 'Carteira de serviços' },
                      { n: '06', label: 'Como chegar' },
                    ].map(({ n, label }, i) => (
                      <div
                        key={n}
                        style={{
                          padding: '20px 16px',
                          borderLeft: i > 0 ? '1px solid var(--border)' : '4px solid var(--primary)',
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, color: 'var(--primary)', marginBottom: 6 }}>{n}</div>
                        <div style={{ fontSize: 13, color: 'var(--foreground)', lineHeight: 1.4 }}>{label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Data notice */}
            <div style={{ borderTop: '1px solid var(--border)', padding: '12px 24px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--secondary)', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                Dados oficiais da Prefeitura do Recife
              </span>
              {meta?.lastSync && (
                <>
                  <span style={{ fontSize: 12, color: 'var(--border)', fontFamily: 'var(--font-mono)' }}>·</span>
                  <span style={{ fontSize: 12, color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                    Base consultada em {formatDate(meta.lastSync)}
                  </span>
                </>
              )}
            </div>
          </>
        )}

        {/* Results */}
        {state.view === 'results' && (
          <>
            {notice && <Notice text={notice} onClose={() => setNotice(null)} />}
            {state.error ? (
              <DataError message={state.error} onRetry={loadData} />
            ) : state.loading ? (
              <div style={{ padding: 48, textAlign: 'center', color: 'var(--muted-foreground)' }}>
                <div style={{ fontSize: 32, marginBottom: 16 }}>⏳</div>
                <p style={{ fontWeight: 600 }}>Buscando unidades próximas...</p>
              </div>
            ) : (
              <>
                {/* Compact search bar */}
                <div style={{ background: 'var(--secondary)', padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                  <div className="max-w-7xl mx-auto" style={{ display: 'flex', gap: 8 }}>
                    <div style={{ flex: 1, display: 'flex', border: '2px solid var(--primary)', background: 'var(--card)' }}>
                      <input
                        type="search"
                        value={state.searchTerm}
                        onChange={e => handleSearch(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleSubmit(); }}
                        placeholder="Refinar busca..."
                        aria-label="Refinar busca"
                        style={{ flex: 1, border: 'none', outline: 'none', padding: '8px 12px', fontSize: 15, background: 'transparent', color: 'var(--foreground)', fontFamily: 'var(--font-sans)' }}
                      />
                      <button
                        onClick={handleSubmit}
                        style={{ background: 'var(--primary)', color: 'white', padding: '0 16px', fontWeight: 700, fontSize: 14, border: 'none', cursor: 'pointer' }}
                      >
                        Buscar
                      </button>
                    </div>
                    <button
                      onClick={() => dispatch({ type: 'SET_VIEW', payload: 'home' })}
                      style={{ padding: '8px 14px', fontSize: 13, background: 'var(--card)', border: '1px solid var(--border)', cursor: 'pointer', color: 'var(--foreground)' }}
                    >
                      Nova busca
                    </button>
                  </div>
                </div>

                <ResultsView
                  units={state.filteredUnits}
                  searchTerm={state.searchTerm}
                  selectedServices={state.selectedServices}
                  onToggleService={handleToggleService}
                  selectedUnitType={state.selectedUnitType}
                  onSetUnitType={handleSetUnitType}
                  onClearFilters={handleClearFilters}
                  userLocation={state.userLocation}
                  onSelectUnit={(unit) => dispatch({ type: 'SELECT_UNIT', payload: unit })}
                  onTagClick={handleTagClick}
                />
              </>
            )}
          </>
        )}

        {/* Unit detail */}
        {state.view === 'unit' && state.selectedUnit && (
          <UnitDetails
            unit={state.selectedUnit}
            userLocation={state.userLocation}
            onBack={() => dispatch({ type: 'SET_VIEW', payload: 'results' })}
            onTagClick={handleTagClick}
          />
        )}

        {/* SAMU */}
        {state.view === 'samu' && (
          <SamuAlert onBack={() => dispatch({ type: 'SET_VIEW', payload: 'home' })} />
        )}

        {/* About */}
        {state.view === 'about' && (
          <AboutPage onBack={() => dispatch({ type: 'SET_VIEW', payload: 'home' })} />
        )}

        {/* Privacy */}
        {state.view === 'privacy' && (
          <PrivacyPage onBack={() => dispatch({ type: 'SET_VIEW', payload: 'home' })} />
        )}

      </div>

      <Footer meta={meta} onNavigate={(view) => dispatch({ type: 'SET_VIEW', payload: view })} />
    </div>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR');
}

function DataError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      style={{ margin: '24px auto', maxWidth: 720, padding: '16px 20px', background: 'var(--card)', border: '1px solid var(--border)', borderLeft: '4px solid #C62828' }}
    >
      <p style={{ fontWeight: 700, margin: '0 0 6px' }}>Não foi possível carregar as unidades</p>
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: '0 0 12px', lineHeight: 1.5 }}>
        {message} Em caso de urgência, ligue <a href="tel:192" style={{ fontWeight: 700, color: 'inherit' }}>192</a> (SAMU).
      </p>
      <button
        onClick={onRetry}
        style={{ background: 'var(--primary)', color: 'var(--primary-foreground)', border: 'none', padding: '8px 16px', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
      >
        Tentar novamente
      </button>
    </div>
  );
}

function Notice({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div
      role="status"
      style={{ padding: '10px 24px', background: 'var(--secondary)', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, fontSize: 14 }}
    >
      <span>{text}</span>
      <button onClick={onClose} aria-label="Fechar aviso" style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 18, lineHeight: 1, color: 'inherit' }}>×</button>
    </div>
  );
}

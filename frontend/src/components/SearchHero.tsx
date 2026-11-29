import { Search, MapPin, Loader2 } from 'lucide-react';
import { useState, useRef, useCallback } from 'react';
import type { ServiceTag } from '../types';

interface SearchHeroProps {
  searchTerm: string;
  onSearch: (term: string) => void;
  onSubmit: () => void;
  childMode: boolean;
  onChildMode: (v: boolean) => void;
  onRequestLocation: () => void;
  locating: boolean;
}

const QUICK_CATEGORIES: { label: string; emoji: string; tag: ServiceTag }[] = [
  { label: 'Vacinação', emoji: '💉', tag: 'Vacinação' },
  { label: 'Urgência', emoji: '🚑', tag: 'Urgência' },
  { label: 'Saúde Mental', emoji: '🧠', tag: 'Saúde Mental' },
  { label: 'Saúde Bucal', emoji: '🦷', tag: 'Saúde Bucal' },
  { label: 'Saúde da Criança', emoji: '👶', tag: 'Saúde da Criança' },
  { label: 'Saúde da Mulher', emoji: '🤰', tag: 'Saúde da Mulher' },
  { label: 'Medicamentos', emoji: '💊', tag: 'Farmácia' },
  { label: 'Atenção Básica', emoji: '🩺', tag: 'Atenção Básica' },
  { label: 'Exames', emoji: '🧪', tag: 'Exames' },
  { label: 'Especialidades', emoji: '🏥', tag: 'Especialidades' },
];

const EXAMPLES = ['vacinação', 'saúde mental', 'odontológico', 'pré-natal', 'urgência', 'curativo', 'farmácia', 'exame'];

export default function SearchHero({ searchTerm, onSearch, onSubmit, childMode, onChildMode, onRequestLocation, locating }: SearchHeroProps) {
  const [placeholder, _] = useState(EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleQuickTag = useCallback((tag: ServiceTag) => {
    onSearch(tag.toLowerCase());
    onSubmit();
  }, [onSearch, onSubmit]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') onSubmit();
  }, [onSubmit]);

  return (
    <section aria-labelledby="hero-heading" style={{ background: 'var(--secondary)', padding: '56px 0 40px' }}>
      <div className="max-w-3xl mx-auto px-4">
        {/* Heading */}
        <div className="mb-8">
          {childMode && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'var(--green-light)', color: 'var(--green-dark)', padding: '4px 12px', fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>
              👶 Busca para crianças ativada
            </div>
          )}
          <h1
            id="hero-heading"
            style={{ fontSize: 'clamp(28px, 5vw, 48px)', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.15, color: 'var(--foreground)' }}
          >
            Onde devo buscar<br />atendimento?
          </h1>
          <p style={{ marginTop: 12, fontSize: 17, color: 'var(--muted-foreground)', lineHeight: 1.5 }}>
            Encontre uma unidade do SUS no Recife de acordo com o serviço que você precisa.
          </p>
        </div>

        {/* Child mode toggle */}
        <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 14, color: 'var(--foreground)' }}>A busca é para uma criança?</span>
          <div style={{ display: 'flex', gap: 0 }}>
            {[false, true].map((val) => (
              <button
                key={String(val)}
                onClick={() => onChildMode(val)}
                style={{
                  padding: '4px 14px',
                  fontSize: 13,
                  fontWeight: childMode === val ? 700 : 400,
                  background: childMode === val ? 'var(--primary)' : 'var(--card)',
                  color: childMode === val ? 'var(--primary-foreground)' : 'var(--foreground)',
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
                aria-pressed={childMode === val}
              >
                {val ? 'Sim, é para uma criança' : 'Não'}
              </button>
            ))}
          </div>
        </div>

        {/* Search field */}
        <div style={{ position: 'relative', marginBottom: 16 }}>
          <label htmlFor="main-search" className="sr-only">O que você precisa?</label>
          <div style={{ display: 'flex', border: '2px solid var(--primary)', background: 'var(--card)' }}>
            <div style={{ padding: '0 16px', display: 'flex', alignItems: 'center', color: 'var(--muted-foreground)' }}>
              <Search size={20} aria-hidden />
            </div>
            <input
              id="main-search"
              ref={inputRef}
              type="search"
              value={searchTerm}
              onChange={e => onSearch(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Ex: ${placeholder}`}
              aria-label="Buscar serviço, sintoma ou palavra-chave"
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                padding: '14px 0',
                fontSize: 17,
                background: 'transparent',
                color: 'var(--foreground)',
                fontFamily: 'var(--font-sans)',
              }}
            />
            <button
              onClick={onSubmit}
              style={{ background: 'var(--primary)', color: 'white', padding: '0 24px', fontWeight: 700, fontSize: 15, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}
              aria-label="Buscar"
            >
              Buscar
            </button>
          </div>
        </div>

        {/* Location button */}
        <div style={{ marginBottom: 24 }}>
          <button
            onClick={onRequestLocation}
            disabled={locating}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              color: 'var(--primary)',
              fontWeight: 600,
              border: '1px solid var(--primary)',
              padding: '6px 14px',
              background: 'transparent',
              cursor: locating ? 'not-allowed' : 'pointer',
              opacity: locating ? 0.7 : 1,
            }}
            aria-label="Usar minha localização para encontrar unidades próximas"
          >
            {locating ? <Loader2 size={14} className="animate-spin" /> : <MapPin size={14} />}
            {locating ? 'Obtendo localização...' : 'Usar minha localização'}
          </button>
          <span style={{ fontSize: 12, color: 'var(--muted-foreground)', marginLeft: 10 }}>
            Usaremos sua localização apenas para encontrar unidades próximas.
          </span>
        </div>

        {/* Quick categories */}
        <div>
          <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--muted-foreground)', marginBottom: 10, fontFamily: 'var(--font-mono)' }}>
            Categorias rápidas
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {QUICK_CATEGORIES.map(({ label, emoji, tag }) => (
              <button
                key={tag}
                onClick={() => handleQuickTag(tag)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 14px',
                  fontSize: 13,
                  fontWeight: 500,
                  background: 'var(--card)',
                  color: 'var(--foreground)',
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--primary)'; (e.currentTarget as HTMLButtonElement).style.color = 'var(--primary)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border)'; (e.currentTarget as HTMLButtonElement).style.color = 'var(--foreground)'; }}
                aria-label={`Buscar por ${label}`}
              >
                <span aria-hidden>{emoji}</span> {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

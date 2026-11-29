import { Moon, Sun, Menu, X, Accessibility } from 'lucide-react';
import { useState } from 'react';
import type { AppState } from '../types';

interface HeaderProps {
  theme: AppState['theme'];
  onToggleTheme: () => void;
  onNavigate: (view: AppState['view']) => void;
  currentView: AppState['view'];
  onToggleAccessibility: () => void;
}

export default function Header({ theme, onToggleTheme, onNavigate, currentView, onToggleAccessibility }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      role="banner"
      style={{ borderBottom: '2px solid var(--primary)' }}
      className="bg-card sticky top-0 z-50"
    >
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-14">
        {/* Logo */}
        <button
          onClick={() => onNavigate('home')}
          aria-label="VemSUS — Ir para página inicial"
          className="flex items-center gap-3 group"
        >
          <div
            style={{ background: 'var(--primary)', width: 36, height: 36 }}
            className="flex items-center justify-center flex-shrink-0"
            aria-hidden
          >
            <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'white' }} />
          </div>
          <span
            style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 20, letterSpacing: '-0.02em', color: 'var(--foreground)' }}
          >
            VemSUS
          </span>
        </button>

        {/* Desktop Nav */}
        <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-6">
          {[
            { label: 'Início', view: 'home' as const },
            { label: 'SAMU 192', view: 'samu' as const },
            { label: 'Sobre', view: 'about' as const },
          ].map(({ label, view }) => (
            <button
              key={view}
              onClick={() => onNavigate(view)}
              style={{
                fontWeight: currentView === view ? 700 : 400,
                color: currentView === view ? 'var(--primary)' : 'var(--foreground)',
                fontSize: 14,
                borderBottom: currentView === view ? '2px solid var(--primary)' : '2px solid transparent',
                paddingBottom: 2,
              }}
              className="transition-colors hover:text-primary"
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleAccessibility}
            aria-label="Opções de acessibilidade"
            title="Acessibilidade"
            style={{ color: 'var(--muted-foreground)', padding: '6px' }}
            className="rounded-none hover:bg-secondary transition-colors"
          >
            <Accessibility size={18} />
          </button>
          <button
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
            style={{ color: 'var(--muted-foreground)', padding: '6px' }}
            className="rounded-none hover:bg-secondary transition-colors"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            className="md:hidden p-1.5 hover:bg-secondary transition-colors"
            onClick={() => setMobileOpen(v => !v)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            style={{ color: 'var(--foreground)' }}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      {mobileOpen && (
        <nav
          aria-label="Navegação mobile"
          style={{ borderTop: '1px solid var(--border)', background: 'var(--card)' }}
          className="md:hidden px-4 py-3 flex flex-col gap-3"
        >
          {[
            { label: 'Início', view: 'home' as const },
            { label: 'SAMU 192', view: 'samu' as const },
            { label: 'Sobre', view: 'about' as const },
            { label: 'Privacidade', view: 'privacy' as const },
          ].map(({ label, view }) => (
            <button
              key={view}
              onClick={() => { onNavigate(view); setMobileOpen(false); }}
              style={{ fontWeight: currentView === view ? 700 : 400, color: currentView === view ? 'var(--primary)' : 'var(--foreground)', textAlign: 'left', padding: '8px 0', fontSize: 15 }}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}

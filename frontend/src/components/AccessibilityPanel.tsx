import { X } from 'lucide-react';
import type { AppState } from '../types';

interface AccessibilityPanelProps {
  settings: AppState['accessibilitySettings'];
  onUpdate: (s: Partial<AppState['accessibilitySettings']>) => void;
  onClose: () => void;
}

export default function AccessibilityPanel({ settings, onUpdate, onClose }: AccessibilityPanelProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-panel-title"
      style={{
        position: 'fixed',
        top: 60,
        right: 16,
        width: 300,
        background: 'var(--card)',
        border: '2px solid var(--primary)',
        zIndex: 100,
        boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
        <h2 id="a11y-panel-title" style={{ fontWeight: 700, fontSize: 14, letterSpacing: '0.06em', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', margin: 0, color: 'var(--foreground)' }}>
          Acessibilidade
        </h2>
        <button onClick={onClose} aria-label="Fechar painel de acessibilidade" style={{ color: 'var(--muted-foreground)', background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
          <X size={16} />
        </button>
      </div>

      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Font size */}
        <div>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8, fontFamily: 'var(--font-mono)' }}>
            Tamanho do texto
          </p>
          <div style={{ display: 'flex', gap: 0 }}>
            {([['normal', 'A'], ['large', 'A+'], ['xlarge', 'A++']] as const).map(([size, label]) => (
              <button
                key={size}
                onClick={() => onUpdate({ fontSize: size })}
                style={{
                  flex: 1,
                  padding: '8px 0',
                  fontSize: size === 'normal' ? 13 : size === 'large' ? 16 : 20,
                  fontWeight: 600,
                  background: settings.fontSize === size ? 'var(--primary)' : 'var(--secondary)',
                  color: settings.fontSize === size ? 'var(--primary-foreground)' : 'var(--foreground)',
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                }}
                aria-pressed={settings.fontSize === size}
                aria-label={`Texto ${size === 'normal' ? 'normal' : size === 'large' ? 'grande' : 'muito grande'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        {[
          { key: 'highContrast' as const, label: 'Alto contraste' },
          { key: 'simplifiedUI' as const, label: 'Interface simplificada' },
          { key: 'reducedMotion' as const, label: 'Reduzir animações' },
        ].map(({ key, label }) => (
          <label key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
            <span style={{ fontSize: 14, color: 'var(--foreground)' }}>{label}</span>
            <div
              role="switch"
              aria-checked={settings[key]}
              onClick={() => onUpdate({ [key]: !settings[key] })}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onUpdate({ [key]: !settings[key] }); }}
              tabIndex={0}
              style={{
                width: 44,
                height: 24,
                borderRadius: 12,
                background: settings[key] ? 'var(--primary)' : 'var(--border)',
                position: 'relative',
                cursor: 'pointer',
                transition: 'background 0.2s',
              }}
              aria-label={label}
            >
              <div style={{
                position: 'absolute',
                top: 3,
                left: settings[key] ? 23 : 3,
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: 'white',
                transition: 'left 0.2s',
                boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
              }} />
            </div>
          </label>
        ))}
      </div>
    </div>
  );
}

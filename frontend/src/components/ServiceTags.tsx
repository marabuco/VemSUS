import type { ServiceTag } from '../types';

const TAG_COLORS: Partial<Record<ServiceTag, { bg: string; color: string }>> = {
  'Urgência': { bg: '#FFF3F3', color: '#C62828' },
  'Vacinação': { bg: '#E3F2FD', color: '#1565C0' },
  'Saúde Mental': { bg: '#F3E5F5', color: '#6A1B9A' },
  'Saúde Bucal': { bg: '#E8F5E9', color: '#2E7D32' },
  'Farmácia': { bg: '#FFF8E1', color: '#F57F17' },
};

interface ServiceTagsProps {
  services: ServiceTag[];
  clickable?: boolean;
  onTagClick?: (tag: ServiceTag) => void;
  limit?: number;
}

export default function ServiceTags({ services, clickable, onTagClick, limit }: ServiceTagsProps) {
  const shown = limit ? services.slice(0, limit) : services;
  const hidden = limit ? services.length - shown.length : 0;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
      {shown.map(tag => {
        const color = TAG_COLORS[tag];
        return (
          <span
            key={tag}
            role={clickable ? 'button' : undefined}
            tabIndex={clickable ? 0 : undefined}
            onClick={clickable && onTagClick ? () => onTagClick(tag) : undefined}
            onKeyDown={clickable && onTagClick ? (e) => { if (e.key === 'Enter') onTagClick(tag); } : undefined}
            aria-label={clickable ? `Filtrar por ${tag}` : tag}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '2px 8px',
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              fontFamily: 'var(--font-mono)',
              background: color ? color.bg : 'var(--accent)',
              color: color ? color.color : 'var(--accent-foreground)',
              border: `1px solid ${color ? color.color + '40' : 'var(--border)'}`,
              cursor: clickable ? 'pointer' : 'default',
              userSelect: 'none',
            }}
          >
            {tag}
          </span>
        );
      })}
      {hidden > 0 && (
        <span style={{ fontSize: 11, color: 'var(--muted-foreground)', alignSelf: 'center', fontFamily: 'var(--font-mono)' }}>
          +{hidden}
        </span>
      )}
    </div>
  );
}

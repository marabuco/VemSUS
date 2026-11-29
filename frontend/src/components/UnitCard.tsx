import { MapPin, Phone, Clock, Navigation, ChevronRight } from 'lucide-react';
import type { HealthUnit } from '../types';
import ServiceTags from './ServiceTags';
import { haversine } from '../services/api';
import type { ServiceTag } from '../types';

const TYPE_ABBREV: Record<string, string> = {
  'USF': 'USF',
  'UBS': 'UBS',
  'Centro de Saúde': 'CS',
  'Policlínica': 'POL',
  'CAPS': 'CAPS',
  'UPA': 'UPA',
  'SAMU': 'SAMU',
  'Maternidade': 'MAT',
  'Hospital': 'HOSP',
  'Centro Especializado': 'CE',
};

const TYPE_COLOR: Record<string, string> = {
  'UPA': '#C62828',
  'SAMU': '#C62828',
  'Hospital': '#1565C0',
  'Maternidade': '#8E24AA',
  'CAPS': '#F57F17',
};

interface UnitCardProps {
  unit: HealthUnit;
  userLocation: { lat: number; lng: number } | null;
  onSelect: (unit: HealthUnit) => void;
  onTagClick: (tag: ServiceTag) => void;
  label?: string;
}

export default function UnitCard({ unit, userLocation, onSelect, onTagClick, label }: UnitCardProps) {
  const dist = userLocation
    ? haversine(userLocation.lat, userLocation.lng, unit.lat, unit.lng)
    : null;

  const typeColor = TYPE_COLOR[unit.type] || 'var(--primary)';
  const abbrev = TYPE_ABBREV[unit.type] || unit.type.substring(0, 4);

  return (
    <article
      aria-label={`${unit.name}, ${unit.type}`}
      style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderLeft: `4px solid ${typeColor}`,
        padding: 0,
        cursor: 'pointer',
        transition: 'box-shadow 0.15s',
      }}
      onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.12)')}
      onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
      onClick={() => onSelect(unit)}
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter') onSelect(unit); }}
    >
      <div style={{ padding: '14px 16px 12px' }}>
        {/* Header row */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  fontFamily: 'var(--font-mono)',
                  color: typeColor,
                  background: typeColor + '15',
                  padding: '2px 6px',
                }}
              >
                {abbrev}
              </span>
              {label && (
                <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                  {label}
                </span>
              )}
              {dist !== null && (
                <span
                  style={{ fontSize: 11, color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)', marginLeft: 'auto' }}
                  title={unit.geoSource === 'geocoded' ? 'Localização aproximada (estimada pelo endereço)' : undefined}
                >
                  {unit.geoSource === 'geocoded' ? '~' : ''}{dist < 1 ? `${(dist * 1000).toFixed(0)} m` : `${dist.toFixed(1)} km`}
                </span>
              )}
            </div>
            <h3 style={{ fontWeight: 700, fontSize: 15, color: 'var(--foreground)', lineHeight: 1.3, margin: 0 }}>
              {unit.name}
            </h3>
          </div>
          <ChevronRight size={16} style={{ color: 'var(--muted-foreground)', flexShrink: 0, marginTop: 2 }} aria-hidden />
        </div>

        {/* Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
            <MapPin size={12} style={{ color: 'var(--muted-foreground)', flexShrink: 0, marginTop: 2 }} aria-hidden />
            <span style={{ fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.4 }}>
              {unit.address}{unit.neighborhood ? ` — ${unit.neighborhood}` : ''}
            </span>
          </div>
          {unit.phone && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Phone size={12} style={{ color: 'var(--muted-foreground)' }} aria-hidden />
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{unit.phone}</span>
            </div>
          )}
          {unit.schedule && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Clock size={12} style={{ color: 'var(--muted-foreground)' }} aria-hidden />
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{unit.schedule}</span>
            </div>
          )}
        </div>

        {/* Tags */}
        <div onClick={e => e.stopPropagation()}>
          <ServiceTags services={unit.services} clickable onTagClick={onTagClick} limit={4} />
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }} onClick={e => e.stopPropagation()}>
          <button
            onClick={() => onSelect(unit)}
            style={{
              flex: 1,
              padding: '7px 0',
              fontSize: 13,
              fontWeight: 600,
              background: 'var(--primary)',
              color: 'var(--primary-foreground)',
              border: 'none',
              cursor: 'pointer',
            }}
            aria-label={`Ver detalhes de ${unit.name}`}
          >
            Ver detalhes
          </button>
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(unit.address + ', Recife, PE')}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '7px 12px',
              fontSize: 13,
              fontWeight: 600,
              background: 'transparent',
              color: 'var(--primary)',
              border: '1px solid var(--primary)',
              cursor: 'pointer',
              textDecoration: 'none',
            }}
            aria-label={`Como chegar em ${unit.name}`}
          >
            <Navigation size={13} aria-hidden />
            Como chegar
          </a>
        </div>
      </div>
    </article>
  );
}

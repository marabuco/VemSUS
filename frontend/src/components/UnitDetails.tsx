import { lazy, Suspense } from 'react';
import { ArrowLeft, MapPin, Phone, Clock, Navigation, ExternalLink } from 'lucide-react';
import type { HealthUnit } from '../types';
import ServiceTags from './ServiceTags';
import type { ServiceTag } from '../types';
import { haversine } from '../services/api';

const MapView = lazy(() => import('./MapView'));

interface UnitDetailsProps {
  unit: HealthUnit;
  userLocation: { lat: number; lng: number } | null;
  onBack: () => void;
  onTagClick: (tag: ServiceTag) => void;
}

const TYPE_FULL: Record<string, string> = {
  'USF': 'Unidade de Saúde da Família',
  'UBS': 'Unidade Básica de Saúde',
  'Centro de Saúde': 'Centro de Saúde',
  'Policlínica': 'Policlínica',
  'CAPS': 'Centro de Atenção Psicossocial',
  'UPA': 'Unidade de Pronto Atendimento',
  'SAMU': 'Serviço de Atendimento Móvel de Urgência',
  'Maternidade': 'Maternidade',
  'Hospital': 'Hospital',
  'Centro Especializado': 'Centro Especializado',
};

export default function UnitDetails({ unit, userLocation, onBack, onTagClick }: UnitDetailsProps) {
  const dist = userLocation
    ? haversine(userLocation.lat, userLocation.lng, unit.lat, unit.lng)
    : null;

  const typeFull = TYPE_FULL[unit.type] || unit.type;
  const mapsUrl = `https://maps.google.com/?q=${encodeURIComponent(unit.name + ', ' + unit.address + ', Recife, PE')}`;

  return (
    <main className="max-w-4xl mx-auto px-4 py-6" aria-labelledby="unit-name">
      <button
        onClick={onBack}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--primary)', fontWeight: 600, marginBottom: 20, border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
        aria-label="Voltar aos resultados"
      >
        <ArrowLeft size={16} /> Voltar aos resultados
      </button>

      <div style={{ display: 'grid', gap: 24 }}>
        {/* Header card */}
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderTop: '4px solid var(--primary)', padding: '20px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--primary)', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                {unit.type}
              </p>
              <h1 id="unit-name" style={{ fontSize: 'clamp(20px, 4vw, 28px)', fontWeight: 700, color: 'var(--foreground)', lineHeight: 1.2, margin: '0 0 4px' }}>
                {unit.name}
              </h1>
              <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>{typeFull}</p>
            </div>
            {dist !== null && (
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <p style={{ fontSize: 11, color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>Distância</p>
                <p style={{ fontSize: 22, fontWeight: 700, color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
                  {dist < 1 ? `${(dist * 1000).toFixed(0)} m` : `${dist.toFixed(1)} km`}
                </p>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gap: 10, marginTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <MapPin size={15} style={{ color: 'var(--muted-foreground)', flexShrink: 0, marginTop: 2 }} aria-hidden />
              <div>
                <span style={{ fontSize: 14, color: 'var(--foreground)' }}>{unit.address}</span>
                {unit.neighborhood && <span style={{ fontSize: 14, color: 'var(--muted-foreground)' }}> — {unit.neighborhood}, Recife – PE</span>}
              </div>
            </div>
            {unit.phone ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Phone size={15} style={{ color: 'var(--muted-foreground)' }} aria-hidden />
                <a href={`tel:${unit.phone.replace(/\D/g, '')}`} style={{ fontSize: 14, color: 'var(--primary)', textDecoration: 'underline' }}>{unit.phone}</a>
              </div>
            ) : (
              <InfoUnavailable label="Telefone" />
            )}
            {unit.schedule ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Clock size={15} style={{ color: 'var(--muted-foreground)' }} aria-hidden />
                <span style={{ fontSize: 14, color: 'var(--foreground)' }}>{unit.schedule}</span>
              </div>
            ) : (
              <InfoUnavailable label="Horário" />
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 20px', fontSize: 14, fontWeight: 700, background: 'var(--primary)', color: 'var(--primary-foreground)', textDecoration: 'none' }}
              aria-label={`Como chegar em ${unit.name}`}
            >
              <Navigation size={15} /> Como chegar
            </a>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${unit.lat},${unit.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 20px', fontSize: 14, fontWeight: 600, background: 'var(--card)', color: 'var(--primary)', border: '1px solid var(--primary)', textDecoration: 'none' }}
              aria-label={`Ver ${unit.name} no mapa`}
            >
              <ExternalLink size={15} /> Ver no mapa
            </a>
          </div>
        </div>

        {unit.geoSource === 'geocoded' && (
          <p role="note" style={{ fontSize: 13, margin: 0, padding: '10px 14px', background: 'var(--secondary)', border: '1px solid var(--border)' }}>
            Localização aproximada: a base oficial não traz as coordenadas desta unidade, então o ponto no mapa é estimado a partir do endereço. Confira o endereço antes de ir.
          </p>
        )}

        {/* Map */}
        <div style={{ height: 280, border: '1px solid var(--border)' }}>
          <Suspense fallback={<div style={{ height: 280, background: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted-foreground)' }}>Carregando mapa...</div>}>
            <MapView
              units={[unit]}
              selectedUnit={unit}
              userLocation={userLocation}
              onSelectUnit={() => {}}
            />
          </Suspense>
        </div>

        {/* Services */}
        <section aria-labelledby="services-heading" style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '20px 24px' }}>
          <h2 id="services-heading" style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', color: 'var(--foreground)', marginBottom: 14 }}>
            Carteira de Serviços
          </h2>
          {unit.services.length > 0 ? (
            <ServiceTags services={unit.services} clickable onTagClick={onTagClick} />
          ) : (
            <p style={{ fontSize: 14, color: 'var(--muted-foreground)', fontStyle: 'italic' }}>
              Carteira de serviços não informada na base oficial.
            </p>
          )}
        </section>

        {/* Before visit */}
        {unit.beforeVisit && (
          <section aria-labelledby="before-heading" style={{ background: 'var(--accent)', border: '1px solid var(--border)', padding: '20px 24px' }}>
            <h2 id="before-heading" style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', color: 'var(--accent-foreground)', marginBottom: 12 }}>
              Antes de ir
            </h2>
            <p style={{ fontSize: 14, color: 'var(--accent-foreground)', lineHeight: 1.6 }}>{unit.beforeVisit}</p>
          </section>
        )}

        {/* Data source */}
        <p style={{ fontSize: 12, color: 'var(--muted-foreground)', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>
          Dados oficiais da Prefeitura do Recife. Confirme horário e atendimento com a unidade antes de ir.
        </p>
      </div>
    </main>
  );
}

function InfoUnavailable({ label }: { label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: 14, color: 'var(--muted-foreground)', fontStyle: 'italic' }}>
        {label}: Informação não disponível na base oficial.
      </span>
    </div>
  );
}

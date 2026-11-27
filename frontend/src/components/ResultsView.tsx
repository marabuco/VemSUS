import { useState, lazy, Suspense } from 'react';
import { SlidersHorizontal, List, Map, X } from 'lucide-react';
import type { HealthUnit, ServiceTag, UnitType } from '../types';
import UnitCard from './UnitCard';
import SearchFilters from './SearchFilters';

const MapView = lazy(() => import('./MapView'));

interface ResultsViewProps {
  units: HealthUnit[];
  searchTerm: string;
  selectedServices: ServiceTag[];
  onToggleService: (s: ServiceTag) => void;
  selectedUnitType: UnitType | '';
  onSetUnitType: (t: UnitType | '') => void;
  onClearFilters: () => void;
  userLocation: { lat: number; lng: number } | null;
  onSelectUnit: (unit: HealthUnit) => void;
  onTagClick: (tag: ServiceTag) => void;
}

export default function ResultsView({
  units,
  searchTerm,
  selectedServices,
  onToggleService,
  selectedUnitType,
  onSetUnitType,
  onClearFilters,
  userLocation,
  onSelectUnit,
  onTagClick,
}: ResultsViewProps) {
  const [mapVisible, setMapVisible] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const hasFilters = selectedServices.length > 0 || !!selectedUnitType;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Results header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--foreground)', margin: 0 }}>
            {units.length > 0
              ? `Encontramos ${units.length} unidade${units.length !== 1 ? 's' : ''} para você`
              : 'Nenhuma unidade encontrada'}
          </h2>
          {searchTerm && (
            <p style={{ fontSize: 13, color: 'var(--muted-foreground)', marginTop: 2 }}>
              Resultados para "{searchTerm}"
            </p>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {/* Filter toggle mobile */}
          <button
            onClick={() => setFiltersOpen(v => !v)}
            className="lg:hidden"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              fontSize: 13,
              fontWeight: 600,
              background: hasFilters ? 'var(--primary)' : 'var(--card)',
              color: hasFilters ? 'var(--primary-foreground)' : 'var(--foreground)',
              border: '1px solid var(--border)',
              cursor: 'pointer',
            }}
            aria-expanded={filtersOpen}
            aria-label="Abrir filtros"
          >
            <SlidersHorizontal size={14} />
            Filtros {hasFilters ? `(${selectedServices.length + (selectedUnitType ? 1 : 0)})` : ''}
          </button>

          {/* View toggle */}
          <div style={{ display: 'flex', border: '1px solid var(--border)' }}>
            <button
              onClick={() => setMapVisible(false)}
              style={{
                padding: '6px 12px',
                background: !mapVisible ? 'var(--primary)' : 'var(--card)',
                color: !mapVisible ? 'var(--primary-foreground)' : 'var(--foreground)',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 13,
                fontWeight: 600,
              }}
              aria-pressed={!mapVisible}
              aria-label="Visualização em lista"
            >
              <List size={14} /> Lista
            </button>
            <button
              onClick={() => setMapVisible(true)}
              style={{
                padding: '6px 12px',
                background: mapVisible ? 'var(--primary)' : 'var(--card)',
                color: mapVisible ? 'var(--primary-foreground)' : 'var(--foreground)',
                border: 'none',
                borderLeft: '1px solid var(--border)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 13,
                fontWeight: 600,
              }}
              aria-pressed={mapVisible}
              aria-label="Visualização no mapa"
            >
              <Map size={14} /> Mapa
            </button>
          </div>
        </div>
      </div>

      {/* Active filters chips */}
      {hasFilters && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {selectedServices.map(s => (
            <button
              key={s}
              onClick={() => onToggleService(s)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 10px',
                fontSize: 12,
                fontWeight: 600,
                background: 'var(--accent)',
                color: 'var(--accent-foreground)',
                border: '1px solid var(--border)',
                cursor: 'pointer',
              }}
              aria-label={`Remover filtro ${s}`}
            >
              {s} <X size={10} />
            </button>
          ))}
          {selectedUnitType && (
            <button
              onClick={() => onSetUnitType('')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 10px',
                fontSize: 12,
                fontWeight: 600,
                background: 'var(--accent)',
                color: 'var(--accent-foreground)',
                border: '1px solid var(--border)',
                cursor: 'pointer',
              }}
              aria-label={`Remover filtro ${selectedUnitType}`}
            >
              {selectedUnitType} <X size={10} />
            </button>
          )}
        </div>
      )}

      {/* Mobile filter drawer */}
      {filtersOpen && (
        <div className="lg:hidden" style={{ marginBottom: 16 }}>
          <SearchFilters
            selectedServices={selectedServices}
            onToggleService={onToggleService}
            selectedUnitType={selectedUnitType}
            onSetUnitType={onSetUnitType}
            onClear={onClearFilters}
          />
        </div>
      )}

      {/* Main layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 16, alignItems: 'start' }} className="hidden lg:grid">
        {/* Sidebar filters */}
        <SearchFilters
          selectedServices={selectedServices}
          onToggleService={onToggleService}
          selectedUnitType={selectedUnitType}
          onSetUnitType={onSetUnitType}
          onClear={onClearFilters}
        />

        {/* Content */}
        <div>
          {mapVisible ? (
            <div style={{ height: 600 }}>
              <Suspense fallback={<div style={{ height: 600, background: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted-foreground)' }}>Carregando mapa...</div>}>
                <MapView
                  units={units}
                  selectedUnit={null}
                  userLocation={userLocation}
                  onSelectUnit={onSelectUnit}
                />
              </Suspense>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {units.length === 0 ? (
                <EmptyResultsState />
              ) : (
                units.map((unit, i) => (
                  <UnitCard
                    key={unit.id}
                    unit={unit}
                    userLocation={userLocation}
                    onSelect={onSelectUnit}
                    onTagClick={onTagClick}
                    label={i === 0 && userLocation ? 'Mais próxima' : i === 0 ? 'Compatível com sua busca' : undefined}
                  />
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile content */}
      <div className="lg:hidden">
        {mapVisible ? (
          <div style={{ height: 400 }}>
            <Suspense fallback={<div style={{ height: 400, background: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Carregando mapa...</div>}>
              <MapView
                units={units}
                selectedUnit={null}
                userLocation={userLocation}
                onSelectUnit={onSelectUnit}
              />
            </Suspense>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {units.length === 0 ? (
              <EmptyResultsState />
            ) : (
              units.map((unit, i) => (
                <UnitCard
                  key={unit.id}
                  unit={unit}
                  userLocation={userLocation}
                  onSelect={onSelectUnit}
                  onTagClick={onTagClick}
                  label={i === 0 && userLocation ? 'Mais próxima' : i === 0 ? 'Compatível com sua busca' : undefined}
                />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyResultsState() {
  return (
    <div style={{ padding: '48px 24px', textAlign: 'center', background: 'var(--card)', border: '1px solid var(--border)' }}>
      <div style={{ width: 48, height: 48, background: 'var(--secondary)', borderRadius: '50%', margin: '0 auto 16px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>
        🔍
      </div>
      <p style={{ fontWeight: 700, fontSize: 16, color: 'var(--foreground)', marginBottom: 8 }}>
        Não encontramos uma unidade com esse serviço.
      </p>
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
        Tente outro serviço ou remova alguns filtros.
      </p>
    </div>
  );
}

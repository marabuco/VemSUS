import { X } from 'lucide-react';
import type { ServiceTag, UnitType } from '../types';

const ALL_SERVICES: ServiceTag[] = [
  'Vacinação', 'Urgência', 'Atenção Básica', 'Saúde Mental', 'Saúde Bucal',
  'Saúde da Criança', 'Saúde da Mulher', 'Saúde do Idoso', 'Farmácia',
  'Exames', 'Curativos', 'Pré-natal', 'Planejamento Familiar',
  'Doenças Crônicas', 'Reabilitação', 'Especialidades',
];

const ALL_TYPES: UnitType[] = [
  'USF', 'UBS', 'Centro de Saúde', 'Policlínica', 'CAPS', 'UPA', 'SAMU',
  'Maternidade', 'Hospital', 'Centro Especializado',
];

interface SearchFiltersProps {
  selectedServices: ServiceTag[];
  onToggleService: (s: ServiceTag) => void;
  selectedUnitType: UnitType | '';
  onSetUnitType: (t: UnitType | '') => void;
  onClear: () => void;
}

export default function SearchFilters({
  selectedServices,
  onToggleService,
  selectedUnitType,
  onSetUnitType,
  onClear,
}: SearchFiltersProps) {
  const hasFilters = selectedServices.length > 0 || !!selectedUnitType;

  return (
    <aside aria-label="Filtros de busca" style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', color: 'var(--foreground)' }}>
          Filtros
        </h2>
        {hasFilters && (
          <button
            onClick={onClear}
            style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', cursor: 'pointer' }}
            aria-label="Limpar todos os filtros"
          >
            <X size={12} /> Limpar
          </button>
        )}
      </div>

      {/* Type filter */}
      <div style={{ marginBottom: 20 }}>
        <h3 style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--muted-foreground)', marginBottom: 8, fontFamily: 'var(--font-mono)' }}>
          Tipo de unidade
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
            <input
              type="radio"
              name="unitType"
              checked={!selectedUnitType}
              onChange={() => onSetUnitType('')}
              style={{ accentColor: 'var(--primary)' }}
            />
            <span style={{ color: 'var(--foreground)' }}>Todos os tipos</span>
          </label>
          {ALL_TYPES.map(type => (
            <label key={type} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
              <input
                type="radio"
                name="unitType"
                checked={selectedUnitType === type}
                onChange={() => onSetUnitType(type)}
                style={{ accentColor: 'var(--primary)' }}
              />
              <span style={{ color: 'var(--foreground)' }}>{type}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Service filter */}
      <div>
        <h3 style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--muted-foreground)', marginBottom: 8, fontFamily: 'var(--font-mono)' }}>
          Serviço
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {ALL_SERVICES.map(service => (
            <label key={service} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
              <input
                type="checkbox"
                checked={selectedServices.includes(service)}
                onChange={() => onToggleService(service)}
                style={{ accentColor: 'var(--primary)' }}
              />
              <span style={{ color: 'var(--foreground)' }}>{service}</span>
            </label>
          ))}
        </div>
      </div>
    </aside>
  );
}

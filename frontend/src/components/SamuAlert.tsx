import { useState } from 'react';
import { Phone, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { ArrowLeft } from 'lucide-react';
import type { AppState } from '../types';

interface SamuAlertProps {
  onBack: () => void;
}

export default function SamuAlert({ onBack }: SamuAlertProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <main className="max-w-3xl mx-auto px-4 py-8" aria-labelledby="samu-heading">
      <button
        onClick={onBack}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--primary)', fontWeight: 600, marginBottom: 20, border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
      >
        <ArrowLeft size={16} /> Voltar
      </button>

      {/* SAMU Card */}
      <div style={{ background: '#FFF3F3', border: '2px solid #C62828', padding: '24px 28px', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
          <div style={{ width: 56, height: 56, background: '#C62828', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={{ fontSize: 28 }} aria-hidden>🚑</span>
          </div>
          <div>
            <h1 id="samu-heading" style={{ fontSize: 28, fontWeight: 700, color: '#C62828', margin: 0, letterSpacing: '-0.02em' }}>
              SAMU — 192
            </h1>
            <p style={{ fontSize: 14, color: '#7B1919', margin: 0, marginTop: 2 }}>Serviço de Atendimento Móvel de Urgência e Emergência</p>
          </div>
        </div>

        <p style={{ fontSize: 15, color: '#26332D', lineHeight: 1.7, marginBottom: 16 }}>
          O SAMU é um serviço de atendimento móvel de urgência e emergência. Ele deve ser acionado quando a situação necessita de atendimento imediato e transporte ou avaliação de uma equipe especializada.
        </p>

        <a
          href="tel:192"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '12px 24px',
            background: '#C62828',
            color: 'white',
            fontWeight: 700,
            fontSize: 20,
            textDecoration: 'none',
            letterSpacing: '0.04em',
          }}
          aria-label="Ligar para o SAMU 192"
        >
          <Phone size={20} /> Ligar 192
        </a>
      </div>

      {/* When to call */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', marginBottom: 16 }}>
        <button
          onClick={() => setExpanded(v => !v)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            padding: '16px 20px',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: 15,
            color: 'var(--foreground)',
            textAlign: 'left',
          }}
          aria-expanded={expanded}
          aria-controls="samu-when"
        >
          Quando ligar para o SAMU?
          {expanded ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
        </button>

        {expanded && (
          <div id="samu-when" style={{ padding: '0 20px 20px' }}>
            <p style={{ fontSize: 14, color: 'var(--muted-foreground)', marginBottom: 12, fontStyle: 'italic' }}>
              Situações de emergência — exemplos gerais:
            </p>
            <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                'Perda de consciência',
                'Dificuldade importante para respirar',
                'Suspeita de parada cardiorrespiratória',
                'Dor torácica intensa com sinais de gravidade',
                'Acidentes com necessidade de atendimento emergencial',
                'Situações graves que necessitem de atendimento pré-hospitalar',
              ].map(item => (
                <li key={item} style={{ fontSize: 14, color: 'var(--foreground)', lineHeight: 1.5 }}>{item}</li>
              ))}
            </ul>

            <div style={{ marginTop: 16, padding: '12px 16px', background: 'var(--secondary)', borderLeft: '3px solid var(--primary)' }}>
              <p style={{ fontSize: 13, color: 'var(--foreground)', lineHeight: 1.6, margin: 0 }}>
                <strong>Sobre prioridades:</strong> A prioridade é definida pela gravidade e pelo risco apresentado, conforme avaliação da Central de Regulação.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Warning */}
      <div style={{ background: 'var(--accent)', border: '1px solid var(--border)', padding: '16px 20px', display: 'flex', gap: 12 }}>
        <AlertTriangle size={18} style={{ color: 'var(--accent-foreground)', flexShrink: 0, marginTop: 2 }} aria-hidden />
        <div>
          <p style={{ fontSize: 14, color: 'var(--accent-foreground)', lineHeight: 1.6, margin: '0 0 8px' }}>
            O SAMU não substitui consultas, atendimentos de rotina ou serviços ambulatoriais. Em situações que não caracterizam emergência, procure uma unidade de saúde adequada à sua necessidade.
          </p>
          <p style={{ fontSize: 14, color: 'var(--accent-foreground)', lineHeight: 1.6, margin: 0 }}>
            Em caso de dúvida diante de uma situação potencialmente grave, procure ajuda pelos canais oficiais de emergência.
          </p>
        </div>
      </div>

      <p style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 20, lineHeight: 1.5, fontStyle: 'italic' }}>
        O VemSUS não realiza triagem médica e não determina se uma situação requer atendimento do SAMU. Esta página oferece apenas orientações gerais.
      </p>
    </main>
  );
}

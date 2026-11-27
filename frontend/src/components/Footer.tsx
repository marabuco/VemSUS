import type { AppState } from '../types';
import type { DataMeta } from '../services/api';

interface FooterProps {
  meta: DataMeta | null;
  onNavigate: (view: AppState['view']) => void;
}

const DATASET_URL = 'https://dados.recife.pe.gov.br/dataset/rede-de-atencao-a-saude-no-recife';

export default function Footer({ meta, onNavigate }: FooterProps) {
  const synced = meta?.lastSync ? new Date(meta.lastSync) : null;
  return (
    <footer
      role="contentinfo"
      style={{ borderTop: '2px solid var(--primary)', background: 'var(--card)', color: 'var(--foreground)' }}
      className="mt-auto"
    >
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div style={{ background: 'var(--primary)', width: 28, height: 28 }} className="flex items-center justify-center">
                <div style={{ width: 14, height: 14, borderRadius: '50%', background: 'white' }} />
              </div>
              <span style={{ fontWeight: 700, fontSize: 18 }}>VemSUS</span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--muted-foreground)', lineHeight: 1.6 }}>
              Informação para facilitar o acesso ao SUS.
            </p>
            <p style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 8, lineHeight: 1.5 }}>
              Fonte:{' '}
              <a href={meta?.datasetUrl ?? DATASET_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
                Prefeitura do Recife — Dados Abertos
              </a>
              {' '}(licença ODbL)
              {synced && !Number.isNaN(synced.getTime()) && <> · base consultada em {synced.toLocaleDateString('pt-BR')}</>}
            </p>
            <p style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 8, lineHeight: 1.5 }}>
              Iniciativa independente, não oficial. Não é um serviço da Prefeitura do Recife nem do Ministério da Saúde.
            </p>
          </div>

          <div>
            <h3 style={{ fontWeight: 700, fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 12, fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}>
              Navegação
            </h3>
            <nav aria-label="Links do rodapé" className="flex flex-col gap-2">
              {[
                { label: 'Sobre o VemSUS', view: 'about' as const },
                { label: 'SAMU 192', view: 'samu' as const },
                { label: 'Privacidade', view: 'privacy' as const },
              ].map(({ label, view }) => (
                <button
                  key={view}
                  onClick={() => onNavigate(view)}
                  style={{ fontSize: 14, color: 'var(--foreground)', textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: 3 }}
                  className="hover:text-primary transition-colors w-fit"
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div>
            <h3 style={{ fontWeight: 700, fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 12, fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}>
              Aviso
            </h3>
            <p style={{ fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.6 }}>
              O VemSUS é uma ferramenta de consulta e orientação. As informações podem sofrer alterações. Confirme as condições de atendimento junto ao serviço antes de se deslocar, quando necessário.
            </p>
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', marginTop: 32, paddingTop: 16, fontSize: 12, color: 'var(--muted-foreground)' }}>
          VemSUS não realiza diagnóstico médico. Em emergências, ligue 192 (SAMU).
        </div>
      </div>
    </footer>
  );
}

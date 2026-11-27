import { ArrowLeft } from 'lucide-react';

interface BackProps {
  onBack: () => void;
}

export function AboutPage({ onBack }: BackProps) {
  return (
    <main className="max-w-3xl mx-auto px-4 py-8" aria-labelledby="about-heading">
      <button
        onClick={onBack}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--primary)', fontWeight: 600, marginBottom: 20, border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
      >
        <ArrowLeft size={16} /> Voltar
      </button>

      <div style={{ borderTop: '4px solid var(--primary)', paddingTop: 24 }}>
        <h1 id="about-heading" style={{ fontSize: 32, fontWeight: 700, color: 'var(--foreground)', letterSpacing: '-0.02em', marginBottom: 8 }}>
          Sobre o VemSUS
        </h1>
        <p style={{ fontSize: 18, color: 'var(--primary)', fontWeight: 500, marginBottom: 24 }}>
          "Encontre o cuidado certo, mais perto de você."
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Section title="O que é o VemSUS?">
            O VemSUS é uma ferramenta digital de orientação para cidadãos do Recife que desejam encontrar unidades de saúde do SUS de acordo com o serviço que precisam. O objetivo é reduzir deslocamentos desnecessários e facilitar o acesso à rede pública de saúde.
          </Section>

          <Section title="Como funciona?">
            Você informa o que precisa — um serviço, um sintoma ou uma palavra-chave — e o sistema apresenta unidades de saúde compatíveis, priorizando adequação ao serviço, proximidade geográfica e disponibilidade.
          </Section>

          <Section title="O VemSUS realiza diagnósticos?">
            <strong>Não.</strong> O VemSUS é uma ferramenta de navegação no sistema de saúde. Ele não realiza diagnósticos, não orienta tratamentos e não substitui a avaliação de profissionais de saúde.
          </Section>

          <Section title="De onde vêm os dados?">
            Os dados são provenientes da base oficial da Prefeitura do Recife — Dados Abertos (dados.recife.pe.gov.br). O VemSUS não cria nem modifica informações sobre as unidades de saúde. Os dados são distribuídos sob a licença ODbL e a base é atualizada pela Prefeitura em ciclos que costumam ser semestrais. Quando a base oficial não traz a posição de uma unidade, o ponto no mapa é estimado pelo endereço e aparece marcado como aproximado.
          </Section>

          <Section title="Quem está por trás?">
            O VemSUS é uma iniciativa independente e não oficial. Não é um serviço da Prefeitura do Recife, da Secretaria de Saúde nem do Ministério da Saúde. As informações podem estar desatualizadas: confirme horário e atendimento com a unidade antes de se deslocar.
          </Section>

          <Section title="Preciso fazer cadastro?">
            <strong>Não.</strong> O VemSUS funciona sem cadastro, sem login e sem coleta de dados pessoais.
          </Section>
        </div>
      </div>
    </main>
  );
}

export function PrivacyPage({ onBack }: BackProps) {
  return (
    <main className="max-w-3xl mx-auto px-4 py-8" aria-labelledby="privacy-heading">
      <button
        onClick={onBack}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--primary)', fontWeight: 600, marginBottom: 20, border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
      >
        <ArrowLeft size={16} /> Voltar
      </button>

      <div style={{ borderTop: '4px solid var(--primary)', paddingTop: 24 }}>
        <h1 id="privacy-heading" style={{ fontSize: 32, fontWeight: 700, color: 'var(--foreground)', letterSpacing: '-0.02em', marginBottom: 24 }}>
          Privacidade
        </h1>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Section title="Dados coletados">
            O VemSUS adota o princípio de minimização de dados. Não coletamos login, cadastro, perfil, banco de dados de usuários nem qualquer dado pessoal identificável.
          </Section>

          <Section title="Localização">
            A localização do dispositivo é solicitada apenas mediante ação explícita do usuário e utilizada somente para encontrar unidades próximas. O cálculo de distância acontece no seu aparelho: a posição não é enviada ao servidor do VemSUS nem armazenada.
          </Section>

          <Section title="Dados de saúde">
            Não solicitamos informações clínicas identificáveis. As buscas realizadas não são vinculadas a nenhum perfil pessoal.
          </Section>

          <Section title="Serviços de terceiros">
            O mapa usa imagens do OpenStreetMap: ao abrir um mapa, seu navegador as solicita aos servidores do OpenStreetMap, que podem ver seu endereço IP e a área exibida. Os botões "Como chegar" e "Ver no mapa" só abrem o Google Maps se você clicar neles. O VemSUS não usa cookies de rastreamento nem ferramentas de análise.
          </Section>

          <Section title="Preferências locais">
            O tema (claro/escuro) e preferências de acessibilidade são armazenados localmente no navegador, sem envio a servidores externos.
          </Section>
        </div>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '16px 20px' }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--foreground)', marginBottom: 8 }}>{title}</h2>
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', lineHeight: 1.7, margin: 0 }}>{children}</p>
    </div>
  );
}

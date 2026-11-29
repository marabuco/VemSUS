VemSUS — Localizador inteligente de serviços do SUS no Recife
Crie um aplicativo web responsivo chamado VemSUS, destinado a cidadãos do Recife para localizar de maneira simples, rápida e acessível a unidade do SUS mais adequada para sua necessidade de saúde.
O objetivo central é reduzir deslocamentos desnecessários entre unidades de saúde, facilitando a descoberta da carteira de serviços disponível em cada unidade, especialmente nas principais portas de entrada do SUS no Recife.
O aplicativo deve funcionar sem cadastro, sem login e sem coleta desnecessária de dados pessoais.
________________________________________
1. CONCEITO DO PRODUTO
Nome: VemSUS
Slogan sugerido:
"Encontre o cuidado certo, mais perto de você."
Proposta:
O usuário informa o que precisa e o sistema apresenta unidades de saúde compatíveis, priorizando:
1.	adequação ao serviço procurado;
2.	proximidade geográfica;
3.	tipo de unidade;
4.	disponibilidade dos serviços;
5.	horário de funcionamento, quando disponível;
6.	informações oficiais da Prefeitura do Recife.
O aplicativo não deve realizar diagnóstico médico.
O aplicativo deve funcionar como um guia de acesso aos serviços do SUS, ajudando o cidadão a entender onde procurar atendimento.
________________________________________
2. ESTÉTICA VISUAL — BAUHAUS FUNCIONAL
Utilize uma estética inspirada no movimento Bauhaus, priorizando funcionalidade, clareza e organização.
Características:
•	geometria simples;
•	círculos, retângulos e linhas;
•	grandes áreas de respiro;
•	hierarquia visual forte;
•	poucos elementos decorativos;
•	ícones simples;
•	tipografia sem serifa;
•	componentes modulares;
•	contraste elevado;
•	linguagem visual institucional, porém acolhedora.
Evitar:
•	excesso de gradientes;
•	aparência futurista exagerada;
•	excesso de sombras;
•	elementos 3D;
•	interface semelhante a aplicativos financeiros;
•	excesso de texto na tela inicial.
________________________________________
3. PALETA DE CORES
Utilize principalmente verde e branco.
Cores sugeridas:
VERDE PRINCIPAL:
#008C45
VERDE ESCURO:
#006B35
VERDE CLARO:
#DDF4E7
BRANCO:
#FFFFFF
CINZA:
#F2F4F3
CINZA ESCURO:
#26332D
Para alertas:
AMARELO:
#F4C542
VERMELHO:
#C62828
AZUL:
#1565C0
As cores devem possuir contraste suficiente para acessibilidade WCAG.
Não utilizar verde claro sobre branco para textos pequenos.
________________________________________
4. MODO CLARO E ESCURO
Implementar alternância entre:
•	☀️ Modo claro
•	🌙 Modo escuro
A preferência deve ser armazenada localmente no navegador.
No modo escuro:
•	fundo quase preto;
•	cartões em cinza muito escuro;
•	textos claros;
•	verde utilizado como cor de destaque;
•	manter contraste AA/AAA sempre que possível.
Adicionar botão de alternância no cabeçalho.
________________________________________
5. ACESSIBILIDADE
O aplicativo deve ser desenvolvido desde o início considerando acessibilidade.
Implementar:
•	navegação completa por teclado;
•	foco visual evidente;
•	aria-labels;
•	HTML semântico;
•	botões com áreas de toque grandes;
•	contraste adequado;
•	textos redimensionáveis;
•	não depender exclusivamente de cores para transmitir informação;
•	ícones acompanhados por texto quando necessário;
•	mensagens de erro claras;
•	compatibilidade com leitores de tela;
•	opção de "interface simplificada";
•	linguagem direta e compreensível.
Adicionar uma área:
"Acessibilidade"
com opções:
•	aumentar texto;
•	reduzir texto;
•	alto contraste;
•	interface simplificada;
•	ativar/desativar animações.
Respeitar prefers-reduced-motion.
________________________________________
6. TELA INICIAL
Criar uma página inicial extremamente simples.
Cabeçalho:
VemSUS
Texto:
"Onde devo buscar atendimento?"
Subtexto:
"Encontre uma unidade do SUS no Recife de acordo com o serviço que você precisa."
Principal componente da tela:
"O que você precisa?"
Campo de busca:
Digite um serviço, sintoma ou palavra-chave
Exemplos:
•	vacinação
•	saúde mental
•	atendimento odontológico
•	pré-natal
•	urgência
•	curativo
•	farmácia
•	consulta
•	criança
Abaixo da busca, mostrar categorias rápidas em formato de cards/tags:
•	💉 Vacinação
•	🚑 Urgência
•	🧠 Saúde Mental
•	🦷 Saúde Bucal
•	👶 Saúde da Criança
•	🤰 Saúde da Mulher
•	💊 Medicamentos
•	🩺 Atenção Básica
•	🧪 Exames
•	🏥 Especialidades
Adicionar botão:
"Usar minha localização"
Explicar brevemente:
"Usaremos sua localização apenas para encontrar unidades próximas."
________________________________________
7. MODO INFANTIL
Adicionar um seletor visível:
"A busca é para uma criança?"
Opções:
Não
Sim, é para uma criança
Quando ativado:
•	adaptar visualmente a interface;
•	utilizar linguagem mais simples;
•	adicionar ícone infantil discreto;
•	priorizar serviços relacionados à saúde da criança;
•	permitir filtros como:
o	vacinação;
o	puericultura;
o	urgência pediátrica;
o	odontologia infantil;
o	acompanhamento infantil;
o	atendimento para adolescentes, quando disponível.
IMPORTANTE:
Não coletar nome, CPF, data de nascimento ou qualquer dado pessoal da criança.
O modo infantil serve somente para melhorar a busca e filtragem dos serviços.
________________________________________
8. FILTROS
Criar uma área de filtros acessível.
Filtros:
Serviço
•	Vacinação
•	Urgência
•	Atenção Básica
•	Saúde Mental
•	Saúde Bucal
•	Saúde da Criança
•	Saúde da Mulher
•	Saúde do Idoso
•	Farmácia
•	Exames
•	Curativos
•	Pré-natal
•	Planejamento familiar
•	Doenças crônicas
•	Reabilitação
•	Especialidades
Tipo de unidade
Priorizar portas de entrada do SUS:
•	Unidade de Saúde da Família — USF
•	Unidade Básica de Saúde — UBS
•	Centro de Saúde
•	Policlínica
•	Centro de Atenção Psicossocial — CAPS
•	Unidade de Pronto Atendimento — UPA
•	Serviço de Atendimento Móvel de Urgência — SAMU
•	Maternidade
•	Hospital
•	Centro especializado
Sempre apresentar o tipo da unidade claramente.
________________________________________
9. BUSCA POR TAGS
Cada unidade deve apresentar sua carteira de serviços em forma de tags.
Exemplo:
VACINAÇÃO
ATENÇÃO BÁSICA
SAÚDE DA CRIANÇA
PRÉ-NATAL
SAÚDE BUCAL
As tags devem ser clicáveis.
Ao clicar em uma tag:
"Mostrar outras unidades com este serviço"
A busca também deve permitir que o usuário pesquise diretamente por uma tag.
Exemplo:
Usuário pesquisa:
vacinação
O sistema deve retornar unidades que possuam a tag/serviço correspondente.
________________________________________
10. GEOLOCALIZAÇÃO
Implementar localização utilizando:
Browser Geolocation API
e serviços baseados em:
OpenStreetMap
Utilizar dados do ecossistema OpenStreetMap para geocodificação e localização.
Quando o usuário autorizar localização:
1.	obter latitude e longitude;
2.	localizar unidades próximas;
3.	calcular distância aproximada;
4.	ordenar resultados por proximidade + compatibilidade do serviço.
Não solicitar localização automaticamente sem ação do usuário.
Se o usuário negar localização:
permitir busca manual por:
•	bairro;
•	endereço;
•	CEP;
•	nome da unidade.
________________________________________
11. MAPA
Criar uma tela de resultados dividida em:
Lista + Mapa
No desktop:
lado esquerdo:
lista de unidades.
lado direito:
mapa.
No celular:
mostrar primeiro a lista e disponibilizar botão:
"Ver no mapa"
Utilizar mapa baseado em OpenStreetMap.
Cada unidade deve possuir marcador.
Ao clicar no marcador:
mostrar:
•	nome;
•	tipo;
•	serviços principais;
•	distância;
•	botão "Ver unidade".
________________________________________
12. RESULTADOS DA BUSCA
Após o usuário realizar uma busca, mostrar:
"Encontramos unidades para você"
Cada resultado deve ser um card.
Exemplo:
USF Alto do Céu
USF
1,8 km
Tags:
ATENÇÃO BÁSICA
VACINAÇÃO
SAÚDE DA CRIANÇA
PRÉ-NATAL
Informações:
Endereço
Rua Exemplo, Recife — PE
Horário
Informação oficial disponível
Botões:
Ver detalhes
Como chegar
Ver no mapa
Não utilizar "melhor unidade" de forma absoluta.
Utilizar expressões como:
"Mais próxima"
"Compatível com sua busca"
"Serviço encontrado"
________________________________________
13. ALGORITMO DE PRIORIZAÇÃO
Criar um sistema simples de relevância.
Score interno:
•	+50 se oferece exatamente o serviço pesquisado;
•	+30 se possui tag correspondente;
•	+20 se pertence à categoria solicitada;
•	+20 se está dentro do raio próximo;
•	+10 se possui horário disponível;
•	+10 se possui dados completos.
Depois ordenar pelos resultados mais relevantes.
IMPORTANTE:
Não apresentar o score ao usuário.
Não afirmar que uma unidade é clinicamente "melhor".
O sistema apenas apresenta a unidade com maior correspondência aos critérios objetivos da pesquisa.
________________________________________
14. PÁGINA DE DETALHES DA UNIDADE
Ao clicar em uma unidade, mostrar:
Nome da unidade
Tipo de estabelecimento
Endereço
Telefone, quando disponível
Horário, quando disponível
Distância
Mapa
Botão:
Como chegar
Carteira de serviços:
mostrar todas as tags disponíveis.
Exemplo:
Serviços disponíveis
•	Vacinação
•	Atendimento odontológico
•	Pré-natal
•	Puericultura
•	Hipertensão e diabetes
•	Curativos
Criar seção:
"Antes de ir"
Com informações oficiais disponíveis sobre:
•	necessidade de agendamento;
•	documentos necessários;
•	horário;
•	público atendido;
•	observações.
Não inventar informações ausentes.
Quando uma informação não estiver disponível:
"Informação não disponível na base oficial."
________________________________________
15. SAMU — ÁREA ESPECIAL DE ORIENTAÇÃO
O SAMU deve ser tratado de maneira diferente de uma unidade convencional.
Criar um card destacado:
🚑 SAMU — 192
Texto:
"O SAMU é um serviço de atendimento móvel de urgência e emergência. Ele deve ser acionado quando a situação necessita de atendimento imediato e transporte ou avaliação de uma equipe especializada."
Criar botão:
"Quando ligar para o SAMU?"
Ao abrir, mostrar orientação clara e educativa.
Situações de emergência
Exemplos gerais:
•	perda de consciência;
•	dificuldade importante para respirar;
•	suspeita de parada cardiorrespiratória;
•	dor torácica intensa com sinais de gravidade;
•	acidentes com necessidade de atendimento emergencial;
•	situações graves que necessitem de atendimento pré-hospitalar.
Sobre prioridades
Explicar que o atendimento do SAMU utiliza classificação de prioridade/gravidade, e que os casos são regulados de acordo com a situação relatada e os recursos disponíveis.
Não apresentar uma falsa tabela rígida de tempos de atendimento.
Utilizar linguagem:
"A prioridade é definida pela gravidade e pelo risco apresentado, conforme avaliação da Central de Regulação."
Criar aviso:
"O SAMU não substitui consultas, atendimentos de rotina ou serviços ambulatoriais. Em situações que não caracterizam emergência, procure uma unidade de saúde adequada à sua necessidade."
Adicionar:
"Em caso de dúvida diante de uma situação potencialmente grave, procure ajuda pelos canais oficiais de emergência."
IMPORTANTE:
Não transformar o aplicativo em serviço de triagem médica.
Não diagnosticar.
Não determinar sozinho se uma pessoa deve ou não chamar o SAMU.
________________________________________
16. DADOS DA PREFEITURA DO RECIFE
Utilizar como fonte prioritária os dados abertos oficiais da Prefeitura do Recife:
https://dados.recife.pe.gov.br/
Utilizar o recurso:
c960077b-640c-4cbc-9fac-01be82bf54d9
A integração deve utilizar a API de dados da Prefeitura.
NÃO colocar a chave da API diretamente no código do frontend.
Utilizar variável de ambiente:
API_TOKEN
Estrutura conceitual:
const API_BASE_URL = "https://dados.recife.pe.gov.br";
const RESOURCE_ID = "c960077b-640c-4cbc-9fac-01be82bf54d9";
const API_TOKEN = import.meta.env.VITE_RECIFE_API_TOKEN;
Caso o ambiente do Canva Coding não disponibilize variáveis de ambiente ou impeça a chamada direta à API:
implementar uma camada de configuração/fallback claramente identificada e não expor uma chave privada no código público.
Nunca utilizar:
const API_TOKEN = "minha-chave-aqui";
________________________________________
17. NORMALIZAÇÃO DOS DADOS
A API pode retornar nomes de campos diferentes dos esperados.
Criar uma camada de normalização:
normalizeUnit(rawUnit)
Essa função deve tentar identificar:
•	nome;
•	endereço;
•	bairro;
•	latitude;
•	longitude;
•	telefone;
•	horário;
•	tipo de unidade;
•	serviços;
•	status.
Criar tratamento robusto para dados ausentes.
Nunca preencher informações oficiais com dados inventados.
Quando não houver serviço estruturado na base, exibir:
"Carteira de serviços não informada na base oficial."
________________________________________
18. ATUALIZAÇÃO DOS DADOS
Exibir discretamente:
"Dados oficiais da Prefeitura do Recife"
e:
"Última atualização dos dados: [data disponível pela API]"
Criar botão:
"Atualizar informações"
O aplicativo deve buscar novamente os dados sem exigir login.
Adicionar estado de carregamento:
"Atualizando unidades de saúde..."
Se a API estiver indisponível:
mostrar:
"Não foi possível atualizar os dados oficiais neste momento. Tente novamente mais tarde."
Não exibir dados como se fossem atuais quando a atualização falhar.
________________________________________
19. ARQUITETURA
Estruturar o aplicativo em componentes reutilizáveis.
Componentes sugeridos:
App
├── Header
├── AccessibilityPanel
├── SearchHero
├── PatientModeSelector
├── QuickFilters
├── SearchFilters
├── ResultsView
│   ├── UnitCard
│   └── MapView
├── UnitDetails
├── ServiceTags
├── SamuAlert
├── EmptyState
├── LoadingState
└── Footer
Criar estado global mínimo:
searchTerm
selectedServices
selectedUnitType
childMode
userLocation
units
filteredUnits
selectedUnit
theme
accessibilitySettings
________________________________________
20. RESPONSIVIDADE
Desktop:
•	navegação confortável;
•	lista + mapa lado a lado;
•	filtros em painel lateral.
Tablet:
•	lista com mapa alternável.
Mobile:
•	interface prioritariamente vertical;
•	cards grandes;
•	botões de toque grandes;
•	filtros em modal/bottom sheet;
•	mapa em tela separada;
•	cabeçalho compacto.
O aplicativo deve funcionar bem em telas pequenas.
________________________________________
21. ESTADOS DA INTERFACE
Implementar:
Estado inicial
"Como podemos ajudar?"
Carregando
"Buscando unidades próximas..."
Resultado
"Encontramos X unidades"
Nenhum resultado
"Não encontramos uma unidade com esse serviço."
Sugestão:
"Tente outro serviço ou remova alguns filtros."
Erro de localização
"Não conseguimos acessar sua localização."
Botão:
"Pesquisar por endereço"
Erro da API
"Os dados oficiais estão temporariamente indisponíveis."
________________________________________
22. MICROCOPY
Utilizar português brasileiro.
Tom:
•	acolhedor;
•	institucional;
•	simples;
•	objetivo;
•	sem linguagem excessivamente técnica.
Evitar frases como:
"Escolha a melhor unidade."
Preferir:
"Encontre uma unidade que oferece o serviço que você procura."
Evitar:
"Você precisa ir para esta unidade."
Preferir:
"Esta unidade possui o serviço pesquisado."
________________________________________
23. RODAPÉ
Adicionar:
VemSUS
"Informação para facilitar o acesso ao SUS."
Links:
•	Sobre o VemSUS
•	Acessibilidade
•	Fontes de dados
•	Privacidade
•	Informações sobre o SAMU
Informar:
"O VemSUS é uma ferramenta de consulta e orientação. As informações podem sofrer alterações. Confirme as condições de atendimento junto ao serviço antes de se deslocar, quando necessário."
Fonte:
Prefeitura do Recife — Dados Abertos
________________________________________
24. PRIVACIDADE
O aplicativo deve adotar princípio de minimização de dados.
Não criar:
•	login;
•	cadastro;
•	perfil;
•	banco de dados de usuários;
•	armazenamento de dados pessoais.
A localização deve ser:
•	solicitada mediante ação do usuário;
•	utilizada para encontrar unidades próximas;
•	não armazenada permanentemente.
Não solicitar informações clínicas identificáveis.
________________________________________
25. PERFORMANCE
O aplicativo deve:
•	carregar rapidamente;
•	utilizar cache local apenas para dados não sensíveis;
•	evitar chamadas repetidas à API;
•	debounce na busca textual;
•	carregar mapa somente quando necessário;
•	lidar com grandes quantidades de unidades;
•	utilizar paginação/virtualização se necessário.
________________________________________
26. MAPA E GEOCODIFICAÇÃO
Usar OpenStreetMap como base cartográfica.
Quando houver latitude/longitude oficial da unidade, utilizar diretamente.
Quando não houver coordenadas:
tentar geocodificação por endereço usando serviço compatível com OpenStreetMap, respeitando limites de uso e políticas do serviço.
Não fazer milhares de requisições individuais automaticamente.
Criar cache para geocodificação quando tecnicamente permitido.
________________________________________
27. SEGURANÇA
Nunca expor:
•	API tokens;
•	credenciais;
•	chaves privadas;
•	informações internas.
Validar respostas da API.
Tratar erros de rede.
Escapar conteúdo recebido da API antes de renderizar.
Não executar HTML recebido da API.
________________________________________
28. DIFERENCIAL DO VEMSUS
O aplicativo deve transmitir visualmente a ideia:
"Você não precisa peregrinar por várias unidades para descobrir onde existe determinado serviço."
A experiência ideal é:
O que você precisa?
        ↓
Vacinação
        ↓
Sua localização
        ↓
Unidades compatíveis
        ↓
Mapa + distância
        ↓
Carteira de serviços
        ↓
Como chegar
________________________________________
29. DADOS DEMONSTRATIVOS
Caso a API não possa ser acessada durante o desenvolvimento, criar um conjunto de dados mockados claramente separado da integração oficial.
Exemplo:
const MOCK_MODE = false;
Se MOCK_MODE === true, utilizar dados fictícios somente para demonstração.
A interface deve deixar claro:
"Modo demonstração — dados fictícios"
Nunca apresentar dados fictícios como dados oficiais.
________________________________________
30. EXPERIÊNCIA FINAL
A primeira tela deve permitir que uma pessoa que nunca utilizou o aplicativo consiga encontrar uma unidade em poucos passos.
Priorizar:
1.	busca;
2.	filtros;
3.	localização;
4.	compatibilidade do serviço;
5.	distância;
6.	carteira de serviços;
7.	orientação de acesso.
Não transformar o aplicativo em um portal complexo.
O VemSUS deve parecer uma ferramenta pública digital moderna, simples e confiável.
________________________________________
31. ENTREGA DO CÓDIGO
Gerar o aplicativo funcional completo.
Utilizar componentes reutilizáveis.
Organizar o código de maneira clara.
Incluir comentários apenas onde forem úteis.
Criar estados de loading, erro e vazio.
Garantir funcionamento em desktop e mobile.
Implementar o modo claro/escuro.
Implementar acessibilidade.
Implementar busca por texto.
Implementar busca por tags.
Implementar filtros.
Implementar modo infantil.
Implementar geolocalização.
Implementar mapa OpenStreetMap.
Implementar integração com a API de dados da Prefeitura do Recife.
Implementar fallback para dados demonstrativos sem mascará-los como oficiais.
Implementar área especial de orientação sobre o SAMU 192.
________________________________________
PRINCÍPIO FUNDAMENTAL
O VemSUS deve ser uma ferramenta de navegação no sistema de saúde, não uma ferramenta de diagnóstico.
A pergunta central do aplicativo é:
"Qual serviço você precisa e onde pode encontrá-lo?"
E não:
"Qual doença você tem?"
Priorize sempre clareza, acessibilidade, informação oficial e redução de deslocamentos desnecessários.

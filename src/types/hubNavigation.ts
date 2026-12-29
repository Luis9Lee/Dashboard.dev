export type HubModuleId =
  // Visão Estratégica
  | 'kpis'
  | 'executivo'
  | 'eficiencia'
  | 'previsoes'
  | 'todos-paineis'
  // Marketing e Dados
  | 'central-branding'
  | 'midia-performance'
  | 'inbound-seo'
  | 'redes-sociais'
  | 'meta-ads'
  | 'google-ads'
  | 'google-analytics'
  | 'search-console'
  | 'semrush'
  | 'rd-marketing'
  // Comercial e Inteligência
  | 'comercial-jornada'
  | 'relacionamento'
  | 'documentacao'
  | 'esteira-juridica'
  | 'acolhimento'
  | 'consultas-laudos'
  | 'movimentacoes-adv'
  | 'churn'
  | 'cohorts-clusters'
  // Operação Diária
  | 'operacional'
  | 'base-pacientes'
  | 'eventos-acoes'
  | 'mural-recados'
  | 'central-alertas'
  // Ferramentas
  | 'mapas'
  | 'relatorios'
  | 'automacoes'
  // Governança
  | 'qualidade-auditoria'
  | 'fontes-regras'
  | 'conciliacao'
  | 'cobertura-historica'
  | 'mapa-integracao';

export type KpiCategoryId = 'overview' | 'branding' | 'inbound' | 'performance';
export type ExecCategoryId =
  | 'overview'
  | 'branding'
  | 'site'
  | 'performance'
  | 'relacionamento'
  | 'answers';
export type EffCategoryId =
  | 'overview'
  | 'performance'
  | 'comercial'
  | 'branding'
  | 'produtividade';

export interface HubNavGroup {
  id: string;
  label: string;
  items: {
    id: HubModuleId;
    label: string;
    shortLabel?: string;
    badge?: 'live' | 'partial' | 'pending';
  }[];
}

export const HUB_NAV_GROUPS: HubNavGroup[] = [
  {
    id: 'estrategica',
    label: 'Visão Estratégica',
    items: [
      { id: 'kpis', label: 'Dashboard de KPIs', badge: 'live' },
      { id: 'executivo', label: 'Dashboard Executivo', badge: 'live' },
      { id: 'eficiencia', label: 'Dashboard de Gestão', badge: 'live' },
      { id: 'previsoes', label: 'Painel de Previsões', badge: 'live' },
      { id: 'todos-paineis', label: 'Todos os Painéis', badge: 'live' },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing e Dados',
    items: [
      { id: 'central-branding', label: 'Central de Branding', badge: 'live' },
      { id: 'midia-performance', label: 'Mídia e Performance', badge: 'live' },
      { id: 'inbound-seo', label: 'Inbound e SEO', badge: 'live' },
      { id: 'redes-sociais', label: 'Redes Sociais', badge: 'partial' },
      { id: 'meta-ads', label: 'Meta Ads', badge: 'live' },
      { id: 'google-ads', label: 'Google Ads', badge: 'pending' },
      { id: 'google-analytics', label: 'Google Analytics', badge: 'live' },
      { id: 'search-console', label: 'Search Console', badge: 'pending' },
      { id: 'semrush', label: 'Semrush', badge: 'live' },
      { id: 'rd-marketing', label: 'RD Marketing', badge: 'partial' },
    ],
  },
  {
    id: 'comercial',
    label: 'Comercial e Inteligência',
    items: [
      { id: 'comercial-jornada', label: 'Comercial e Jornada', badge: 'live' },
      { id: 'relacionamento', label: 'Relacionamento', badge: 'live' },
      { id: 'documentacao', label: 'Documentação', badge: 'pending' },
      { id: 'esteira-juridica', label: 'Esteira Jurídica', badge: 'live' },
      { id: 'acolhimento', label: 'Acolhimento', badge: 'pending' },
      { id: 'consultas-laudos', label: 'Consultas e Laudos', badge: 'partial' },
      { id: 'movimentacoes-adv', label: 'Movimentações ADV', badge: 'partial' },
      { id: 'churn', label: 'Churn', badge: 'pending' },
      { id: 'cohorts-clusters', label: 'Cohorts e Clusters', badge: 'pending' },
    ],
  },
  {
    id: 'operacao',
    label: 'Operação Diária',
    items: [
      { id: 'operacional', label: 'Painel Operacional', badge: 'live' },
      { id: 'base-pacientes', label: 'Base de Pacientes', badge: 'pending' },
      { id: 'eventos-acoes', label: 'Eventos e Ações', badge: 'partial' },
      { id: 'mural-recados', label: 'Mural de Recados', badge: 'live' },
      { id: 'central-alertas', label: 'Central de Alertas', badge: 'live' },
    ],
  },
  {
    id: 'ferramentas',
    label: 'Ferramentas',
    items: [
      { id: 'mapas', label: 'Mapas e UF', badge: 'partial' },
      { id: 'relatorios', label: 'Relatórios e PDF', badge: 'live' },
      { id: 'automacoes', label: 'Automações', badge: 'live' },
    ],
  },
  {
    id: 'governanca',
    label: 'Governança',
    items: [
      { id: 'qualidade-auditoria', label: 'Qualidade e Auditoria', badge: 'live' },
      { id: 'fontes-regras', label: 'Fontes e Regras', badge: 'live' },
      { id: 'conciliacao', label: 'Conciliação', badge: 'live' },
      { id: 'cobertura-historica', label: 'Cobertura Histórica', badge: 'live' },
      { id: 'mapa-integracao', label: 'Mapa de Integração', badge: 'live' },
    ],
  },
];

export const KPI_CATEGORIES: { id: KpiCategoryId; label: string }[] = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'branding', label: 'Branding' },
  { id: 'inbound', label: 'Inbound e dados' },
  { id: 'performance', label: 'Performance' },
];

export const EXEC_CATEGORIES: { id: ExecCategoryId; label: string }[] = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'branding', label: 'Marca e criativos' },
  { id: 'site', label: 'Site e conversão' },
  { id: 'performance', label: 'Investimento e comercial' },
  { id: 'relacionamento', label: 'Relacionamento e jurídico' },
  { id: 'answers', label: 'Respostas executivas' },
];

export const EFF_CATEGORIES: { id: EffCategoryId; label: string }[] = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'performance', label: 'Performance e aquisição' },
  { id: 'comercial', label: 'Eficiência comercial' },
  { id: 'branding', label: 'Branding' },
  { id: 'produtividade', label: 'Produtividade' },
];

export const HUB_MODULE_TITLES: Record<HubModuleId, string> = {
  kpis: 'Dashboard de KPIs · Grupo PD',
  executivo: 'Dashboard Executivo · Grupo PD / PP',
  eficiencia: 'Dashboard de Gestão · Grupo PD / PP',
  previsoes: 'Painel de Previsões · Grupo PD / PP',
  'todos-paineis': 'Todos os Painéis · Marketing Hub',
  'central-branding': 'Central de Branding · Grupo PD',
  'midia-performance': 'Mídia e Performance · Grupo PD / PP',
  'inbound-seo': 'Inbound e SEO · Grupo PD / PP',
  'redes-sociais': 'Redes Sociais · Instagram',
  'meta-ads': 'Meta Ads · Criativos e Estreias',
  'google-ads': 'Google Ads · Grupo PD / PP',
  'google-analytics': 'Google Analytics · GA4',
  'search-console': 'Search Console · SEO',
  semrush: 'Semrush · Share of Search',
  'rd-marketing': 'RD Marketing · LPs e Leads',
  'comercial-jornada': 'Painel Comercial e Jornada',
  relacionamento: 'Relacionamento · Grupo PD / PP',
  documentacao: 'Documentação · Grupo PD / PP',
  'esteira-juridica': 'Esteira Jurídica · Grupo PD / PP',
  acolhimento: 'Acolhimento · Grupo PD / PP',
  'consultas-laudos': 'Consultas e Laudos · Grupo PD / PP',
  'movimentacoes-adv': 'Movimentações ADV · Grupo PD / PP',
  churn: 'Churn e Retenção',
  'cohorts-clusters': 'Cohorts e Clusters',
  operacional: 'Painel Operacional · Grupo PD / PP',
  'base-pacientes': 'Base de Pacientes',
  'eventos-acoes': 'Eventos e Ações Especiais',
  'mural-recados': 'Mural de Recados',
  'central-alertas': 'Central de Alertas',
  mapas: 'Mapas de Demanda e Concorrência UF',
  relatorios: 'Relatórios e Apresentações',
  automacoes: 'Automações e IA',
  'qualidade-auditoria': 'Qualidade e Auditoria',
  'fontes-regras': 'Fontes e Regras',
  conciliacao: 'Conciliação entre Fontes',
  'cobertura-historica': 'Cobertura Histórica',
  'mapa-integracao': 'Mapa de Integração',
};

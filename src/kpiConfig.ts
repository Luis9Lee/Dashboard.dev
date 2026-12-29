export type AreaId = 'branding' | 'inbound' | 'performance';

export interface AreaConfig {
  id: AreaId;
  title: string;
  bgColor: string; // e.g. '#7FA6DA', '#B3AFE0', '#9ED6EE'
  borderColor: string;
}

export const AREAS: Record<AreaId, AreaConfig> = {
  branding: {
    id: 'branding',
    title: 'Branding',
    bgColor: '#7FA6DA',
    borderColor: '#6086BD',
  },
  inbound: {
    id: 'inbound',
    title: 'Inbound e Dados',
    bgColor: '#B3AFE0',
    borderColor: '#9893CF',
  },
  performance: {
    id: 'performance',
    title: 'Performance',
    bgColor: '#9ED6EE',
    borderColor: '#7AC0DC',
  },
};

export type SheetTabName =
  | 'BRANDING E EVENTOS'
  | 'PERFORMANCE E INBOUND MARKETING'
  | 'COMERCIAL'
  | 'RELACIONAMENTO';

export const SHEET_TABS: SheetTabName[] = [
  'BRANDING E EVENTOS',
  'PERFORMANCE E INBOUND MARKETING',
  'COMERCIAL',
  'RELACIONAMENTO',
];

export const SPREADSHEET_ID = '17GcJoLkwP-CyzRHDVBV2K_sQiMLR5b0OPuH2Q7TVi94';
export const SPREADSHEET_URL =
  'https://docs.google.com/spreadsheets/d/17GcJoLkwP-CyzRHDVBV2K_sQiMLR5b0OPuH2Q7TVi94/edit';

// Leitura pública via Google Apps Script (sem login / OAuth / preflight CORS)
export const DATA_API_BASE_URL =
  'https://script.google.com/macros/s/AKfycbxbNQhk25YBi4brP4bVI3A-hPWqlpuKfsp5Px3_wzTHQFCYPMszd01jfSZXtb539aLD/exec';
export const DATA_API_TOKEN = 'r3Xd7hrcXdHWAFmzNEXxIj3o8fEucdtDzFcjuslJ';
export const DATA_API_URL = `${DATA_API_BASE_URL}?token=${DATA_API_TOKEN}`;
export const DATA_API_ALL_URL = `${DATA_API_BASE_URL}?token=${DATA_API_TOKEN}&view=all`;

export type CardFormat = 'integer' | 'percent' | 'currency' | 'hours' | 'bars' | 'composite';
export type CardType = 'progress' | 'rate' | 'bars' | 'automations' | 'investment';
export type BestDirection = 'higher' | 'lower';

export interface KPIGoal {
  cardId: number;
  value: number;
  validFrom: string; // 'YYYY-MM'
  direction: BestDirection;
}

// Goals defined in Section 4. Metas continue until replaced.
export const KPI_GOALS: KPIGoal[] = [
  { cardId: 1, value: 1000, validFrom: '2026-01', direction: 'higher' },
  { cardId: 2, value: 23200, validFrom: '2026-01', direction: 'higher' },
  { cardId: 3, value: 0.03, validFrom: '2026-01', direction: 'higher' },
  { cardId: 4, value: 9000, validFrom: '2026-01', direction: 'higher' },
  { cardId: 6, value: 15, validFrom: '2026-01', direction: 'higher' },
  { cardId: 9, value: 145, validFrom: '2026-01', direction: 'higher' },
  { cardId: 10, value: 0.70, validFrom: '2026-01', direction: 'higher' },
  { cardId: 11, value: 11, validFrom: '2026-01', direction: 'higher' },
  { cardId: 12, value: 1155.00, validFrom: '2026-01', direction: 'lower' },
  { cardId: 13, value: 48, validFrom: '2026-01', direction: 'higher' },
  { cardId: 15, value: 20, validFrom: '2026-01', direction: 'higher' },
  { cardId: 17, value: 100000, validFrom: '2026-01', direction: 'lower' },
];

export interface ColumnMapping {
  tab: SheetTabName;
  header: string;
  aliases?: string[];
  role?: string;
  optional?: boolean;
}

export type CalculationGroup = 'ultima_linha' | 'acumulado_do_mes' | 'acumulado_total';

export interface KPICardConfig {
  id: number;
  area: AreaId;
  title: string;
  subtitle?: string;
  type: CardType;
  format: CardFormat;
  bestDirection: BestDirection;
  tab: SheetTabName;
  columns: ColumnMapping[];
  calculationRule: string;
  originDescription: string;
  group: CalculationGroup;
}

export const KPI_CARDS: KPICardConfig[] = [
  {
    id: 1,
    area: 'branding',
    title: 'Seguidores ganhos',
    type: 'progress',
    format: 'integer',
    bestDirection: 'higher',
    tab: 'BRANDING E EVENTOS',
    columns: [
      {
        tab: 'BRANDING E EVENTOS',
        header: 'Seguidores totais ganhos (Instagram)',
      },
    ],
    calculationRule: 'Grupo B — Acumulado do mês: soma de todas as linhas de seguidores totais ganhos no mês',
    originDescription: 'Aba: BRANDING E EVENTOS | Coluna: Seguidores totais ganhos (Instagram)',
    group: 'acumulado_do_mes',
  },
  {
    id: 2,
    area: 'branding',
    title: 'Engajamento',
    type: 'progress',
    format: 'integer',
    bestDirection: 'higher',
    tab: 'BRANDING E EVENTOS',
    columns: [
      {
        tab: 'BRANDING E EVENTOS',
        header: 'Engajamento total (Instagram)',
      },
    ],
    calculationRule: 'Grupo B — Acumulado do mês: soma de todas as linhas de engajamento total no mês',
    originDescription: 'Aba: BRANDING E EVENTOS | Coluna: Engajamento total (Instagram)',
    group: 'acumulado_do_mes',
  },
  {
    id: 3,
    area: 'branding',
    title: 'Taxa de engajamento',
    type: 'rate',
    format: 'percent',
    bestDirection: 'higher',
    tab: 'BRANDING E EVENTOS',
    columns: [
      {
        tab: 'BRANDING E EVENTOS',
        header: 'Taxa de engajamento (Instagram)',
      },
    ],
    calculationRule: 'Grupo A — Última linha: valor da data mais recente do mês selecionado (se houver duas linhas na mesma data, vale a mais abaixo)',
    originDescription: 'Aba: BRANDING E EVENTOS | Coluna: Taxa de engajamento (Instagram)',
    group: 'ultima_linha',
  },
  {
    id: 4,
    area: 'inbound',
    title: 'Visitas no site',
    type: 'progress',
    format: 'integer',
    bestDirection: 'higher',
    tab: 'PERFORMANCE E INBOUND MARKETING',
    columns: [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Acesso ao site',
      },
    ],
    calculationRule: 'Grupo B — Acumulado do mês: soma de todos os acessos ao site no mês',
    originDescription: 'Aba: PERFORMANCE E INBOUND MARKETING | Coluna: Acesso ao site',
    group: 'acumulado_do_mes',
  },
  {
    id: 5,
    area: 'inbound',
    title: 'Visitas por origem',
    type: 'bars',
    format: 'bars',
    bestDirection: 'higher',
    tab: 'PERFORMANCE E INBOUND MARKETING',
    columns: [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Porcetagem de visitas organicas',
        aliases: ['Porcentagem de visitas orgânicas', 'Porcentagem de visitas organicas'],
        role: 'organic_pct',
      },
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Porcetagem de visitas pagas',
        aliases: ['Porcentagem de visitas pagas'],
        role: 'paid_pct',
      },
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Acesso ao site',
        role: 'total_visits',
      },
    ],
    calculationRule:
      'Percentual pago segue a última linha e o restante das visitas é atribuído ao Orgânico (não existe "Outros"), aplicados ao acumulado de visitas do mês',
    originDescription:
      'Aba: PERFORMANCE E INBOUND MARKETING | Colunas: Porcetagem de visitas organicas, Porcetagem de visitas pagas, Acesso ao site',
    group: 'acumulado_do_mes',
  },
  {
    id: 6,
    area: 'inbound',
    title: 'Top 3 Ranking SEO',
    type: 'rate',
    format: 'integer',
    bestDirection: 'higher',
    tab: 'PERFORMANCE E INBOUND MARKETING',
    columns: [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'SEO',
      },
    ],
    calculationRule: 'Grupo A — Última linha: valor da data mais recente do mês selecionado (se houver duas linhas na mesma data, vale a mais abaixo)',
    originDescription: 'Aba: PERFORMANCE E INBOUND MARKETING | Coluna: SEO',
    group: 'ultima_linha',
  },
  {
    id: 7,
    area: 'inbound',
    title: 'Automações criadas',
    type: 'automations',
    format: 'integer',
    bestDirection: 'higher',
    tab: 'PERFORMANCE E INBOUND MARKETING',
    columns: [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Automções criadas',
        aliases: ['Automações criadas'],
        role: 'automations_created',
      },
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'acumulo de tempo econimizado',
        aliases: ['Acúmulo de tempo economizado', 'acumulo de tempo economizado'],
        role: 'time_saved',
      },
    ],
    calculationRule:
      'Acumulado total: soma de todas as linhas da planilha até o fim do mês selecionado (não zera no dia 1)',
    originDescription:
      'Aba: PERFORMANCE E INBOUND MARKETING | Colunas: Automções criadas e acumulo de tempo econimizado',
    group: 'acumulado_total',
  },
  {
    id: 8,
    area: 'inbound',
    title: 'Tempo economizado',
    type: 'automations',
    format: 'hours',
    bestDirection: 'higher',
    tab: 'PERFORMANCE E INBOUND MARKETING',
    columns: [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'acumulo de tempo econimizado',
        aliases: ['Acúmulo de tempo economizado', 'acumulo de tempo economizado'],
      },
    ],
    calculationRule:
      'Acumulado total: soma de todas as linhas de tempo economizado convertidas em horas até o fim do mês selecionado (não zera no dia 1)',
    originDescription:
      'Aba: PERFORMANCE E INBOUND MARKETING | Coluna: acumulo de tempo econimizado',
    group: 'acumulado_total',
  },
  {
    id: 9,
    area: 'performance',
    title: 'Leads qualificados',
    type: 'progress',
    format: 'integer',
    bestDirection: 'higher',
    tab: 'PERFORMANCE E INBOUND MARKETING',
    columns: [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'quantidade de leads',
      },
    ],
    calculationRule: 'Grupo B — Acumulado do mês: soma da coluna quantidade de leads no mês',
    originDescription:
      'Aba: PERFORMANCE E INBOUND MARKETING | Coluna: quantidade de leads',
    group: 'acumulado_do_mes',
  },
  {
    id: 10,
    area: 'performance',
    title: 'Taxa de qualificados',
    type: 'rate',
    format: 'percent',
    bestDirection: 'higher',
    tab: 'PERFORMANCE E INBOUND MARKETING',
    columns: [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Leads qualificados',
        aliases: ['Leads qualificados (é um %)', 'Leads qualificados (%)'],
      },
    ],
    calculationRule: 'Grupo A — Última linha: valor da data mais recente do mês selecionado (se houver duas linhas na mesma data, vale a mais abaixo)',
    originDescription:
      'Aba: PERFORMANCE E INBOUND MARKETING | Coluna: Leads qualificados',
    group: 'ultima_linha',
  },
  {
    id: 11,
    area: 'performance',
    title: 'Leads extra digital',
    type: 'progress',
    format: 'integer',
    bestDirection: 'higher',
    tab: 'COMERCIAL',
    columns: [
      {
        tab: 'COMERCIAL',
        header: 'Leads extra digital',
      },
    ],
    calculationRule: 'Grupo B — Acumulado do mês: soma de Leads extra digital no mês',
    originDescription: 'Aba: COMERCIAL | Coluna: Leads extra digital',
    group: 'acumulado_do_mes',
  },
  {
    id: 12,
    area: 'performance',
    title: 'CAC',
    type: 'rate',
    format: 'currency',
    bestDirection: 'lower',
    tab: 'PERFORMANCE E INBOUND MARKETING',
    columns: [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'CAC',
      },
    ],
    calculationRule: 'Grupo A — Última linha: valor da data mais recente do mês selecionado (menor é melhor)',
    originDescription: 'Aba: PERFORMANCE E INBOUND MARKETING | Coluna: CAC',
    group: 'ultima_linha',
  },
  {
    id: 13,
    area: 'performance',
    title: 'Reuniões',
    type: 'progress',
    format: 'integer',
    bestDirection: 'higher',
    tab: 'COMERCIAL',
    columns: [
      {
        tab: 'COMERCIAL',
        header: 'Número de reuniões',
        aliases: ['Numero de reunioes'],
      },
    ],
    calculationRule: 'Grupo B — Acumulado do mês: soma do Número de reuniões no mês',
    originDescription: 'Aba: COMERCIAL | Coluna: Número de reuniões',
    group: 'acumulado_do_mes',
  },
  {
    id: 14,
    area: 'performance',
    title: 'Reuniões por centro',
    type: 'bars',
    format: 'bars',
    bestDirection: 'higher',
    tab: 'COMERCIAL',
    columns: [
      {
        tab: 'COMERCIAL',
        header: 'PD',
        role: 'pd',
      },
      {
        tab: 'COMERCIAL',
        header: 'PP',
        role: 'pp',
      },
      {
        tab: 'COMERCIAL',
        header: 'Número de reuniões',
        aliases: ['Numero de reunioes'],
        role: 'total_meetings',
      },
    ],
    calculationRule:
      'Grupo B — Acumulado do mês: PD = soma(PD COMERCIAL); PP = soma(PP COMERCIAL); Sem centro = Total reuniões - PD - PP (se > 0)',
    originDescription: 'Aba: COMERCIAL | Colunas: PD, PP e Número de reuniões',
    group: 'acumulado_do_mes',
  },
  {
    id: 15,
    area: 'performance',
    title: 'Cards enviados',
    type: 'progress',
    format: 'integer',
    bestDirection: 'higher',
    tab: 'RELACIONAMENTO',
    columns: [
      {
        tab: 'RELACIONAMENTO',
        header: 'Cards enviados',
      },
    ],
    calculationRule: 'Grupo B — Acumulado do mês: soma de Cards enviados no mês',
    originDescription: 'Aba: RELACIONAMENTO | Coluna: Cards enviados',
    group: 'acumulado_do_mes',
  },
  {
    id: 16,
    area: 'performance',
    title: 'Cards por centro',
    type: 'bars',
    format: 'bars',
    bestDirection: 'higher',
    tab: 'RELACIONAMENTO',
    columns: [
      {
        tab: 'RELACIONAMENTO',
        header: 'PD',
        role: 'pd',
      },
      {
        tab: 'RELACIONAMENTO',
        header: 'PP',
        role: 'pp',
      },
    ],
    calculationRule: 'Grupo B — Acumulado do mês: PD = soma(PD RELACIONAMENTO); PP = soma(PP RELACIONAMENTO)',
    originDescription: 'Aba: RELACIONAMENTO | Colunas: PD e PP (da aba RELACIONAMENTO)',
    group: 'acumulado_do_mes',
  },
  {
    id: 17,
    area: 'performance',
    title: 'Investimento total do mês',
    type: 'investment',
    format: 'currency',
    bestDirection: 'lower',
    tab: 'PERFORMANCE E INBOUND MARKETING',
    columns: [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Valor investido no PD',
        aliases: ['Valor investido  no  PD', 'Valor investido no PD '],
        role: 'pd',
      },
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Valor investido no PP',
        aliases: ['Valor investido  no  PP', 'Valor investido no PP '],
        role: 'pp',
      },
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Valor investido de investimento geral sem captura - PD',
        aliases: [
          'Valor investido de investimento geral sem captura - PD',
          'Valor investido de investimento geral sem captura – PD',
          'Valor investido  de  investimento geral sem captura - PD',
          'Valor investido de investimento geral sem captura - PD ',
        ],
        role: 'pd_sem_captura',
        optional: true,
      },
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Valor investido de investimento geral sem captura - PP',
        aliases: [
          'Valor investido de investimento geral sem captura - PP',
          'Valor investido de investimento geral sem captura – PP',
          'Valor investido  de  investimento geral sem captura - PP',
          'Valor investido de investimento geral sem captura - PP ',
        ],
        role: 'pp_sem_captura',
        optional: true,
      },
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        header: 'Valor investido no Grupo PD',
        aliases: ['Valor investido  no Grupo PD', 'Valor investido no Grupo PD '],
        role: 'grupo_pd',
      },
    ],
    calculationRule:
      'Investimento total = soma(PD) + soma(PP) + soma(sem captura PD) + soma(sem captura PP). CAC = soma(PD) + soma(PP). Grupo B acumulado do mês. Grupo PD é métrica independente fora do total.',
    originDescription:
      'Aba: PERFORMANCE E INBOUND MARKETING | Colunas: Valor investido no PD, Valor investido no PP, Valor investido de investimento geral sem captura - PD, Valor investido de investimento geral sem captura - PP e Valor investido no Grupo PD',
    group: 'acumulado_do_mes',
  },
];

export const DATE_COLUMN_CONFIG: Record<SheetTabName, { header: string; aliases: string[] }> = {
  'BRANDING E EVENTOS': {
    header: 'Data de registro (branding)',
    aliases: ['Data de registro (branding) (A)', 'Data de registro branding'],
  },
  'PERFORMANCE E INBOUND MARKETING': {
    header: 'Data de registro (performance)',
    aliases: ['Data de registro (performance) (A)', 'Data de registro performance'],
  },
  COMERCIAL: {
    header: 'Data de registro (comercial)',
    aliases: ['Data de registro (comercial) (A)', 'Data de registro comercial'],
  },
  RELACIONAMENTO: {
    header: 'Data de registro (relacionamento)',
    aliases: ['Data de registro (relacionamento) (A)', 'Data de registro relacionamento'],
  },
};

/**
 * Returns the effective goal for a given card in a given month ('YYYY-MM').
 * Rules: Metas are inherited until replaced by a newer entry with validFrom <= targetMonth.
 */
export function getGoalForMonth(cardId: number, targetMonth: string): KPIGoal | null {
  const matches = KPI_GOALS.filter(
    (g) => g.cardId === cardId && g.validFrom <= targetMonth
  ).sort((a, b) => b.validFrom.localeCompare(a.validFrom));

  return matches.length > 0 ? matches[0] : null;
}

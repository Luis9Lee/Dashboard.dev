import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Database,
  FileBarChart2,
  FileCheck2,
  FileText,
  FolderKanban,
  Gauge,
  Globe,
  HeartHandshake,
  LayoutGrid,
  Layers,
  LineChart,
  MapPin,
  Megaphone,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingUp,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  EFF_CATEGORIES,
  EffCategoryId,
  EXEC_CATEGORIES,
  ExecCategoryId,
  HUB_NAV_GROUPS,
  HubModuleId,
  KPI_CATEGORIES,
  KpiCategoryId,
} from '../../types/hubNavigation';

const MODULE_ICONS: Record<HubModuleId, React.ComponentType<{ className?: string }>> = {
  kpis: Gauge,
  executivo: BarChart3,
  eficiencia: Activity,
  previsoes: TrendingUp,
  'todos-paineis': LayoutGrid,
  'central-branding': Megaphone,
  'midia-performance': LineChart,
  'inbound-seo': Globe,
  'redes-sociais': Share2,
  'meta-ads': Sparkles,
  'google-ads': Search,
  'google-analytics': BarChart3,
  'search-console': Search,
  semrush: Compass,
  'rd-marketing': FolderKanban,
  'comercial-jornada': Briefcase,
  relacionamento: HeartHandshake,
  documentacao: FileText,
  'esteira-juridica': Scale,
  acolhimento: Users,
  'consultas-laudos': Stethoscope,
  'movimentacoes-adv': FileCheck2,
  churn: UserMinus,
  'cohorts-clusters': Layers,
  operacional: Activity,
  'base-pacientes': Users,
  'eventos-acoes': CalendarClock,
  'mural-recados': MessageSquare,
  'central-alertas': Bell,
  mapas: MapPin,
  relatorios: FileBarChart2,
  automacoes: CheckSquare,
  'qualidade-auditoria': ShieldCheck,
  'fontes-regras': BookOpen,
  conciliacao: CheckSquare,
  'cobertura-historica': Database,
  'mapa-integracao': Layers,
};

interface Props {
  activeModule: HubModuleId;
  onSelectModule: (id: HubModuleId) => void;
  kpiCategory: KpiCategoryId;
  onSelectKpiCategory: (cat: KpiCategoryId) => void;
  execCategory: ExecCategoryId;
  onSelectExecCategory: (cat: ExecCategoryId) => void;
  effCategory: EffCategoryId;
  onSelectEffCategory: (cat: EffCategoryId) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  alertCount?: number;
}

export const MarketingHubSidebar: React.FC<Props> = ({
  activeModule,
  onSelectModule,
  kpiCategory,
  onSelectKpiCategory,
  execCategory,
  onSelectExecCategory,
  effCategory,
  onSelectEffCategory,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  alertCount = 0,
}) => {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    estrategica: true,
    marketing: true,
    comercial: false,
    operacao: false,
    ferramentas: false,
    governanca: true,
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleModuleClick = (id: HubModuleId) => {
    onSelectModule(id);
    onCloseMobile();
  };

  const renderSubmenu = (moduleId: HubModuleId) => {
    if (isCollapsed || activeModule !== moduleId) return null;

    if (moduleId === 'kpis') {
      return (
        <div className="mh-submenu" role="group" aria-label="Categorias do Dashboard de KPIs">
          {KPI_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectKpiCategory(cat.id);
                onCloseMobile();
              }}
              className={`mh-submenu-btn ${kpiCategory === cat.id ? 'active' : ''}`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      );
    }

    if (moduleId === 'executivo') {
      return (
        <div className="mh-submenu" role="group" aria-label="Categorias do Dashboard Executivo">
          {EXEC_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectExecCategory(cat.id);
                onCloseMobile();
              }}
              className={`mh-submenu-btn ${execCategory === cat.id ? 'active' : ''}`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      );
    }

    if (moduleId === 'eficiencia') {
      return (
        <div className="mh-submenu" role="group" aria-label="Categorias do Dashboard de Gestão">
          {EFF_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectEffCategory(cat.id);
                onCloseMobile();
              }}
              className={`mh-submenu-btn ${effCategory === cat.id ? 'active' : ''}`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      );
    }

    return null;
  };

  const sidebarBody = (
    <aside
      className={`mh-sidebar ${isCollapsed ? 'is-collapsed' : ''} ${
        isMobileOpen ? 'is-mobile-open' : ''
      }`}
      aria-label="Navegação principal do Marketing Hub"
    >
      {/* Logotipo centralizado e sem cortes */}
      <div className="mh-sidebar-brand">
        <button
          type="button"
          onClick={() => handleModuleClick('kpis')}
          className="mh-logo-btn"
          title="Marketing Hub — Grupo PD / PP"
        >
          <div className="mh-logo-mark" aria-hidden="true">
            <span className="mh-logo-pd">PD</span>
          </div>
          {!isCollapsed && (
            <div className="mh-logo-copy">
              <span className="mh-logo-title">Marketing Hub</span>
              <span className="mh-logo-sub">Grupo PD / PP</span>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="mh-mobile-close-btn"
          aria-label="Fechar menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navegação agrupada */}
      <nav className="mh-sidebar-nav">
        {HUB_NAV_GROUPS.map((group) => {
          const isGroupOpen = isCollapsed || openGroups[group.id] !== false;
          const hasActiveInGroup = group.items.some((item) => item.id === activeModule);
          const expanded = isGroupOpen || hasActiveInGroup;

          return (
            <div key={group.id} className="mh-nav-group">
              {!isCollapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="mh-nav-group-title"
                  aria-expanded={expanded}
                >
                  <span>{group.label}</span>
                  {expanded ? (
                    <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                  )}
                </button>
              )}

              {expanded && (
                <div className="mh-nav-items">
                  {group.items.map((item) => {
                    const Icon = MODULE_ICONS[item.id];
                    const isActive = activeModule === item.id;
                    const showAlertCount = item.id === 'central-alertas' && alertCount > 0;

                    return (
                      <div key={item.id} className="mh-nav-entry">
                        <button
                          type="button"
                          onClick={() => handleModuleClick(item.id)}
                          className={`mh-nav-btn ${isActive ? 'active' : ''}`}
                          title={isCollapsed ? item.label : undefined}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {!isCollapsed && (
                            <>
                              <span className="mh-nav-label">{item.label}</span>
                              {showAlertCount ? (
                                <span className="mh-nav-count">{alertCount}</span>
                              ) : item.badge === 'pending' ? (
                                <span
                                  className="mh-nav-state"
                                  title="Aguardando conexão de fonte adicional"
                                >
                                  —
                                </span>
                              ) : null}
                            </>
                          )}
                        </button>
                        {renderSubmenu(item.id)}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Controle de minimizar menu */}
      <div className="mh-sidebar-footer">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="mh-collapse-btn"
          title={isCollapsed ? 'Expandir menu lateral' : 'Minimizar menu lateral'}
          aria-label={isCollapsed ? 'Expandir menu lateral' : 'Minimizar menu lateral'}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <>
              <PanelLeftClose className="w-4 h-4" />
              <span>Minimizar menu</span>
              <ChevronLeft className="w-3.5 h-3.5 ml-auto opacity-60" />
            </>
          )}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {isMobileOpen && (
        <div
          className="mh-sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      {sidebarBody}
    </>
  );
};

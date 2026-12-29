import React from 'react';

export type ActiveDashboard = 'kpis' | 'executivo' | 'eficiencia';

interface Props {
  active: ActiveDashboard;
  onChange: (next: ActiveDashboard) => void;
  compact?: boolean;
}

export const DashboardSwitcher: React.FC<Props> = ({ active, onChange, compact = false }) => {
  const items: { id: ActiveDashboard; label: string }[] = [
    { id: 'kpis', label: 'KPIs' },
    { id: 'executivo', label: 'Executivo' },
    { id: 'eficiencia', label: 'Gestão' },
  ];

  return (
    <nav className="dash-switcher" aria-label="Alternar painel">
      {items.map((item) => {
        const isActive = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-pressed={isActive}
            className={`dash-switcher-btn ${isActive ? 'active' : ''}`}
            style={compact ? { padding: '5px 10px', fontSize: '12px' } : undefined}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
};

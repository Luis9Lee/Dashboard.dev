import React, { useState } from 'react';
import { X, AlertTriangle, CheckCircle2, AlertOctagon, Sheet, Filter } from 'lucide-react';
import { DataQualityReport } from '../data/parse';
import { SPREADSHEET_ID, SPREADSHEET_URL } from '../kpiConfig';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  report: DataQualityReport;
  lastUpdated: Date | null;
}

export const DataQualityModal: React.FC<Props> = ({
  isOpen,
  onClose,
  report,
  lastUpdated,
}) => {
  const [selectedTabFilter, setSelectedTabFilter] = useState<string>('all');

  if (!isOpen) return null;

  const timeFormatted = lastUpdated
    ? lastUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : 'Ainda não realizada';

  const ignoredCellsList = report.ignoredCells || [];
  const filteredIgnored =
    selectedTabFilter === 'all'
      ? ignoredCellsList
      : ignoredCellsList.filter((c) => c.tab === selectedTabFilter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-['Montserrat',sans-serif]">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="p-6 border-b border-gray-100 flex items-start justify-between bg-gray-50/60">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle className={`w-5 h-5 ${ignoredCellsList.length > 0 ? 'text-amber-500' : 'text-emerald-500'}`} />
              <h2 className="text-xl font-bold text-gray-900">Auditoria de Qualidade dos Dados</h2>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Verificação determinística de células lidas da planilha Google Sheets.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* Top Banner: Nome da planilha e Horário da última leitura */}
          <div className="p-4 rounded-xl border bg-blue-50/70 border-blue-200 text-blue-950 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sheet className="w-5 h-5 text-blue-700" />
                <span className="font-bold text-sm text-blue-900">
                  Planilha: Metas de KPIs
                </span>
              </div>
              <a
                href={SPREADSHEET_URL}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-blue-700 underline hover:text-blue-900"
              >
                Abrir no Google Sheets
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-800">
              <div>
                ID: <code className="font-mono bg-white/80 px-1.5 py-0.5 rounded text-blue-900">{SPREADSHEET_ID}</code>
              </div>
              <div>
                Horário da última leitura: <strong className="font-semibold text-blue-950">{timeFormatted}</strong>
              </div>
            </div>
          </div>

          {/* Quantas linhas válidas foram lidas em cada aba */}
          <div>
            <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5">
              Linhas Válidas Lidas por Aba
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 flex items-center justify-between">
                <span className="font-medium text-gray-800">BRANDING E EVENTOS</span>
                <span className="font-bold text-gray-950 bg-white px-2.5 py-1 rounded shadow-2xs">
                  {report.processedRowCount['BRANDING E EVENTOS'] ?? 0} linhas
                </span>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 flex items-center justify-between">
                <span className="font-medium text-gray-800 truncate max-w-[170px]" title="PERFORMANCE E INBOUND MARKETING">
                  PERFORMANCE E INBOUND
                </span>
                <span className="font-bold text-gray-950 bg-white px-2.5 py-1 rounded shadow-2xs">
                  {report.processedRowCount['PERFORMANCE E INBOUND MARKETING'] ?? 0} linhas
                </span>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 flex items-center justify-between">
                <span className="font-medium text-gray-800">COMERCIAL</span>
                <span className="font-bold text-gray-950 bg-white px-2.5 py-1 rounded shadow-2xs">
                  {report.processedRowCount['COMERCIAL'] ?? 0} linhas
                </span>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 flex items-center justify-between">
                <span className="font-medium text-gray-800">RELACIONAMENTO</span>
                <span className="font-bold text-gray-950 bg-white px-2.5 py-1 rounded shadow-2xs">
                  {report.processedRowCount['RELACIONAMENTO'] ?? 0} linhas
                </span>
              </div>
            </div>
          </div>

          {/* Missing Columns (se houver) */}
          {report.missingColumns.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <AlertOctagon className="w-4 h-4 text-red-500" /> Colunas Não Encontradas ({report.missingColumns.length})
              </h3>
              <div className="space-y-2">
                {report.missingColumns.map((mc, idx) => (
                  <div key={idx} className="bg-red-50 p-3 rounded-lg border border-red-200 text-xs text-red-800">
                    <div className="font-bold">Aba: {mc.tab}</div>
                    <div>Coluna: <code className="font-mono bg-white px-1.5 py-0.5 rounded">{mc.column}</code></div>
                    {mc.cardTitle && <div className="text-red-600 mt-1">Impacta o card: {mc.cardTitle}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LISTA DE CÉLULAS IGNORADAS: aba, número da linha, coluna, conteúdo bruto e motivo */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Células Ignoradas ({ignoredCellsList.length})
              </h3>

              {/* Filtro por aba */}
              {ignoredCellsList.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-gray-600">
                  <Filter className="w-3.5 h-3.5 text-gray-400" />
                  <select
                    value={selectedTabFilter}
                    onChange={(e) => setSelectedTabFilter(e.target.value)}
                    className="bg-gray-100 rounded px-2 py-1 text-[11px] font-medium text-gray-800 border border-gray-200 focus:outline-hidden"
                  >
                    <option value="all">Todas as abas</option>
                    <option value="BRANDING E EVENTOS">BRANDING E EVENTOS</option>
                    <option value="PERFORMANCE E INBOUND MARKETING">PERFORMANCE E INBOUND</option>
                    <option value="COMERCIAL">COMERCIAL</option>
                    <option value="RELACIONAMENTO">RELACIONAMENTO</option>
                  </select>
                </div>
              )}
            </div>

            {ignoredCellsList.length === 0 ? (
              <div className="text-xs text-emerald-800 bg-emerald-50/70 p-3 rounded-lg border border-emerald-100 flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Nenhuma célula foi ignorada por ausência de data válida ou formato não numérico.
              </div>
            ) : (
              <div className="overflow-x-auto border border-gray-200 rounded-lg bg-white shadow-2xs max-h-64 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-100 text-gray-700 font-semibold border-b border-gray-200 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3">Aba</th>
                      <th className="py-2.5 px-3">Linha</th>
                      <th className="py-2.5 px-3">Coluna</th>
                      <th className="py-2.5 px-3">Conteúdo Bruto</th>
                      <th className="py-2.5 px-3">Motivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-mono text-[11px]">
                    {filteredIgnored.map((cell, idx) => (
                      <tr key={idx} className="hover:bg-amber-50/40">
                        <td className="py-2 px-3 text-gray-800 font-sans font-medium whitespace-nowrap">
                          {cell.tab}
                        </td>
                        <td className="py-2 px-3 text-gray-500 whitespace-nowrap">
                          #{cell.rowIndex}
                        </td>
                        <td className="py-2 px-3 text-gray-700 font-sans whitespace-nowrap truncate max-w-[160px]" title={cell.column}>
                          {cell.column}
                        </td>
                        <td className="py-2 px-3 text-gray-900 whitespace-nowrap max-w-[140px] truncate" title={String(cell.rawValue)}>
                          {cell.rawValue === '' || cell.rawValue === null || cell.rawValue === undefined
                            ? '<vazio>'
                            : String(cell.rawValue)}
                        </td>
                        <td className="py-2 px-3 text-amber-800 font-sans font-medium whitespace-nowrap">
                          {cell.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

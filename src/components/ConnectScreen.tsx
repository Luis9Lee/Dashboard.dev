import React from 'react';
import { Sheet, ShieldCheck } from 'lucide-react';
import { SPREADSHEET_ID, SPREADSHEET_URL } from '../kpiConfig';

interface Props {
  onSignIn: () => void;
  isLoading: boolean;
  errorMessage?: string | null;
}

export const ConnectScreen: React.FC<Props> = ({ onSignIn, isLoading, errorMessage }) => {
  return (
    <div className="fixed inset-0 bg-[#E8EFF8] flex items-center justify-center p-6 select-none font-['Montserrat',sans-serif]">
      <div className="bg-white rounded-3xl shadow-xl max-w-md w-full p-8 border border-blue-100 flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-200">
        {/* Brand Icon */}
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#1F5FAD] to-[#0E3F8F] flex items-center justify-center text-white font-black text-2xl mb-6 shadow-md shadow-blue-900/10">
          PD
        </div>

        {/* Title */}
        <h1 className="text-2xl font-bold text-gray-900 leading-snug">
          Conecte ao Google Sheets para carregar os dados
        </h1>

        <p className="text-sm text-gray-600 mt-3 leading-relaxed">
          Para exibir o painel de KPIs mensais do Grupo PD, autentique sua conta com permissão de leitura da planilha oficial.
        </p>

        {/* Spreadsheet Info */}
        <div className="w-full bg-[#E8EFF8]/70 border border-blue-200/80 rounded-xl p-3.5 my-6 text-left text-xs text-gray-700">
          <div className="flex items-center gap-2 font-bold text-blue-950 mb-1">
            <Sheet className="w-4 h-4 text-blue-700" />
            <span>Planilha: Metas de KPIs</span>
          </div>
          <div className="text-gray-500 font-mono text-[11px] truncate" title={SPREADSHEET_ID}>
            ID: {SPREADSHEET_ID}
          </div>
        </div>

        {/* Error message if any */}
        {errorMessage && (
          <div className="w-full bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl mb-4 text-left">
            {errorMessage}
          </div>
        )}

        {/* Official Google Sign-In Button */}
        <button
          onClick={onSignIn}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-50 text-gray-800 font-semibold px-6 py-3.5 rounded-xl border border-gray-300 shadow-xs hover:border-gray-400 transition-all cursor-pointer disabled:opacity-50"
        >
          <svg className="w-5 h-5" viewBox="0 0 48 48">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          <span className="text-sm">
            {isLoading ? 'Conectando...' : 'Conectar Google Sheets'}
          </span>
        </button>

        <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-6">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Acesso somente leitura (spreadsheets.readonly)</span>
        </div>
      </div>
    </div>
  );
};

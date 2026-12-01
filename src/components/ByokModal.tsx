'use client';

import { KeyRound, ShieldAlert, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { LlmConfig, LlmProvider } from '@/lib/agent/types';

interface ByokModalProps {
  open: boolean;
  onClose: () => void;
  config: LlmConfig;
  onSave: (config: LlmConfig) => void;
}

export function ByokModal({ open, onClose, config, onSave }: ByokModalProps) {
  const [provider, setProvider] = useState<LlmProvider>(
    config.provider === 'none' ? 'gemini' : config.provider
  );
  const [apiKey, setApiKey] = useState(config.apiKey || '');
  const [model, setModel] = useState(
    config.model || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.0-flash')
  );

  if (!open) return null;

  const handleProviderSwitch = (next: LlmProvider) => {
    setProvider(next);
    if (next === 'gemini') setModel('gemini-2.0-flash');
    if (next === 'openai') setModel('gpt-4o-mini');
  };

  const handleSave = () => {
    if (!apiKey.trim()) {
      onSave({ provider: 'none', apiKey: '', model: '' });
    } else {
      onSave({ provider, apiKey: apiKey.trim(), model: model.trim() });
    }
    onClose();
  };

  const handleClear = () => {
    setApiKey('');
    onSave({ provider: 'none', apiKey: '', model: '' });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">
              Bring Your Own Key (Live LLM Mode)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-lg border border-cyan-500/20 bg-cyan-950/20 p-3 text-xs text-slate-300">
            <p>
              Optional: Connect a <strong>Gemini 2.0 Flash</strong> or{' '}
              <strong>OpenAI gpt-4o-mini</strong> key to run live LLM Strategist
              and Writer calls with automatic deterministic fallback on any API
              error.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Provider
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleProviderSwitch('gemini')}
                className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                  provider === 'gemini'
                    ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                    : 'border-slate-700 bg-[#070B14] text-slate-400 hover:border-slate-600'
                }`}
              >
                <div className="font-semibold">Google Gemini</div>
                <div className="font-mono text-[10px] text-slate-400">
                  gemini-2.0-flash
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleProviderSwitch('openai')}
                className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                  provider === 'openai'
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-700 bg-[#070B14] text-slate-400 hover:border-slate-600'
                }`}
              >
                <div className="font-semibold">OpenAI</div>
                <div className="font-mono text-[10px] text-slate-400">
                  gpt-4o-mini
                </div>
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Model ID
            </label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              placeholder={
                provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini'
              }
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              placeholder={
                provider === 'gemini' ? 'AIza...' : 'sk-proj-...'
              }
              autoComplete="off"
            />
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-slate-800 bg-[#070B14] p-2.5 text-[11px] text-slate-400">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              Key stays in browser memory/sessionStorage only and is sent via
              HTTPS request header to <code className="text-slate-300">/api/run</code>.
              Never persisted to disk or database.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3.5">
          <button
            type="button"
            onClick={handleClear}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Use Hybrid Mode
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Save Key
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext.tsx';
import {
  Bot,
  X,
  Send,
  Search,
  MapPin,
  ExternalLink
} from 'lucide-react';

export const GeminiChatModal: React.FC = () => {
  const {
    aiChatOpen,
    setAiChatOpen,
    aiChatMessages,
    sendAiMessage,
    aiChatLoading
  } = useApp();

  const [input, setInput] = useState<string>('');
  const [model, setModel] = useState<string>('gemini-4-hydrogen');
  const [enableSearch, setEnableSearch] = useState<boolean>(true);
  const [enableMaps, setEnableMaps] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aiChatOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiChatMessages, aiChatOpen]);

  useEffect(() => {
    if (!aiChatOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAiChatOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [aiChatOpen, setAiChatOpen]);

  if (!aiChatOpen) return null;

  const handleSend = () => {
    if (!input.trim() || aiChatLoading) return;
    const msg = input;
    setInput('');
    sendAiMessage(msg, model, enableSearch, enableMaps);
  };

  const starterPrompts = [
    "Analyze today's #1 surest win pick",
    "Explain the Layer 18 calendar fatigue formula",
    "How does 64-step Shin de-vigging strip bookmaker overround?",
    "Check travel fatigue for today's away teams"
  ];

  return (
    <div
      onClick={() => setAiChatOpen(false)}
      className="fixed inset-0 z-50 overflow-hidden bg-[#0F172A]/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="HyenaX Quantitative Oracle"
        className="modal-landscape-fit w-full max-w-2xl bg-[var(--surface)] border-t sm:border border-[var(--border)] rounded-t-2xl sm:rounded-[var(--radius-md)] h-[92dvh] sm:h-[88dvh] sm:max-h-[750px] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom-sheet sm:zoom-in-95 pb-safe"
      >
        {/* Mobile Drag Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[var(--surface-alt)] shrink-0">
          <div className="w-10 h-1 rounded-full bg-[#CBD5E1]" />
        </div>

        {/* Header */}
        <div className="px-4 py-3 sm:p-4 border-b border-[var(--border)] bg-[var(--surface-alt)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--primary)] shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-[var(--text)] truncate">HyenaX Quantitative Oracle</span>
                <span className="badge badge-paid shrink-0">Grounded</span>
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">
                27-Source Strategist &amp; High-Probability Gatekeeper
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="hidden sm:block fieldbook-input text-xs font-semibold"
              aria-label="Select reasoning model"
            >
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Recommended)</option>
              <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (Fast)</option>
              <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (Deep Math)</option>
            </select>

            <button
              onClick={() => setAiChatOpen(false)}
              aria-label="Close AI Oracle"
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Grounding Controls Strip (includes mobile model picker) */}
        <div className="px-4 py-2 border-b border-[var(--border)] bg-[var(--surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shrink-0">
          <div className="sm:hidden">
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="fieldbook-input w-full text-xs font-semibold"
              aria-label="Select reasoning model"
            >
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Recommended)</option>
              <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (Fast)</option>
              <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (Deep Math)</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 w-full">
            <span className="fb-label">Grounding Tools:</span>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setEnableSearch(!enableSearch);
                  if (!enableSearch) setEnableMaps(false);
                }}
                className={`chip min-h-[38px] sm:min-h-0 px-2.5 py-1 text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                  enableSearch ? 'active' : ''
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Google Search</span>
              </button>

              <button
                onClick={() => {
                  setEnableMaps(!enableMaps);
                  if (!enableMaps) setEnableSearch(false);
                }}
                className={`chip min-h-[38px] sm:min-h-0 px-2.5 py-1 text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                  enableMaps ? 'active' : ''
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Google Maps</span>
              </button>
            </div>
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm leading-relaxed">
          {aiChatMessages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'model' && (
                <div className="w-7 h-7 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] flex items-center justify-center text-[var(--primary)] shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-[var(--radius-md)] p-3.5 space-y-2 border ${
                  msg.role === 'user'
                    ? 'bg-[var(--primary)] text-[var(--on-primary)] border-transparent font-medium'
                    : 'bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)]'
                }`}
              >
                <div className="whitespace-pre-line">
                  {msg.text}
                </div>

                {/* Grounding Citations */}
                {msg.grounding && (
                  <div className="pt-2 border-t border-[var(--border)] space-y-1">
                    {msg.grounding.searchSources && msg.grounding.searchSources.filter(s => /^https?:\/\//i.test(s.uri)).length > 0 && (
                      <div className="space-y-1">
                        <span className="text-xs text-[var(--text-muted)] font-bold block">Verified Citations:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.grounding.searchSources.filter(s => /^https?:\/\//i.test(s.uri)).slice(0, 3).map((s, i) => (
                            <a
                              key={i}
                              href={s.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="badge badge-primary hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span className="truncate max-w-[180px]">{s.title}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {msg.grounding.mapSources && msg.grounding.mapSources.filter(m => /^https?:\/\//i.test(m.uri)).length > 0 && (
                      <div className="space-y-1 pt-1">
                        <span className="text-xs text-[var(--text-muted)] font-bold block">Google Maps Venues:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.grounding.mapSources.filter(m => /^https?:\/\//i.test(m.uri)).slice(0, 2).map((m, i) => (
                            <a
                              key={i}
                              href={m.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="badge badge-paid hover:underline"
                            >
                              <MapPin className="w-3 h-3" />
                              <span className="truncate max-w-[180px]">{m.title}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {msg.timestamp && (
                  <div className={`text-[11px] font-num text-right ${msg.role === 'user' ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>
                    {msg.timestamp}
                  </div>
                )}
              </div>
            </div>
          ))}

          {aiChatLoading && (
            <div className="flex items-center gap-2 text-xs text-[var(--primary)] pl-10 font-semibold">
              <span>Synthesizing Dixon-Coles goal distributions and live telemetry...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Starter Chips */}
        {aiChatMessages.length <= 2 && (
          <div className="px-4 py-2 border-t border-[var(--border)] bg-[var(--surface-alt)] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {starterPrompts.map((p, i) => (
              <button
                key={i}
                onClick={() => setInput(p)}
                className="chip shrink-0 px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {/* Input Bar */}
        <div className="p-3 border-t border-[var(--border)] bg-[var(--surface)] pb-[max(0.75rem,env(safe-area-inset-bottom))] shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about matches, bankers, or odds..."
              className="fieldbook-input flex-1 min-w-0"
            />

            <button
              type="submit"
              disabled={!input.trim() || aiChatLoading}
              aria-label="Send message"
              className="button min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[40px] shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

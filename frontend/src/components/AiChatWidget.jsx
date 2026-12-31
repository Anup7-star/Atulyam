import { useState, useRef, useEffect } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';

export default function AiChatWidget() {
  const { user } = useAuth();
  const isResident = user && user.role === 'CUSTOMER';

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: isResident
        ? 'Hi! Ask me about your rent due date, payment status, rooms, or house rules.'
        : 'Hi! I am the Atulyam PG assistant. Ask about room availability, prices, joining steps, or house rules.',
      provider: null,
    },
  ]);
  const [suggestions, setSuggestions] = useState([
    'Which rooms are available?',
    'What is the joining procedure?',
    'What are the house rules?',
  ]);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  useEffect(() => {
    if (isResident) {
      setSuggestions(['When is my rent due?', 'Which rooms are available?', 'What are the house rules?']);
    }
  }, [isResident]);

  const sendPrompt = async (promptText) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setSending(true);
    try {
      const endpoint = isResident ? '/api/resident/ai/chat' : '/api/public/ai/chat';
      const data = await apiFetch(endpoint, { method: 'POST', body: { message: text } });
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: data.answer, provider: data.providerUsed },
      ]);
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: err.message || 'Sorry, I could not respond right now.' },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-ink-900 px-4 py-3 text-sm font-semibold text-white shadow-xl transition hover:bg-brand-600"
        >
          <Sparkles className="h-4 w-4 text-brand-200" />
          <span>Ask PG Assistant</span>
        </button>
      ) : (
        <div className="flex h-[480px] w-[350px] max-w-[92vw] flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-ink-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600">
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold leading-tight">Atulyam AI Assistant</p>
                <p className="text-[11px] text-neutral-300">
                  {isResident ? 'Resident-Aware Mode' : 'Public PG Guide'}
                </p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/10">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-neutral-50 p-3">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                    m.role === 'user'
                      ? 'bg-brand-600 text-white rounded-br-md'
                      : 'bg-white text-ink-900 border border-neutral-200 rounded-bl-md'
                  }`}
                >
                  {m.text}
                  {m.provider && (
                    <p className="mt-1 text-[10px] text-neutral-400">Source: {m.provider}</p>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="text-xs italic text-neutral-400 px-1">Thinking...</div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-neutral-100 bg-white px-3 pt-2 pb-1 flex flex-wrap gap-1.5">
            {suggestions.slice(0, 3).map((s) => (
              <button
                key={s}
                onClick={() => sendPrompt(s)}
                className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] font-medium text-ink-700 hover:border-brand-500 hover:text-brand-700 transition"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt();
            }}
            className="flex items-center gap-2 border-t border-neutral-200 bg-white p-2.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about rooms, rules, rent..."
              className="flex-1 rounded-xl border border-neutral-300 px-3 py-2 text-xs focus:border-brand-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

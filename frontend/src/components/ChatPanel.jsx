import { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client/dist/sockjs';
import { Send, Sparkles, Wifi, WifiOff } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function ChatPanel({
  currentUserId,
  messages,
  onNewMessage,
  onSendRest,
  receiverId,
  title = 'Direct Chat',
  enableAiSuggestions = false,
}) {
  const [text, setText] = useState('');
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const clientRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const client = new Client({
      webSocketFactory: () => new SockJS('/ws'),
      reconnectDelay: 5000,
      onConnect: () => {
        setConnected(true);
        client.subscribe('/user/queue/messages', (frame) => {
          try {
            const msg = JSON.parse(frame.body);
            onNewMessage(msg);
          } catch {
            // ignore
          }
        });
      },
      onDisconnect: () => setConnected(false),
      onStompError: () => setConnected(false),
    });
    client.activate();
    clientRef.current = client;

    return () => {
      client.deactivate();
    };
  }, [onNewMessage]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      if (clientRef.current?.connected) {
        clientRef.current.publish({
          destination: '/app/chat.send',
          body: JSON.stringify({ receiverId: receiverId || null, body: trimmed }),
        });
      } else {
        const saved = await onSendRest(trimmed);
        if (saved) onNewMessage(saved);
      }
      setText('');
      setSuggestions([]);
    } finally {
      setSending(false);
    }
  };

  const fetchSuggestions = async () => {
    const lastIncoming = [...messages].reverse().find((m) => m.senderId !== currentUserId);
    try {
      const data = await apiFetch('/api/owner/ai/suggest-reply', {
        method: 'POST',
        body: { lastResidentMessage: lastIncoming?.body || '' },
      });
      setSuggestions(data.suggestions || []);
    } catch {
      setSuggestions([]);
    }
  };

  return (
    <div className="flex h-[480px] flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-4 py-3">
        <div>
          <p className="text-sm font-bold text-ink-900">{title}</p>
          <p className="flex items-center gap-1 text-[11px] font-medium text-ink-500">
            {connected ? (
              <>
                <Wifi className="h-3 w-3 text-emerald-600" /> Live WebSocket connected
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3 text-amber-600" /> REST fallback mode
              </>
            )}
          </p>
        </div>
        {enableAiSuggestions && (
          <button
            type="button"
            onClick={fetchSuggestions}
            className="btn-secondary !py-1.5 !px-3 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5 text-brand-600" /> Suggest Reply
          </button>
        )}
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#ece5dd]/35 p-4">
        {messages.length === 0 ? (
          <p className="mt-10 text-center text-xs text-ink-500">No messages yet. Start the conversation below.</p>
        ) : (
          messages.map((m) => {
            const mine = m.senderId === currentUserId;
            return (
              <div key={m.id || m.sentAt} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                    mine
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : 'bg-white text-ink-900 border border-neutral-200 rounded-bl-sm'
                  }`}
                >
                  {!mine && (
                    <p className="mb-0.5 text-[10px] font-bold text-brand-700">{m.senderName}</p>
                  )}
                  <p className="whitespace-pre-line break-words">{m.body}</p>
                  <p className={`mt-1 text-[10px] ${mine ? 'text-emerald-100' : 'text-neutral-400'} text-right`}>
                    {m.sentAt ? new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-neutral-200 bg-brand-50/50 px-3 py-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setText(s)}
              className="rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-medium text-ink-700 hover:bg-brand-100"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-neutral-200 bg-white p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message..."
          className="input-field !py-2"
        />
        <button type="submit" disabled={sending || !text.trim()} className="btn-primary !px-3.5 !py-2">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

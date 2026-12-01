import { useState } from 'react';
import { AlertCircle, Bot, Send, ShieldAlert, User as UserIcon } from 'lucide-react';
import { api } from '../api';
import type { ChatMessage } from '../types';

const STARTER_QUESTIONS = [
  'How do I donate surplus food from a wedding or event?',
  'How should cooked meals be stored safely before pickup?',
  'Which food categories are accepted on AI Food Rescue?',
  'How does the nearby NGO recommendation system work?',
  'How can an orphanage or community kitchen register?',
];

export function AiAssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! I am the AI Food Rescue Assistant. Ask me how to donate surplus food, check food categories and storage guidance, register a recipient organisation, or understand how our location-based matching works.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const sendMessage = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError('');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const historyPayload = messages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, text: m.text }));
      const res = await api.askAssistant(trimmed, historyPayload);

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach the AI Food Assistant right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#355B45]">AI Food Assistant</h1>
        <p className="text-base text-[#55705F]">
          Powered by Gemini AI on our secure backend. Get clear guidance on surplus food donation,
          storage hygiene, platform workflows, and food waste reduction.
        </p>
      </div>

      {/* Safety Notice */}
      <div className="rounded-xl border border-[#DFD5C0] bg-[#F2EDE3] p-4 text-xs sm:text-sm text-[#4A3D22] flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-[#6F5328]" aria-hidden="true" />
        <div>
          <strong>Important Food Safety &amp; Accuracy Note:</strong> The AI assistant never invents
          NGO phone numbers, addresses, or acceptance confirmations, and never declares food safe to
          eat from text or images alone. Always perform proper sensory, temperature, and FSSAI
          hygiene checks before distributing food.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Starter Questions Sidebar */}
        <aside className="lg:col-span-4 rounded-2xl border border-[#C9DFCF] bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#355B45]">Suggested Questions</h2>
          <div className="space-y-2">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => sendMessage(q)}
                className="w-full text-left px-3.5 py-2.5 rounded-xl border border-[#E8F0E8] bg-[#FAFAF5] text-xs sm:text-sm text-[#22392B] hover:bg-[#DDEFE5] hover:border-[#C9DFCF] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </aside>

        {/* Chat Panel */}
        <div className="lg:col-span-8 rounded-2xl border border-[#C9DFCF] bg-white flex flex-col h-[560px]">
          <div className="px-5 py-3.5 border-b border-[#E8F0E8] bg-[#E8F0E8]/60 rounded-t-2xl flex items-center gap-2.5">
            <Bot className="w-5 h-5 text-[#355B45]" aria-hidden="true" />
            <div>
              <div className="text-sm font-semibold text-[#355B45]">AI Food Rescue Guide</div>
              <div className="text-xs text-[#55705F]">
                Ask about donations, categories, storage, or using the platform
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-full bg-[#DDEFE5] border border-[#C9DFCF] flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4 text-[#355B45]" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-[#355B45] text-[#FAFAF5]'
                        : 'bg-[#FAFAF5] border border-[#C9DFCF] text-[#22392B]'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {isUser && (
                    <div className="w-8 h-8 rounded-full bg-[#E8F0E8] border border-[#C9DFCF] flex items-center justify-center shrink-0 mt-0.5">
                      <UserIcon className="w-4 h-4 text-[#355B45]" />
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="flex gap-3 items-center text-xs text-[#55705F]">
                <div className="w-8 h-8 rounded-full bg-[#DDEFE5] border border-[#C9DFCF] flex items-center justify-center">
                  <Bot className="w-4 h-4 text-[#355B45]" />
                </div>
                <span>Thinking...</span>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-5 mb-2 rounded-lg border border-[#E2C9C4] bg-[#F5ECEA] px-3.5 py-2 text-xs text-[#7B3A33] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="p-4 border-t border-[#E8F0E8] flex items-center gap-2.5 bg-[#FAFAF5] rounded-b-2xl"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about donating food or finding NGOs..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-[#C9DFCF] bg-white text-sm focus:outline-none focus:border-[#355B45]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

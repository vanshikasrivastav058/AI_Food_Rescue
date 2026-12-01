import { useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, MapPin, Send } from 'lucide-react';
import { api } from '../api';

export function ContactUsPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await api.sendContact({ name, email, subject, message });
      setSuccess(res.message);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send your message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#355B45]">Contact Us</h1>
        <p className="text-base text-[#55705F]">
          Reach out to verify a recipient organisation, partner as a recurring food donor, or share
          feedback on AI Food Rescue.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-[#C9DFCF] bg-[#E8F0E8] p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#355B45]">Coordination Desk</h2>
            <p className="text-sm text-[#22392B] leading-relaxed">
              Messages submitted through this form are saved directly to our platform database and
              reviewed by platform administrators inside the Admin Dashboard.
            </p>
            <div className="space-y-2.5 text-sm text-[#22392B] pt-2 border-t border-[#C9DFCF]">
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#355B45] shrink-0 mt-1" />
                <div>
                  <div className="font-medium">Organisation Verification &amp; Support</div>
                  <div className="text-xs text-[#55705F]">
                    Submit your NGO or shelter registration first, then message us with your
                    Organisation Code for verification.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#355B45] shrink-0 mt-1" />
                <div>
                  <div className="font-medium">Service Coverage</div>
                  <div className="text-xs text-[#55705F]">
                    Pan-India location matching across cities, suburbs, and regional centres.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-[#C9DFCF] bg-white p-6 sm:p-8 space-y-4"
        >
          <h2 className="text-lg font-semibold text-[#355B45]">Send a Message</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Your Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Email Address *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[#22392B]">Subject *</span>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Organisation Verification Request"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[#22392B]">Message *</span>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your question or verification details..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
            />
          </label>

          {success && (
            <div className="rounded-xl border border-[#B4D4BF] bg-[#DDEFE5] p-3.5 text-sm text-[#22392B] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#355B45] shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#E2C9C4] bg-[#F5ECEA] p-3.5 text-sm text-[#7B3A33] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}

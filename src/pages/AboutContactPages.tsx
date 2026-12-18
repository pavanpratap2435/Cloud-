import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8">
      <h1 className="font-display text-3xl font-bold text-slate-900">
        About TravelGo
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        TravelGo is a cloud-based travel booking platform built for intercity
        bus reservations, demo railway &amp; airline bookings, and hotel room
        discovery. Its production Python Flask architecture integrates Amazon
        DynamoDB, Amazon SNS, AWS IAM instance roles, and Amazon EC2 with
        Gunicorn and Nginx.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 p-5">
          <h2 className="font-display text-base font-bold text-slate-900">
            Cloud-First Persistence
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Four DynamoDB tables (TravelGoUsers, TravelGoBookings,
            TravelGoInventory, TravelGoNotifications) ensure fast lookups and
            atomic seat locking.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 p-5">
          <h2 className="font-display text-base font-bold text-slate-900">
            Transparent Demo Scope
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Train and flight schedules use curated demo inventory distinct from
            live IRCTC/GDS feeds, and checkout runs through a safe simulated
            payment gateway.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSending(true);
    try {
      await api.sendContact({ name, email, subject, message });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setFeedback({
        type: 'ok',
        msg: 'Thank you for reaching out. Our support team will respond shortly.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Contact Support
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Questions about a booking or AWS configuration? Send a message.
        </p>

        {feedback && (
          <div
            role="status"
            className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {feedback.msg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="cnt-name"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Your Name
            </label>
            <input
              id="cnt-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="cnt-email"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Email Address
            </label>
            <input
              id="cnt-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="cnt-subj"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Subject
            </label>
            <input
              id="cnt-subj"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Booking or feedback"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="cnt-msg"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Message
            </label>
            <textarea
              id="cnt-msg"
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-200 p-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="h-10 w-full rounded-lg bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-8">
        <h2 className="font-display text-xl font-bold text-slate-900">
          Support Desk
        </h2>
        <div className="mt-4 space-y-3 text-sm text-slate-600">
          <p>
            <strong className="text-slate-900">Email:</strong>{' '}
            support@travelgo.example
          </p>
          <p>
            <strong className="text-slate-900">Phone:</strong> +91 80 4000 2200
            (Mon–Sat, 09:00–20:00 IST)
          </p>
          <p>
            <strong className="text-slate-900">Hub:</strong> Indiranagar,
            Bengaluru 560038, India
          </p>
        </div>
      </div>
    </div>
  );
}

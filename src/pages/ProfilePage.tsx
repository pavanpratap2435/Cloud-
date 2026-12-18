import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { UserProfile } from '../types';

interface ProfilePageProps {
  user: UserProfile;
  onUserUpdate: (user: UserProfile) => void;
}

export function ProfilePage({ user, onUserUpdate }: ProfilePageProps) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSaving(true);
    try {
      const res = await api.updateProfile({ name, phone });
      onUserUpdate(res.user);
      setStatus({ type: 'ok', msg: 'Profile updated successfully.' });
    } catch (err) {
      setStatus({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Update failed.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8">
      <h1 className="font-display text-2xl font-bold text-slate-900">
        Profile Settings
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Manage your traveler contact information.
      </p>

      {status && (
        <div
          role="status"
          className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
            status.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {status.msg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            User ID
          </label>
          <input
            type="text"
            disabled
            value={user.user_id}
            className="font-mono h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Email Address
          </label>
          <input
            type="email"
            disabled
            value={user.email}
            className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500"
          />
        </div>
        <div>
          <label
            htmlFor="prof-name"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Full Name
          </label>
          <input
            id="prof-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="prof-phone"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Phone Number
          </label>
          <input
            id="prof-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-lg bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}

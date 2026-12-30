import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

interface ParentPinModalProps {
  onUnlocked: (parentToken: string) => void;
  onClose: () => void;
}

export const ParentPinModal: React.FC<ParentPinModalProps> = ({ onUnlocked, onClose }) => {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [envOverride, setEnvOverride] = useState(false);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    authFetch('/api/parent/pin-status')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setConfigured(Boolean(data.configured));
        setEnvOverride(Boolean(data.envOverride));
      })
      .catch(() => {
        if (active) setError('Could not check your Parent PIN right now.');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      setError('Please enter 4 numbers.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const endpoint = configured ? '/api/parent/verify-pin' : '/api/parent/claim-pin';
      const res = await authFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'That PIN did not match.');
      }
      onUnlocked(data.parentToken);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to open Parent View.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPin = async () => {
    setResetting(true);
    setError(null);
    setResetNotice(null);
    try {
      const res = await authFetch('/api/parent/reset-pin', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not reset your Parent PIN right now.');
      }
      setConfigured(false);
      setPin('');
      setShowPin(true);
      setResetNotice('PIN cleared — choose a new 4-digit PIN below.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not reset your Parent PIN right now.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white text-slate-900 p-7 shadow-xl space-y-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0284C7]">
              {configured ? <Lock className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>{configured ? 'Parent View' : 'First-Time Setup'}</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              {configured ? 'Enter your 4-digit PIN' : 'Choose a 4-digit Parent PIN'}
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Keeps exam scores and parent settings separate from your child’s screen.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {configured === null ? (
          <div className="py-6 text-center text-xs text-slate-500">Checking PIN...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="parent-pin-input" className="text-slate-700 font-medium">
                  4-digit PIN
                </label>
                <button
                  type="button"
                  onClick={() => setShowPin((s) => !s)}
                  className="inline-flex items-center gap-1 text-[#0284C7] hover:text-[#0369A1] cursor-pointer"
                >
                  {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPin ? 'Hide' : 'Show'}</span>
                </button>
              </div>

              <input
                id="parent-pin-input"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                autoFocus
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] text-slate-900 focus:outline-none focus:border-[#0284C7] focus:bg-white"
              />

              {!configured && !envOverride && (
                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <span>You can change this PIN anytime later.</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPin('2027');
                      setShowPin(true);
                    }}
                    className="text-[#0284C7] hover:text-[#0369A1] font-medium cursor-pointer"
                  >
                    Use 2027
                  </button>
                </div>
              )}

              {configured && !envOverride && (
                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <span>Forgot your 4-digit PIN?</span>
                  <button
                    type="button"
                    disabled={resetting || loading}
                    onClick={handleResetPin}
                    className="text-[#0284C7] hover:text-[#0369A1] font-medium cursor-pointer disabled:opacity-45"
                  >
                    {resetting ? 'Resetting...' : 'Reset PIN'}
                  </button>
                </div>
              )}
            </div>

            {resetNotice && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
                {resetNotice}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || pin.length !== 4}
                className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0369A1] disabled:opacity-40 cursor-pointer"
              >
                {loading
                  ? 'Checking...'
                  : configured
                    ? 'Open Parent View'
                    : 'Save PIN & Open'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

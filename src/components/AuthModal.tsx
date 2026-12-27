import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { NoesisLogo } from './NoesisLogo';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
}

export function AuthModal({ open, onClose, onGoogleSignIn }: AuthModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setLoading(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await onGoogleSignIn();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was canceled or blocked.';
      setError(msg.includes('popup-closed') ? 'Sign-in window closed before finishing.' : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl overflow-hidden"
      >
        {/* Architectural glass header image */}
        <div className="relative h-36 bg-[var(--bg-subtle)] overflow-hidden">
          {!imgFailed && (
            <img
              src="/src/assets/images/noesis_welcome_backdrop_1797610291235.jpg"
              alt="Frosted glass architectural layers"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in dialog"
            className="absolute top-3 right-3 w-8 h-8 inline-flex items-center justify-center rounded-lg bg-black/35 text-white hover:bg-black/55 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-3 left-5">
            <NoesisLogo size={28} showWordmark={false} />
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <h2 id="auth-modal-title" className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Sign in to Noesis
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Save your conversations, pinned threads, thinking preferences, and custom instructions securely across every device.
            </p>
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed" role="alert">
              {error}
            </p>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={handleSignIn}
              className="w-full h-11 flex items-center justify-center gap-3 rounded-lg bg-[var(--text-primary)] text-[var(--bg-surface)] text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44a5.51 5.51 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.57-5.15 3.57-8.84z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.28a12 12 0 0 0 0 10.76l4-3.1z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1C6.23 6.88 8.88 4.77 12 4.77z"
                />
              </svg>
              <span>{loading ? 'Signing in…' : 'Continue with Google'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full h-10 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              Continue as guest
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

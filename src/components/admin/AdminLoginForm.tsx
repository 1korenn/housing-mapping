import { Lock, LogIn } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { MAP_CONFIG } from '../../config/map';

interface AdminLoginFormProps {
  onSubmit: (email: string, password: string) => Promise<void>;
  errorMessage: string | null;
  isSubmitting: boolean;
}

export function AdminLoginForm({
  onSubmit,
  errorMessage,
  isSubmitting,
}: AdminLoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('Enter a valid admin email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Enter your password (at least 6 characters).');
      return;
    }

    await onSubmit(trimmedEmail, password);
  }

  const shownError = localError ?? errorMessage;

  return (
    <main className="flex-1 flex items-center justify-center p-4 sm:p-6 bg-cream overflow-y-auto">
      <section
        aria-labelledby="admin-signin-heading"
        className="w-full max-w-md rounded-2xl bg-cream border border-brown/35 p-6 sm:p-8 shadow-[0_14px_38px_rgba(70,54,42,0.14)] space-y-6"
      >
        <div className="space-y-2">
          <div className="w-11 h-11 rounded-xl bg-peach flex items-center justify-center text-dark-brown border border-brown/20">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1
            id="admin-signin-heading"
            className="text-2xl font-bold text-dark-brown tracking-tight"
          >
            Admin Sign In
          </h1>
          <p className="text-sm text-dark-brown/75 leading-relaxed">
            Sign in with a whitelisted Supabase admin account to manage houses for{' '}
            <span className="font-medium text-dark-brown">{MAP_CONFIG.areaName}</span>.
          </p>
        </div>

        <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="block text-sm font-medium text-dark-brown"
            >
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="w-full h-11 px-3.5 rounded-xl bg-cream border border-brown/40 text-sm text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block text-sm font-medium text-dark-brown"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full h-11 px-3.5 rounded-xl bg-cream border border-brown/40 text-sm text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
            />
          </div>

          {shownError && (
            <div
              role="alert"
              className="rounded-xl bg-orange/25 border border-brown/45 px-3.5 py-2.5 text-sm text-dark-brown font-medium"
            >
              {shownError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-11 inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-brown text-cream text-sm font-medium hover:bg-dark-brown disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>{isSubmitting ? 'Signing in…' : 'Sign in to Admin'}</span>
          </button>
        </form>

        <p className="text-xs text-dark-brown/65 leading-relaxed border-t border-brown/20 pt-4">
          Only accounts listed in the <code className="font-medium text-brown">public.admins</code> table can add, edit, or delete houses.
        </p>
      </section>
    </main>
  );
}

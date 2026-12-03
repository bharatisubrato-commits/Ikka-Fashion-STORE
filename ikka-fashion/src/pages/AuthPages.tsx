import { useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { usePageSeo } from '../lib/seo.ts';
import type { AuthUser } from '../types/shop.ts';

export function AuthPage({ initialMode = 'login' }: { initialMode?: 'login' | 'register' | 'forgot' }) {
  const { setSession, loginWithGoogle, navigate, showToast } = useStore();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  usePageSeo({
    title:
      mode === 'register'
        ? 'Create Account | Ikka Fashion'
        : mode === 'forgot'
        ? 'Reset Password | Ikka Fashion'
        : 'Sign In | Ikka Fashion',
    description: 'Access your Ikka Fashion orders, wishlist, and saved Indian delivery addresses.',
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'IkkaWeb' },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not send reset email');
        showToast(data.message, 'success');
        setMode('login');
        return;
      }

      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register' ? { name, phone, email, password } : { email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'IkkaWeb' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { user?: AuthUser; token?: string; error?: string };
      if (!res.ok || !data.user) throw new Error(data.error || 'Authentication failed');

      setSession(data.user, data.token || null);
      showToast(`Welcome, ${data.user.name}`, 'success');
      navigate('/account');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Authentication error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <Breadcrumbs items={[{ label: mode === 'register' ? 'Register' : 'Sign In' }]} />

      <div className="bg-white border border-[#EAE0D8] rounded-2xl p-7 space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl text-[#1C191A]">
            {mode === 'register'
              ? 'Create Account'
              : mode === 'forgot'
              ? 'Forgot Password'
              : 'Welcome Back'}
          </h1>
          <p className="text-sm text-[#5C5356]">
            {mode === 'forgot'
              ? 'Enter your email to receive a password reset link.'
              : 'Manage your orders, wishlist, and Durgapur studio appointments.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#3F393B] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rituparna Sen"
                  className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3F393B] mb-1">Mobile (+91)</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98300 00000"
                  className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[#3F393B] mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.in"
              className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label className="block text-xs font-medium text-[#3F393B] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'register'
              ? 'Create Account'
              : mode === 'forgot'
              ? 'Send Reset Link'
              : 'Sign In'}
          </button>
        </form>

        {mode !== 'forgot' && (
          <>
            <div className="relative text-center text-xs text-[#8E8285]">
              <span className="bg-white px-3 relative z-10">or continue with</span>
              <div className="absolute inset-x-0 top-1/2 border-t border-[#EAE0D8]" />
            </div>

            <button
              type="button"
              onClick={() => void loginWithGoogle().then(() => navigate('/account'))}
              className="w-full py-2.5 border border-[#DDD1C7] hover:bg-[#F6F1EC] text-[#1C191A] text-sm font-medium rounded-lg transition-colors"
            >
              Continue with Google
            </button>
          </>
        )}

        <div className="flex items-center justify-between text-xs text-[#5C5356] pt-2 border-t border-[#EAE0D8]">
          {mode === 'login' ? (
            <>
              <button type="button" onClick={() => setMode('forgot')} className="hover:text-[#9D2948]">
                Forgot password?
              </button>
              <button type="button" onClick={() => setMode('register')} className="font-medium text-[#9D2948]">
                Create account
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="font-medium text-[#9D2948]">
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

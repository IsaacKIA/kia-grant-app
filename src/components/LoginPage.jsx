import React, { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Mail,
  Lock,
  LogIn,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff
} from 'lucide-react';
import { authService } from '../services/authService';
import { isSupabaseConfigured } from '../lib/supabase';

export default function LoginPage({ onLoginSuccess, onBackToWelcome }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [error, setError] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  const handlePasswordReset = async () => {
    setError('');
    setResetMessage('');
    if (!email.trim()) {
      setError('Enter your staff email address above, then click "Forgot password?".');
      return;
    }
    setIsResetting(true);
    try {
      await authService.requestPasswordReset(email);
      setResetMessage(`Password reset link sent to ${email.trim()}. Check your inbox.`);
    } catch (err) {
      setError(err.message || 'Could not send password reset email.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const authenticatedUser = await authService.authenticateStaff(email, password);
      onLoginSuccess(authenticatedUser);
    } catch (err) {
      setError(err.message || 'Sign-in failed. Please check your email and password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] flex flex-col">
      {/* Top Bar */}
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-6 h-16 flex items-center">
        <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToWelcome}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center font-bold text-[11px]">
              KIA
            </div>
            <span className="font-semibold text-slate-900 text-xs">KIA-Start Up Consult</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200/90 shadow-sm p-8">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900 tracking-tight">Staff Sign In</h1>
              <p className="text-xs text-slate-500">KIA Grant Management Workspace</p>
            </div>
          </div>

          <p className="text-xs text-slate-500 mb-6 mt-3 leading-relaxed">
            Sign in with your authorized KIA-Start Up Consult staff email and password.
          </p>

          {error && (
            <div className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {resetMessage && (
            <div className="mb-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resetMessage}</span>
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label htmlFor="staff-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                Staff Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="staff-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="info@kiastartupconsult.com"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 transition"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="staff-password" className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                {isSupabaseConfigured && (
                  <button
                    type="button"
                    disabled={isResetting}
                    onClick={handlePasswordReset}
                    className="text-[11px] font-medium text-amber-700 hover:text-amber-900 disabled:opacity-50"
                  >
                    {isResetting ? 'Sending...' : 'Forgot password?'}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="staff-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 transition"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60 transition shadow-xs"
            >
              <LogIn className="w-4 h-4 text-amber-400" />
              <span>{isSubmitting ? 'Signing in...' : 'Sign In to Workspace'}</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
            Staff accounts are provisioned by the Founder &amp; CEO. All sessions and actions are logged in the immutable audit trail.
          </div>
        </div>
      </main>
    </div>
  );
}

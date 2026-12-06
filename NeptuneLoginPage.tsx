import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import {
  NeptuneRobotCharacter,
  type RobotMood,
} from './NeptuneRobotCharacter';
import { NeptuneLogin3DBackground } from './NeptuneLogin3DBackground';

interface NeptuneLoginPageProps {
  onLoginSuccess: (
    user: { name: string; email: string },
    remember: boolean
  ) => void;
}

interface StoredAccount {
  name: string;
  email: string;
  passHash: string;
  createdAt: string;
}

const ACCOUNTS_STORAGE_KEY = 'neptune_accounts_v1';

async function hashPasscode(raw: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(`neptune:${raw}`);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

function loadStoredAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as StoredAccount[];
    }
  } catch {
    // Ignore malformed account storage
  }
  return [];
}

function saveStoredAccounts(accounts: StoredAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage error
  }
}

function getPasswordStrength(pw: string): {
  label: string;
  color: string;
  width: string;
} {
  if (!pw) return { label: '', color: 'bg-slate-200', width: '0%' };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) {
    return { label: 'Weak', color: 'bg-rose-500', width: '33%' };
  }
  if (score <= 2) {
    return { label: 'Fair', color: 'bg-amber-500', width: '66%' };
  }
  return { label: 'Strong', color: 'bg-emerald-600', width: '100%' };
}

export function NeptuneLoginPage({ onLoginSuccess }: NeptuneLoginPageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [focusedField, setFocusedField] = useState<
    'none' | 'name' | 'email' | 'password' | 'confirm'
  >('none');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [authStage, setAuthStage] = useState<
    'form' | 'error' | 'verifying' | 'success'
  >('form');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const relY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setPointer({
      x: Math.max(-1, Math.min(1, relX)),
      y: Math.max(-1, Math.min(1, relY)),
    });
  };

  const handleMouseLeave = () => {
    setPointer({ x: 0, y: 0 });
  };

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setErrorMsg(null);
    setAuthStage('form');
    setFocusedField('none');
    setConfirmPassword('');
  };

  const resolveMood = (): RobotMood => {
    if (authStage === 'verifying') return 'verifying';
    if (authStage === 'success') return 'success';
    if (authStage === 'error') return 'error';
    if (focusedField === 'password' || focusedField === 'confirm') {
      return showPassword ? 'peek' : 'password';
    }
    if (focusedField === 'email') return 'email';
    if (focusedField === 'name') return 'name';
    return 'idle';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();

    if (mode === 'signup' && trimmedName.length < 2) {
      setAuthStage('error');
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setAuthStage('error');
      setErrorMsg('Please enter a valid principal email address.');
      return;
    }

    if (mode === 'signup') {
      if (password.length < 6) {
        setAuthStage('error');
        setErrorMsg('Passcode must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthStage('error');
        setErrorMsg('Passcodes do not match. Please re-enter carefully.');
        return;
      }

      const accounts = loadStoredAccounts();
      const exists = accounts.some(
        (a) => a.email.toLowerCase() === trimmedEmail
      );
      if (exists) {
        setAuthStage('error');
        setErrorMsg(
          'An account with this email already exists. Switch to Sign In.'
        );
        return;
      }

      setAuthStage('verifying');
      const passHash = await hashPasscode(password);
      const newAcc: StoredAccount = {
        name: trimmedName,
        email: trimmedEmail,
        passHash,
        createdAt: new Date().toISOString(),
      };
      saveStoredAccounts([newAcc, ...accounts]);

      window.setTimeout(() => {
        setAuthStage('success');
        window.setTimeout(() => {
          onLoginSuccess(
            { name: newAcc.name, email: newAcc.email },
            rememberMe
          );
        }, 650);
      }, 650);
      return;
    }

    // Sign In flow
    if (password.length < 4) {
      setAuthStage('error');
      setErrorMsg('Passcode must be at least 4 characters long.');
      return;
    }

    const accounts = loadStoredAccounts();
    const matched = accounts.find(
      (a) => a.email.toLowerCase() === trimmedEmail
    );

    if (!matched) {
      setAuthStage('error');
      setErrorMsg(
        'No Neptune account found for this email. Click "Create Account" above to register.'
      );
      return;
    }

    const enteredHash = await hashPasscode(password);
    if (enteredHash !== matched.passHash) {
      setAuthStage('error');
      setErrorMsg('Incorrect passcode for this Neptune account.');
      return;
    }

    setAuthStage('verifying');
    window.setTimeout(() => {
      setAuthStage('success');
      window.setTimeout(() => {
        onLoginSuccess(
          { name: matched.name, email: matched.email },
          rememberMe
        );
      }, 650);
    }, 650);
  };

  const currentMood = resolveMood();
  const strength = getPasswordStrength(password);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative min-h-screen text-slate-900 flex flex-col justify-center items-center p-4 sm:p-6 overflow-hidden"
    >
      <NeptuneLogin3DBackground pointer={pointer} mood={currentMood} />

      <div className="relative z-10 w-full max-w-4xl bg-white/95 backdrop-blur-md border border-slate-200/80 rounded-2xl shadow-[0_28px_90px_rgba(2,6,23,0.75)] overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Interactive Neptune Robot Stage */}
        <div className="md:col-span-5 bg-slate-950/90 backdrop-blur-md p-6 sm:p-8 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-800/80">
          <NeptuneRobotCharacter pointer={pointer} mood={currentMood} />
        </div>

        {/* Right Authentication Form */}
        <div className="md:col-span-7 bg-white p-6 sm:p-9 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-2xl font-bold tracking-tight text-slate-950 font-display">
                Neptune
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Private Vault Gate</span>
              </span>
            </div>

            {/* Sign In / Create Account Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                {mode === 'login'
                  ? 'Sign in to your AI Chief of Staff'
                  : 'Create your Neptune Principal Account'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                {mode === 'login'
                  ? 'Neptune tracks your cursor and shields its eyes while you enter your passcode.'
                  : 'Set up your personal family-office vault. Neptune guards your passcode as you type.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div className="space-y-1">
                <label
                  htmlFor="neptune-signup-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Full Legal Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="neptune-signup-name"
                    type="text"
                    value={fullName}
                    onFocus={() => {
                      setFocusedField('name');
                      if (authStage === 'error') setAuthStage('form');
                    }}
                    onBlur={() => setFocusedField('none')}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (authStage === 'error') setAuthStage('form');
                    }}
                    placeholder="e.g., Aarav Shah"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="neptune-login-email"
                className="block text-xs font-medium text-slate-700"
              >
                Principal Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="neptune-login-email"
                  type="email"
                  value={email}
                  onFocus={() => {
                    setFocusedField('email');
                    if (authStage === 'error') setAuthStage('form');
                  }}
                  onBlur={() => setFocusedField('none')}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (authStage === 'error') setAuthStage('form');
                  }}
                  placeholder="name@domain.com"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="neptune-login-password"
                className="block text-xs font-medium text-slate-700"
              >
                {mode === 'login'
                  ? 'Vault Passcode'
                  : 'Create Vault Passcode (min 6 chars)'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="neptune-login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onFocus={() => {
                    setFocusedField('password');
                    if (authStage === 'error') setAuthStage('form');
                  }}
                  onBlur={() => setFocusedField('none')}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (authStage === 'error') setAuthStage('form');
                  }}
                  placeholder="Enter your passcode..."
                  className="w-full pl-10 pr-11 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setShowPassword((prev) => !prev);
                    setFocusedField('password');
                  }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              {mode === 'signup' && password.length > 0 && (
                <div className="pt-1 space-y-1">
                  <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${strength.color}`}
                      style={{ width: strength.width }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Passcode strength:{' '}
                    <span className="font-semibold text-slate-700">
                      {strength.label}
                    </span>
                  </p>
                </div>
              )}
            </div>

            {mode === 'signup' && (
              <div className="space-y-1">
                <label
                  htmlFor="neptune-signup-confirm"
                  className="block text-xs font-medium text-slate-700"
                >
                  Confirm Vault Passcode
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="neptune-signup-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onFocus={() => {
                      setFocusedField('confirm');
                      if (authStage === 'error') setAuthStage('form');
                    }}
                    onBlur={() => setFocusedField('none')}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (authStage === 'error') setAuthStage('form');
                    }}
                    placeholder="Re-enter your passcode..."
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
              <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <span>Keep Neptune session unlocked</span>
              </label>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authStage === 'verifying' || authStage === 'success'}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-70 transition-colors"
            >
              {mode === 'signup' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <ArrowRight className="w-4 h-4" />
              )}
              <span>
                {authStage === 'verifying'
                  ? mode === 'signup'
                    ? 'Creating Encrypted Account...'
                    : 'Verifying Vault Access...'
                  : authStage === 'success'
                    ? 'Authenticated — Entering Neptune'
                    : mode === 'signup'
                      ? 'Create Account & Enter Neptune'
                      : 'Unlock Neptune Workspace'}
              </span>
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <button
              type="button"
              onClick={() =>
                switchMode(mode === 'login' ? 'signup' : 'login')
              }
              className="font-medium text-slate-800 hover:text-slate-950 underline underline-offset-2"
            >
              {mode === 'login'
                ? 'New to Neptune? Create an account'
                : 'Already have an account? Sign in'}
            </button>
            <span className="text-[11px]">Two-Tier Execution &amp; PII Guard Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}
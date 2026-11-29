import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { Eye, EyeOff, Loader2, School } from 'lucide-react';

export default function Login() {
  const [isSignup, setIsSignup] = useState(false);
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const navigate = useNavigate();

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
      navigate('/');
    } catch (err: any) {
      console.error("Authentication failed:", err);
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isSignup) {
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match");
        }
        await createUserWithEmailAndPassword(auth, email, password);
        navigate('/');
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        navigate('/');
      }
    } catch (err: any) {
      console.error("Authentication failed:", err);
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#2563EB] font-sans selection:bg-cyan-500/30 py-8 px-4">
      
      {/* Background Animated Particles/Circles */}
      <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-blue-500/20 rounded-full blur-[100px] animate-pulse pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-cyan-500/20 rounded-full blur-[100px] animate-pulse pointer-events-none" style={{ animationDelay: '2s' }}></div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-indigo-500/10 rounded-full blur-[120px] animate-pulse pointer-events-none" style={{ animationDelay: '1s' }}></div>
      <div className="absolute inset-0 z-0 opacity-20 pointer-events-none mix-blend-overlay" style={{ backgroundImage: 'radial-gradient(circle at center, white 1.5px, transparent 1.5px)', backgroundSize: '32px 32px' }}></div>
      
      {/* Centered White Card */}
      <div 
        className="relative z-10 w-full max-w-[420px] rounded-[24px] bg-white p-[32px] sm:p-[40px] shadow-[0_30px_60px_rgba(0,0,0,0.4)] flex flex-col items-center border border-slate-100"
        style={{ animation: 'slideUpFade 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
      >
        
        {/* Floating Logo */}
        <div className="relative mb-4" style={{ animation: 'float 3.5s ease-in-out infinite' }}>
          <div className="absolute inset-0 bg-blue-100 rounded-full blur-[16px]"></div>
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#2563EB] shadow-md border border-slate-100">
            <School className="h-8 w-8" />
          </div>
        </div>

        <h1 className="text-[26px] font-bold text-[#1E3A8A] tracking-tight mb-1 text-center">
          {isSignup ? 'Create an Account' : 'Welcome Back'}
        </h1>
        <p className="text-[14px] text-slate-500 font-medium text-center mb-6">
          {isSignup ? 'Sign up to start learning' : 'Sign in to continue studying'}
        </p>

        {error && (
          <div className="w-full mb-5 rounded-[12px] bg-red-50 p-3 text-[13px] font-medium text-red-600 text-center border border-red-100">
            {error}
          </div>
        )}

        <form onSubmit={handleEmailAuth} className="w-full flex flex-col gap-4">
          
          {isSignup && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-bold text-slate-700">Name</label>
              <input
                type="text"
                placeholder="John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="h-[48px] w-full rounded-[12px] bg-slate-50 border border-slate-200 px-4 text-[15px] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-all placeholder:text-slate-400 font-medium text-slate-800"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-bold text-slate-700">Email</label>
            <input
              type="email"
              placeholder="john@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-[48px] w-full rounded-[12px] bg-slate-50 border border-slate-200 px-4 text-[15px] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-all placeholder:text-slate-400 font-medium text-slate-800"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-bold text-slate-700">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-[48px] w-full rounded-[12px] bg-slate-50 border border-slate-200 pl-4 pr-11 text-[15px] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-all placeholder:text-slate-400 font-medium text-slate-800"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors focus:outline-none"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {isSignup && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-bold text-slate-700">Confirm Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Confirm your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="h-[48px] w-full rounded-[12px] bg-slate-50 border border-slate-200 pl-4 pr-11 text-[15px] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-all placeholder:text-slate-400 font-medium text-slate-800"
                />
              </div>
            </div>
          )}

          {!isSignup && (
            <div className="flex items-center justify-between mt-1">
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative flex items-center justify-center">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="peer appearance-none h-4 w-4 rounded-[4px] border border-slate-300 bg-white checked:bg-[#2563EB] checked:border-[#2563EB] transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                  <svg className="absolute w-3 h-3 text-white opacity-0 peer-checked:opacity-100 pointer-events-none" viewBox="0 0 14 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M1 5L4.5 8.5L13 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <span className="text-[13px] font-medium text-slate-600 group-hover:text-slate-800 transition-colors">Remember me</span>
              </label>
              <a href="#" className="text-[13px] font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors focus:outline-none focus:underline">
                Forgot Password?
              </a>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex h-[50px] w-full items-center justify-center rounded-[14px] bg-[#2563EB] text-[15px] font-bold text-white shadow-sm hover:bg-[#1D4ED8] active:scale-[0.98] transition-all disabled:opacity-70 disabled:cursor-not-allowed focus:outline-none focus:ring-4 focus:ring-[#2563EB]/30"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : (isSignup ? 'Sign Up' : 'Login')}
          </button>
        </form>

        <div className="my-5 flex w-full items-center gap-3">
          <div className="flex-1 h-[1px] bg-slate-200"></div>
          <span className="text-[12px] font-bold text-slate-400 tracking-wider">OR</span>
          <div className="flex-1 h-[1px] bg-slate-200"></div>
        </div>

        <button
          onClick={handleGoogleSignIn}
          disabled={googleLoading}
          className="flex h-[50px] w-full items-center justify-center gap-3 rounded-[14px] bg-white border border-slate-200 text-[15px] font-bold text-slate-700 shadow-sm hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-70 disabled:cursor-not-allowed focus:outline-none focus:ring-4 focus:ring-slate-100"
        >
          {googleLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          ) : (
            <>
              <svg className="h-[20px] w-[20px]" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </>
          )}
        </button>

        <div className="mt-6 text-center text-[14px] font-medium text-slate-500">
          {isSignup ? "Already have an account? " : "Don't have an account? "}
          <button 
            type="button"
            onClick={() => {
              setIsSignup(!isSignup);
              setError('');
            }} 
            className="font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors focus:outline-none focus:underline"
          >
            {isSignup ? 'Login' : 'Sign Up'}
          </button>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes slideUpFade {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}} />
    </div>
  );
}

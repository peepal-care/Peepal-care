import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ShieldCheck, Wrench, Clock, CheckCircle2 } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { PeepalLogo } from './PeepalLogo';

export const AuthGate: React.FC = () => {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState('');

  const handleSignIn = async () => {
    setSigningIn(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Sign-in was cancelled. Click below when you are ready to sign in.');
      } else if (code === 'auth/popup-blocked') {
        setError('Your browser blocked the sign-in window. Allow pop-ups and try again.');
      } else {
        setError("Couldn't sign you in. Check your connection and try again.");
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000B3F] text-[#F4EEDF] flex flex-col justify-center items-center px-5 py-12">
      <div className="w-full max-w-4xl grid md:grid-cols-12 rounded-[16px] overflow-hidden bg-[#001670] border border-[rgba(242,195,110,0.25)]">
        {/* Left brand panel */}
        <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-between bg-[#001670]">
          <div>
            <PeepalLogo size="lg" />
            <h1 className="font-display text-4xl sm:text-[42px] font-bold text-[#F4EEDF] mt-7 leading-[1.08]">
              Fast, simple support for your Peepal lift
            </h1>
            <p className="text-[#B9C1DC] text-sm sm:text-[15px] mt-4 leading-relaxed max-w-md">
              Raise a breakdown alert, door or noise issue, routine service check, AMC renewal, or billing query in under a minute — and follow every update live with the Peepal Elevators team in Bengaluru.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8 pt-6 border-t border-[rgba(242,195,110,0.2)]">
            <div className="flex items-start gap-2.5">
              <Wrench className="w-4 h-4 text-[#F2C36E] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-[#F4EEDF]">Guided reporting</div>
                <div className="text-xs text-[#B9C1DC]">All lift issues covered</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#F2C36E] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-[#F4EEDF]">Live tracking</div>
                <div className="text-xs text-[#B9C1DC]">Step-by-step updates</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#F2C36E] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-[#F4EEDF]">Direct chat</div>
                <div className="text-xs text-[#B9C1DC]">Reply & rate service</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right sign-in panel */}
        <div className="md:col-span-5 p-8 sm:p-10 bg-[#001A80] flex flex-col justify-center border-t md:border-t-0 md:border-l border-[rgba(242,195,110,0.25)]">
          <div className="flex items-center gap-2 text-[#F2C36E] text-xs font-medium mb-3">
            <ShieldCheck className="w-4 h-4" />
            <span>Customers & staff</span>
          </div>
          <h2 className="font-display text-3xl font-bold text-[#F4EEDF]">
            Sign in with Google
          </h2>
          <p className="text-sm text-[#B9C1DC] mt-2 mb-6 leading-relaxed">
            Customers can raise and track their own lift requests immediately. Peepal Elevators staff access the full service desk with their assigned role.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-[10px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="min-h-[48px] w-full px-5 py-3 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
              <path
                fill="#000B3F"
                d="M21.8 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.46Z"
              />
              <path
                fill="#000B3F"
                d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.97-3.45.97-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A10 10 0 0 0 12 22Z"
              />
              <path
                fill="#000B3F"
                d="M6.3 13.75a6 6 0 0 1 0-3.5V7.61H2.89a10 10 0 0 0 0 8.78l3.41-2.64Z"
              />
              <path
                fill="#000B3F"
                d="M12 6.05c1.5 0 2.84.51 3.9 1.52l2.92-2.92C17.05 2.98 14.74 2 12 2A10 10 0 0 0 2.89 7.61l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2Z"
              />
            </svg>
            <span>{signingIn ? 'Opening Google sign-in…' : 'Continue with Google'}</span>
          </button>

          <p className="text-xs text-[#B9C1DC] mt-5 leading-relaxed">
            Your requests and contact details remain private to you and the Peepal Elevators service team.
          </p>
        </div>
      </div>
    </div>
  );
};

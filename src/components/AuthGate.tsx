import React from 'react';
import { LogIn, ShieldCheck, Database, Lock, AlertCircle, LogOut } from 'lucide-react';
import { useErp } from '../context/ErpContext';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    authReady,
    firebaseUser,
    userProfile,
    authError,
    isSigningIn,
    signInWithGoogle,
    signOut,
  } = useErp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-lg p-6 text-center">
          <div className="w-10 h-10 mx-auto mb-3 rounded-md bg-[#0F213E] flex items-center justify-center text-white font-display font-bold text-lg">
            TS
          </div>
          <p className="text-sm font-medium text-slate-800">Connecting to Trues Steels ERP...</p>
          <p className="mt-1 text-xs text-slate-500">Verifying authentication and Firestore session</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
        {/* Left Navy Brand Panel */}
        <div className="lg:w-[44%] bg-[#0F213E] text-white p-8 lg:p-12 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <svg
                width="36"
                height="36"
                viewBox="0 0 36 36"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect x="2" y="2" width="32" height="32" rx="4" stroke="#94A3B8" strokeWidth="2" />
                <rect x="8" y="6" width="20" height="24" stroke="#FFFFFF" strokeWidth="2" />
                <line x1="18" y1="6" x2="18" y2="30" stroke="#94A3B8" strokeWidth="1.5" />
                <rect x="20" y="16" width="3" height="4" fill="#FFFFFF" />
              </svg>
              <div>
                <span className="font-display text-lg font-semibold tracking-tight block">
                  Trues Steels Pvt. Ltd.
                </span>
                <span className="text-xs text-slate-300">
                  Steel Doors · Frames · Fire Rated Systems
                </span>
              </div>
            </div>

            <div className="mt-12 max-w-md">
              <h1 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-white [text-wrap:balance]">
                Manufacturing Operations ERP
              </h1>
              <p className="mt-4 text-sm text-slate-300 leading-relaxed">
                Centralized sales order tracking, raw material purchasing, sheet &amp; hardware
                inventory control, production scheduling, and vehicle dispatch management.
              </p>

              <div className="mt-8 space-y-4 border-t border-slate-700/80 pt-6">
                <div className="flex items-start gap-3">
                  <Database className="w-4 h-4 text-slate-300 mt-0.5 shrink-0" />
                  <p className="text-xs text-slate-300">
                    All records persist in Google Cloud Firestore and sync across every workstation
                    in real time.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-slate-300 mt-0.5 shrink-0" />
                  <p className="text-xs text-slate-300">
                    Role-based access control separates Admin governance from Staff operational
                    modules.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-8 text-xs text-slate-400">
            truessteels.com · Precision Steel Door Manufacturing
          </p>
        </div>

        {/* Right Sign-in Panel */}
        <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-8">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Lock className="w-3.5 h-3.5" />
              <span>Firebase Authenticated Workspace</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-semibold text-slate-900">
              Sign in to ERP
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Use your company Google account to access Admin or Staff operations.
            </p>

            {authError && (
              <div className="mt-5 p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2.5 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={isSigningIn}
              className="mt-6 w-full flex items-center justify-center gap-2.5 px-4 py-2.5 bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{isSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
            </button>

            <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-500 space-y-2">
              <p className="font-medium text-slate-700">Access &amp; Role Assignment</p>
              <p>
                Administrators can manage Staff module permissions from the Staff Access page after
                signing in. New staff sign-ins are provisioned with standard operational module
                access until customized by Admin.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (userProfile && !userProfile.active) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-slate-900">Account Deactivated</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your ERP access for <span className="font-medium">{userProfile.email}</span> has been
            paused by an Administrator. Please contact your Trues Steels Admin to re-enable access.
          </p>
          <button
            type="button"
            onClick={signOut}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-[#0F213E] text-white text-sm font-medium rounded-md hover:bg-[#19335E] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white border border-slate-200 rounded-lg p-6 text-center">
          <p className="text-sm font-medium text-slate-800">Loading user permissions...</p>
          {authError && (
            <div className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2.5">
              {authError}
            </div>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

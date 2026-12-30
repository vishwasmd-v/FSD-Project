"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  Building2, 
  Calendar, 
  FileText, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  CheckCircle2, 
  Heart,
  HeartPulse,
  Sparkles,
  Stethoscope,
  AlertCircle
} from "lucide-react";
import { authApi } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();

  // Mode: login vs signup vs forgot
  const [isSignUp, setIsSignUp] = useState<boolean>(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState<boolean>(false);

  // Form states (Genuine authentication - no prefilled demo credentials)
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [fullName, setFullName] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);

  // Loading & Feedback
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Handle Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        throw new Error("Email and password are required.");
      }

      if (isSignUp) {
        if (!fullName.trim() || fullName.trim().length < 2) {
          throw new Error("Please enter your full name (at least 2 characters).");
        }
        if (password.length < 8) {
          throw new Error("Password must be at least 8 characters long.");
        }
        await authApi.register(fullName.trim(), trimmedEmail, password);
        setSuccessMessage("Account created successfully! Redirecting to MediWise...");
      } else {
        await authApi.login(trimmedEmail, password);
        setSuccessMessage("Logged in successfully! Redirecting to health dashboard...");
      }

      setTimeout(() => {
        window.location.assign("/");
      }, 600);
    } catch (err: any) {
      setErrorMessage(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-80px)] w-full flex items-center justify-center overflow-hidden bg-slate-900 font-sans">
      
      {/* Background High-End Modern Clinic Photography */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105 filter blur-[1px]"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=2200&q=85')`,
        }}
      />

      {/* Hospital Clinic Soft Blue / Cyan Lighting Overlays */}
      <div className="absolute inset-0 bg-gradient-to-r from-sky-950/75 via-sky-900/60 to-blue-950/75 backdrop-blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-sky-900/90 via-transparent to-transparent" />

      {/* Floating Translucent Medical Cross (+) Watermarks in Background */}
      <div className="absolute top-1/4 left-[8%] text-cyan-300/30 font-thin text-7xl select-none pointer-events-none drop-shadow-[0_0_15px_rgba(6,182,212,0.4)]">
        +
      </div>
      <div className="absolute top-[45%] left-[38%] text-cyan-300/25 font-thin text-8xl select-none pointer-events-none drop-shadow-[0_0_20px_rgba(6,182,212,0.5)]">
        +
      </div>
      <div className="absolute bottom-[30%] left-[20%] text-cyan-400/20 font-thin text-6xl select-none pointer-events-none">
        +
      </div>

      {/* Main Two-Column Container */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col lg:flex-row items-center justify-between gap-12 lg:gap-8">
        
        {/* ================= LEFT COLUMN: HERO & BRANDING ================= */}
        <div className="w-full lg:w-1/2 flex flex-col justify-between space-y-8 text-white relative">
          
          {/* Top Brand Logo */}
          <div className="flex items-center space-x-3.5 group">
            <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-tr from-[#0084c7] to-[#00b4d8] flex items-center justify-center shadow-lg shadow-cyan-500/30 border border-white/30">
              <div className="relative flex items-center justify-center">
                <Heart className="w-8 h-8 fill-white text-white" />
                <span className="absolute text-[10px] font-black text-cyan-600">⚡</span>
              </div>
            </div>
            <div>
              <div className="flex items-center">
                <span className="text-2xl sm:text-3xl font-black tracking-tight text-white">Medi</span>
                <span className="text-2xl sm:text-3xl font-black tracking-tight text-cyan-300">Wise</span>
              </div>
              <p className="text-xs text-cyan-100/90 font-medium tracking-wide">
                Smarter Healthcare, Healthier You.
              </p>
            </div>
          </div>

          {/* Main Hero Typography */}
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-tight">
              Welcome to Our
              <span className="block text-4xl sm:text-5xl lg:text-6xl font-black bg-gradient-to-r from-cyan-300 via-sky-200 to-white bg-clip-text text-transparent mt-1">
                MediWise
              </span>
            </h1>
            <p className="text-sm sm:text-base text-cyan-100/90 font-medium max-w-md leading-relaxed">
              Your AI-Powered Healthcare Companion for a Healthier Tomorrow
            </p>
          </div>

          {/* Three Feature Bullets */}
          <div className="space-y-3.5 pt-2 max-w-md">
            
            {/* Feature 1 */}
            <div className="flex items-center space-x-3.5">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-cyan-300 shadow-sm shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <span className="text-sm sm:text-base font-semibold text-white/95">
                Find the Right Hospital
              </span>
            </div>

            {/* Feature 2 */}
            <div className="flex items-center space-x-3.5">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-cyan-300 shadow-sm shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <span className="text-sm sm:text-base font-semibold text-white/95">
                Manage Family Health
              </span>
            </div>

            {/* Feature 3 */}
            <div className="flex items-center space-x-3.5">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-cyan-300 shadow-sm shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <span className="text-sm sm:text-base font-semibold text-white/95">
                Understand Medical Reports
              </span>
            </div>

          </div>

          {/* Bottom Foreground: Glowing Neon ECG Wave & Stethoscope on Marble Desk */}
          <div className="pt-6 relative">
            {/* Glowing Neon Cyan ECG Pulse Line */}
            <div className="relative w-full max-w-md">
              <svg 
                viewBox="0 0 540 60" 
                className="w-full text-cyan-300 drop-shadow-[0_0_12px_rgba(6,182,212,0.9)]" 
                fill="none"
              >
                <path
                  d="M 0 30 L 110 30 L 125 15 L 138 48 L 150 8 L 162 38 L 172 30 L 220 30 C 220 20 232 12 242 22 C 252 12 264 20 264 30 C 264 42 242 55 242 55 C 242 55 220 42 220 30 Z M 264 30 L 320 30 L 332 12 L 344 50 L 356 18 L 366 36 L 376 30 L 540 30"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Stethoscope pill / detail */}
            <div className="flex items-center space-x-3 pt-2">
              <div className="flex items-center space-x-2 text-xs font-semibold text-cyan-200/90 bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/20 shadow-xs">
                <Stethoscope className="w-4 h-4 text-cyan-300" />
                <span>Clinical Precision • AI Assisted • Verified Accuracy</span>
              </div>
            </div>
          </div>

        </div>

        {/* ================= RIGHT COLUMN: FLOATING CLEAN LOGIN CARD ================= */}
        <div className="w-full lg:w-[440px] shrink-0">
          <div className="bg-white/95 backdrop-blur-2xl rounded-[32px] p-8 sm:p-9 shadow-[0_25px_60px_-15px_rgba(0,30,60,0.5)] border border-white/80 relative transition-all duration-200">
            
            {/* Card Top Pulse Heart Circular Badge */}
            <div className="flex justify-center -mt-2 mb-4">
              <div className="w-16 h-16 rounded-full bg-sky-50 border-2 border-sky-100 flex items-center justify-center shadow-sm">
                <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#0084c7] to-[#00b4d8] flex items-center justify-center text-white shadow-xs">
                  <HeartPulse className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>

            {/* Title & Subtitle */}
            <div className="text-center space-y-1 mb-6">
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                {isSignUp ? (
                  <>Create <span className="text-[#0084c7]">MediWise</span> Account</>
                ) : (
                  <>Login to <span className="text-[#0084c7]">MediWise</span></>
                )}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                {isSignUp ? "Sign up to track family health and reports" : "Access your health dashboard and more"}
              </p>
            </div>

            {/* Success notification banner */}
            {successMessage && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center space-x-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Error notification banner */}
            {errorMessage && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center space-x-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Full name when sign up */}
              {isSignUp && (
                <div>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:bg-white focus:border-[#0084c7] focus:ring-2 focus:ring-sky-100 focus:outline-none transition-all"
                    />
                    <Sparkles className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              )}

              {/* Email Address */}
              <div>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:bg-white focus:border-[#0084c7] focus:ring-2 focus:ring-sky-100 focus:outline-none transition-all"
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full pl-10 pr-10 py-3 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:bg-white focus:border-[#0084c7] focus:ring-2 focus:ring-sky-100 focus:outline-none transition-all"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-slate-400 hover:text-slate-600 absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me & Forgot Password Row */}
              {!isSignUp && (
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <label className="flex items-center space-x-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded-sm border-slate-300 text-[#0084c7] accent-[#0084c7] focus:ring-sky-400 cursor-pointer"
                    />
                    <span className="text-slate-600 font-medium">Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => setIsForgotModalOpen(true)}
                    className="text-xs font-semibold text-[#0084c7] hover:text-sky-700 hover:underline transition-colors"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              {/* Gradient Login / Sign-up Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#0092c7] to-[#0a4874] hover:from-[#0081b0] hover:to-[#083b60] text-white font-bold text-sm shadow-md shadow-sky-600/20 flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-50 mt-2"
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Signing In...</span>
                  </div>
                ) : (
                  <>
                    <span>{isSignUp ? "Sign Up" : "Login"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

            </form>

            {/* Toggle Sign Up / Login */}
            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
              {isSignUp ? (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignUp(false);
                      setSuccessMessage(null);
                      setErrorMessage(null);
                    }}
                    className="font-bold text-[#0084c7] hover:underline"
                  >
                    Log In
                  </button>
                </>
              ) : (
                <>
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignUp(true);
                      setSuccessMessage(null);
                      setErrorMessage(null);
                    }}
                    className="font-bold text-[#0084c7] hover:underline"
                  >
                    Sign Up
                  </button>
                </>
              )}
            </div>

          </div>

          {/* Bottom Trust Badge */}
          <div className="mt-4 text-center">
            <Link
              href="/"
              className="text-xs text-cyan-200/80 hover:text-white transition-colors underline"
            >
              ← Back to MediWise Home
            </Link>
          </div>
        </div>

      </div>

      {/* Forgot Password Modal */}
      {isForgotModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl animate-in zoom-in-95 duration-150">
            <h3 className="text-base font-bold text-slate-900">Password Recovery</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Automated email password reset requires an active SMTP mail server configuration, which is not currently enabled in this environment. Please contact your MediWise administrator or register a new account.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setIsForgotModalOpen(false)}
                className="px-4 py-2 bg-[#0084c7] text-white rounded-xl text-xs font-bold shadow-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

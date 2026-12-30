"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  Building2, 
  Users, 
  FileText, 
  Activity, 
  PhoneCall, 
  Menu, 
  X, 
  Eye,
  HeartPulse,
  Lock
} from "lucide-react";
import {
  AUTH_CHANGE_EVENT,
  authApi,
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
} from "@/lib/api";

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [elderlyMode, setElderlyMode] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    // Check local storage for accessibility preference
    const saved = localStorage.getItem("medwise_elderly_mode");
    if (saved === "true") {
      setElderlyMode(true);
      document.body.classList.add("elderly-mode");
    }

    // Verify stored user session with backend JWT validation
    async function verifySession() {
      const token = getStoredToken();
      const storedUser = getStoredUser();
      if (!token) {
        setCurrentUser(null);
        return;
      }
      if (storedUser) {
        setCurrentUser(storedUser);
      }
      try {
        const res = await authApi.getMe();
        if (res?.success && res?.user) {
          setCurrentUser(res.user);
          localStorage.setItem("mediwise_user", JSON.stringify(res.user));
        } else {
          clearStoredAuth();
          setCurrentUser(null);
        }
      } catch (err: any) {
        if (err?.status === 401 || err?.status === 403 || !getStoredToken()) {
          clearStoredAuth();
          setCurrentUser(null);
        }
      }
    }
    verifySession();

    const handleAuthSync = () => {
      const nextToken = getStoredToken();
      if (!nextToken) {
        setCurrentUser(null);
      } else {
        verifySession();
      }
    };

    window.addEventListener(AUTH_CHANGE_EVENT, handleAuthSync);
    window.addEventListener("storage", handleAuthSync);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, handleAuthSync);
      window.removeEventListener("storage", handleAuthSync);
    };
  }, [pathname]);

  const handleLogout = async () => {
    await authApi.logout();
    setCurrentUser(null);
    setMobileMenuOpen(false);
    window.location.replace("/login");
  };

  const toggleElderlyMode = () => {
    const nextVal = !elderlyMode;
    setElderlyMode(nextVal);
    localStorage.setItem("medwise_elderly_mode", String(nextVal));
    if (nextVal) {
      document.body.classList.add("elderly-mode");
    } else {
      document.body.classList.remove("elderly-mode");
    }
  };

  const navLinks = [
    {
      name: "Dashboard",
      href: "/",
      icon: Activity,
    },
    {
      name: "1. Hospital Finder & Budget",
      href: "/hospitals",
      icon: Building2,
    },
    {
      name: "2. Family & Elderly Care",
      href: "/family",
      icon: Users,
    },
    {
      name: "3. AI Report Analyzer",
      href: "/report-analyzer",
      icon: FileText,
    },
  ];

  // Do not render the top navbar on the login page (user must log in before accessing main portal)
  if (pathname === "/login") {
    return null;
  }

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm backdrop-blur-md bg-white/95">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          
          {/* Brand Logo */}
          <Link href="/" className="flex items-center space-x-3 group">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-teal-500/20 group-hover:scale-105 transition-transform">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900">MediWise</span>
                <span className="hidden sm:inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">Official Portal</span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Healthcare Assistance System</p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center space-x-2 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-teal-50 text-teal-700 shadow-xs border border-teal-200/60"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "text-teal-600" : "text-slate-400"}`} />
                  <span>{link.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Action Tools: Accessibility Mode, Login & Emergency */}
          <div className="hidden sm:flex items-center space-x-2.5">
            {/* Official Portal Login or User Badge */}
            {currentUser ? (
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center space-x-1.5 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse inline-block" />
                  <span>{currentUser.full_name?.split(' ')[0] || 'Citizen'}</span>
                </span>
                <button
                  onClick={handleLogout}
                  className="px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs ${
                  pathname === "/login"
                    ? "bg-slate-900 text-white ring-2 ring-teal-500"
                    : "bg-teal-600 hover:bg-teal-700 text-white"
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Portal Login</span>
              </Link>
            )}

            {/* Senior Friendly Mode Button */}
            <button
              onClick={toggleElderlyMode}
              title="Toggle Large Fonts & High-Contrast for Seniors"
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                elderlyMode
                  ? "bg-amber-500 text-white border-amber-600 shadow-sm ring-2 ring-amber-300"
                  : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>{elderlyMode ? "Elderly ON" : "Senior Assist"}</span>
            </button>

            {/* Emergency Hotline */}
            <a
              href="tel:112"
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
              <span>ER: 112</span>
            </a>
          </div>

          {/* Mobile menu button */}
          <div className="flex lg:hidden items-center space-x-2">
            <button
              onClick={toggleElderlyMode}
              className={`p-2 rounded-lg border text-xs font-semibold ${
                elderlyMode ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              <Eye className="w-5 h-5" />
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 focus:outline-none"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile dropdown menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-2">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center space-x-3 px-4 py-3 rounded-xl text-base font-medium ${
                  isActive
                    ? "bg-teal-50 text-teal-700 border border-teal-200"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-5 h-5 text-teal-600" />
                <span>{link.name}</span>
              </Link>
            );
          })}
          <div className="pt-2 space-y-2">
            {currentUser ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-100 border border-slate-200">
                <span className="text-sm font-bold text-slate-900">
                  Signed in as {currentUser.full_name || currentUser.email}
                </span>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-xl bg-teal-600 text-white font-bold text-center shadow-xs"
              >
                <Lock className="w-5 h-5" />
                <span>Official MediWise Portal Login</span>
              </Link>
            )}
            <a
              href="tel:112"
              className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-xl bg-rose-600 text-white font-bold text-center"
            >
              <PhoneCall className="w-5 h-5" />
              <span>Emergency Ambulance / SOS: 112</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

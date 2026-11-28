import React from "react";
import Link from "next/link";
import { HeartPulse, ShieldAlert, HeartHandshake, PhoneCall } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 pt-12 pb-8 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Columns */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          
          {/* Brand & Mission */}
          <div className="md:col-span-1 space-y-4">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-lg bg-teal-500 flex items-center justify-center text-slate-900 font-bold">
                <HeartPulse className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-black tracking-tight text-white">MediWise</span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Empowering patients and caregivers with AI-guided hospital recommendations, transparent cost estimations, centralized elderly appointment tracking, and instant medical report explanations.
            </p>
          </div>

          {/* Module 1 & 2 Quick Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-teal-400">Core Services</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/hospitals" className="hover:text-white transition-colors">
                  Hospital Finder & Budget Filter
                </Link>
              </li>
              <li>
                <Link href="/hospitals" className="hover:text-white transition-colors">
                  Healthcare Expense Estimator
                </Link>
              </li>
              <li>
                <Link href="/family" className="hover:text-white transition-colors">
                  Family Healthcare Profiles
                </Link>
              </li>
              <li>
                <Link href="/family" className="hover:text-white transition-colors">
                  Elderly Care & Caregiver Reminders
                </Link>
              </li>
              <li>
                <Link href="/report-analyzer" className="hover:text-white transition-colors">
                  AI Medical Report Interpreter
                </Link>
              </li>
            </ul>
          </div>

          {/* Health & Accessibility */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-teal-400">Accessibility & Trust</h4>
            <div className="space-y-2 text-sm text-slate-400">
              <div className="flex items-start space-x-2">
                <HeartHandshake className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <span>Senior Accessible: High-contrast & large-text typography ready.</span>
              </div>
              <div className="flex items-start space-x-2">
                <PhoneCall className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                <span>24/7 National Emergency Hotline: 112 / Ambulance: 108</span>
              </div>
            </div>
          </div>

          {/* Medical Disclaimer Alert */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 space-y-2">
            <div className="flex items-center space-x-2 text-amber-400 text-sm font-semibold">
              <ShieldAlert className="w-4 h-4" />
              <span>Medical Disclaimer</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              MedWise AI provides educational assistance and information retrieval. Content is not clinical diagnosis or medical prescription. Always seek the advice of a qualified physician with any medical questions.
            </p>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>© {new Date().getFullYear()} MediWise Official Healthcare Portal. Built with care.</p>
          <div className="flex space-x-6">
            <span>HIPAA-inspired Privacy Principles</span>
            <span>Transparent Expense Guidance</span>
            <span>Elderly First Design</span>
          </div>
        </div>

      </div>
    </footer>
  );
}

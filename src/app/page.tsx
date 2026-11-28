import Link from "next/link";
import { 
  Building2, 
  Users, 
  FileText, 
  ShieldCheck, 
  Calculator, 
  Bell, 
  Sparkles, 
  ArrowRight, 
  HeartHandshake, 
  Star, 
  Activity,
  CheckCircle2,
  Stethoscope,
  HeartPulse,
  Lock
} from "lucide-react";

export default function Home() {
  return (
    <div className="space-y-16 pb-20">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-teal-50/70 via-slate-50 to-white pt-16 pb-20 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto space-y-6">
            
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-teal-100 text-teal-800 text-xs font-bold border border-teal-200">
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              <span>Next-Gen Healthcare Guidance Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-tight">
              Welcome to{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-emerald-600">
                MediWise
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-normal">
              A comprehensive full-stack healthcare ecosystem designed to eliminate medical uncertainty. 
              Find suitable hospitals within your financial budget, manage appointments for elderly family members, 
              and understand complex lab test reports in simple, patient-friendly language.
            </p>

            {/* Quick Action Links */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/login"
                className="flex items-center space-x-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-teal-700 via-teal-800 to-slate-900 text-white font-bold text-sm shadow-xl shadow-teal-900/20 border border-teal-500/30 hover:brightness-110 transition-all"
              >
                <Lock className="w-4 h-4 text-teal-300" />
                <span>Official Portal Login</span>
              </Link>

              <Link
                href="/hospitals"
                className="flex items-center space-x-2 px-6 py-3.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-lg shadow-teal-600/25 transition-all"
              >
                <Building2 className="w-4 h-4" />
                <span>Find Hospitals & Estimate Budget</span>
              </Link>
              
              <Link
                href="/report-analyzer"
                className="flex items-center space-x-2 px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-100 text-slate-800 font-bold text-sm border border-slate-300 shadow-xs transition-all"
              >
                <FileText className="w-4 h-4 text-teal-600" />
                <span>Analyze Medical Report</span>
              </Link>

              <Link
                href="/family"
                className="flex items-center space-x-2 px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-xs transition-all"
              >
                <Users className="w-4 h-4 text-emerald-400" />
                <span>Family & Elderly Care</span>
              </Link>
            </div>

            {/* Trust Highlights */}
            <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-medium text-slate-500">
              <div className="flex items-center justify-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600" />
                <span>Transparent Cost Ranges</span>
              </div>
              <div className="flex items-center justify-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600" />
                <span>Verified Patient Reviews</span>
              </div>
              <div className="flex items-center justify-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600" />
                <span>Caregiver Reminders</span>
              </div>
              <div className="flex items-center justify-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600" />
                <span>OCR AI Explanations</span>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* The 3 Core Modules Spotlight */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl font-black text-slate-900">
            Three Integrated Healthcare Modules
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            Integrated architecture combining cost forecasting, multi-generation appointment tracking, and diagnostic lab intelligence.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Module 1 Card */}
          <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xs hover:shadow-lg transition-all duration-200 flex flex-col justify-between group">
            <div className="space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 border border-teal-200 flex items-center justify-center">
                <Building2 className="w-7 h-7" />
              </div>
              
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-teal-600">Module 01</span>
                <h3 className="text-xl font-bold text-slate-900 mt-1">
                  Hospital Recommendation & Budget Estimator
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Helps users identify suitable hospitals tailored to medical specialty and financial capacity. 
                  View Google ratings, real patient reviews, and calculate out-of-pocket surgery costs before visiting.
                </p>
              </div>

              <div className="space-y-2.5 text-xs text-slate-600 border-t border-slate-100 pt-4">
                <div className="flex items-start space-x-2">
                  <Calculator className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>Itemized cost estimator for surgeries, room types & tests</span>
                </div>
                <div className="flex items-start space-x-2">
                  <Star className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <span>Multi-criteria filter: Budget, Google rating, ICU beds & distance</span>
                </div>
                <div className="flex items-start space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Cashless insurance TPA tie-up verification</span>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <Link
                href="/hospitals"
                className="inline-flex items-center space-x-2 text-sm font-bold text-teal-700 hover:text-teal-800 group-hover:translate-x-1 transition-transform"
              >
                <span>Explore Hospital Finder</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Module 2 Card */}
          <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xs hover:shadow-lg transition-all duration-200 flex flex-col justify-between group">
            <div className="space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
                <Users className="w-7 h-7" />
              </div>
              
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600">Module 02</span>
                <h3 className="text-xl font-bold text-slate-900 mt-1">
                  Family Healthcare & Elderly Management
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  A centralized dashboard to manage appointments across generations. 
                  Includes high-contrast Elderly Mode, caregiver proxy management, automated reminder alerts, and prescription history.
                </p>
              </div>

              <div className="space-y-2.5 text-xs text-slate-600 border-t border-slate-100 pt-4">
                <div className="flex items-start space-x-2">
                  <Bell className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>Automated 24-hour & 2-hour SMS/app appointment reminders</span>
                </div>
                <div className="flex items-start space-x-2">
                  <HeartHandshake className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>Elderly accessible view with large text & high-contrast mode</span>
                </div>
                <div className="flex items-start space-x-2">
                  <Stethoscope className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <span>Digital prescription repository with medication timings</span>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <Link
                href="/family"
                className="inline-flex items-center space-x-2 text-sm font-bold text-amber-700 hover:text-amber-800 group-hover:translate-x-1 transition-transform"
              >
                <span>Manage Family & Appointments</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Module 3 Card */}
          <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xs hover:shadow-lg transition-all duration-200 flex flex-col justify-between group">
            <div className="space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center">
                <FileText className="w-7 h-7" />
              </div>
              
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Module 03</span>
                <h3 className="text-xl font-bold text-slate-900 mt-1">
                  AI Medical Report Analyzer & Nutrition
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Uses OCR and AI to extract biomarkers from lab reports (blood tests, lipid, thyroid). 
                  Generates plain-language health explanations, identifies nutritional deficiencies, and guides specialist follow-ups.
                </p>
              </div>

              <div className="space-y-2.5 text-xs text-slate-600 border-t border-slate-100 pt-4">
                <div className="flex items-start space-x-2">
                  <Activity className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <span>Traffic-light health indicators (Normal, Low, High, Critical)</span>
                </div>
                <div className="flex items-start space-x-2">
                  <HeartPulse className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>Identifies common deficiencies (Vitamin D, B12, Iron, Calcium)</span>
                </div>
                <div className="flex items-start space-x-2">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <span>Suggests targeted questions to ask your treating physician</span>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <Link
                href="/report-analyzer"
                className="inline-flex items-center space-x-2 text-sm font-bold text-indigo-700 hover:text-indigo-800 group-hover:translate-x-1 transition-transform"
              >
                <span>Analyze Lab Report</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* Interactive Platform Demo Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 rounded-3xl p-8 sm:p-12 text-white relative overflow-hidden shadow-xl">
          <div className="max-w-2xl space-y-4 relative z-10">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Immediate Readiness
            </span>
            <h3 className="text-2xl sm:text-3xl font-black">
              Ready to experience transparent healthcare?
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Test out our pre-loaded real-world clinical reports, simulate procedure costs across community and super-specialty hospitals, or schedule an elderly checkup.
            </p>
            <div className="pt-3 flex flex-wrap gap-3">
              <Link
                href="/hospitals"
                className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-900 font-bold text-sm shadow-sm transition-colors"
              >
                Test Hospital Estimator
              </Link>
              <Link
                href="/report-analyzer"
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/20 transition-colors"
              >
                Test Sample Lab Report
              </Link>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}

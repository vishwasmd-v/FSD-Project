"use client";

import React from "react";
import { NutritionalInsight } from "@/types";
import { Utensils, AlertCircle, Apple, Lightbulb, CheckCircle2 } from "lucide-react";

interface NutritionalGuidanceCardProps {
  insights: NutritionalInsight[];
}

export default function NutritionalGuidanceCard({ insights }: NutritionalGuidanceCardProps) {
  if (!insights || insights.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-6">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
          <Utensils className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Nutritional Deficiencies & Dietary Guidance
          </h3>
          <p className="text-xs text-slate-500">
            Scientifically backed nutritional insights identified from your test indicators.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {insights.map((insight, idx) => (
          <div
            key={idx}
            className="p-5 rounded-2xl border border-amber-200/80 bg-amber-50/30 space-y-3.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Deficiency Indicator
                </span>
                <h4 className="text-base font-bold text-slate-900">
                  {insight.nutrient} ({insight.deficiencyName})
                </h4>
              </div>
              <span className="self-start sm:self-auto px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                {insight.status} Level Detected
              </span>
            </div>

            {/* Possible Causes & Common Symptoms */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                <span className="font-bold text-slate-800 flex items-center space-x-1">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Possible Causes:</span>
                </span>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  {insight.possibleCauses.map((cause, cIdx) => (
                    <li key={cIdx}>{cause}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                <span className="font-bold text-slate-800 flex items-center space-x-1">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                  <span>Common Symptoms:</span>
                </span>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  {insight.commonSymptoms.map((sym, sIdx) => (
                    <li key={sIdx}>{sym}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Recommended Foods */}
            <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200 text-xs space-y-2">
              <span className="font-bold text-emerald-900 flex items-center space-x-1.5">
                <Apple className="w-4 h-4 text-emerald-700" />
                <span>Recommended Natural Nutrient Sources:</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {insight.recommendedFoods.map((food, fIdx) => (
                  <span
                    key={fIdx}
                    className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 font-semibold"
                  >
                    ✓ {food}
                  </span>
                ))}
              </div>
              <div className="pt-2 text-emerald-950 flex items-start space-x-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Dietary Tip: </strong>
                  {insight.dietaryTips}
                </span>
              </div>
            </div>

          </div>
        ))}
      </div>
    </div>
  );
}

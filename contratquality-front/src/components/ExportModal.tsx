"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileSpreadsheet,
  X,
  Calendar,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Layers,
  Table2,
  SlidersHorizontal,
  BarChart3,
  Wrench,
  Network,
} from "lucide-react";
import { fetchAvailablePeriods, exportPeriodExcel } from "@/services/api";
import { cn } from "@/lib/utils";

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPeriod: string;
  targets: Record<string, { min: string; max: string; bMin: string; bMax: string }>;
  defaultTargets: Record<string, { min: string; max: string; bMin: string; bMax: string }>;
  onExportSuccess?: (period: string, filename: string) => void;
}

const SHEETS_PREVIEW = [
  {
    name: "Synthèse Partenaires",
    desc: "Classement, volumes, Bonus (+), Malus (-) & Net global",
    icon: BarChart3,
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200/80",
  },
  {
    name: "RACC - Rang 1 & 2",
    desc: "12 KPI par zone : Num, Dénum, Résultat, Bonus & Malus",
    icon: Network,
    accent: "text-blue-700 bg-blue-50 border-blue-200/80",
  },
  {
    name: "RACC - Autres KPI",
    desc: "7 KPI qualité (SATCLI, Plainte, GEM, TNH, Cadrage, PTO)",
    icon: Layers,
    accent: "text-sky-700 bg-sky-50 border-sky-200/80",
  },
  {
    name: "SAV - Indicateurs",
    desc: "7 KPI SAV (CR OK, Sécu, Audit, SATCLI, CCR, REE, TNH)",
    icon: Wrench,
    accent: "text-indigo-700 bg-indigo-50 border-indigo-200/80",
  },
  {
    name: "Base Détaillée",
    desc: "Table filtrable & prête TCD (tous partenaires × 26 KPI)",
    icon: Table2,
    accent: "text-slate-700 bg-slate-100 border-slate-200",
  },
  {
    name: "Paramètres & Seuils",
    desc: "Barème contractuel Min/Max & formules appliquées",
    icon: SlidersHorizontal,
    accent: "text-amber-700 bg-amber-50 border-amber-200/80",
  },
];

const formatPeriodLabel = (p: string): string => {
  const parts = p.split("-");
  if (parts.length !== 2) return p;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!year || !month || month < 1 || month > 12) return p;
  const d = new Date(year, month - 1, 1);
  const label = d.toLocaleDateString("fr-FR", { month: "short", year: "numeric" });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

export default function ExportModal({
  isOpen,
  onClose,
  currentPeriod,
  targets,
  defaultTargets,
  onExportSuccess,
}: ExportModalProps) {
  const [selectedPeriod, setSelectedPeriod] = useState(currentPeriod);
  const [availablePeriods, setAvailablePeriods] = useState<string[]>([]);
  const [loadingPeriods, setLoadingPeriods] = useState(false);
  const [useCustomTargets, setUseCustomTargets] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportDone, setExportDone] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedPeriod(currentPeriod);
      setExportError(null);
      setExportDone(false);
      setLoadingPeriods(true);
      fetchAvailablePeriods()
        .then((periods) => setAvailablePeriods(periods || []))
        .catch(() => setAvailablePeriods([]))
        .finally(() => setLoadingPeriods(false));
    }
  }, [isOpen, currentPeriod]);

  const buildPayload = (src: Record<string, { min: string; max: string; bMin: string; bMax: string }>) => ({
    bonusMin: -2,
    bonusMax: 3,
    facteurG29: 1,
    facteurG44: 1,
    facteurG45: 1,
    facteurG46: 1,
    targets: Object.fromEntries(
      Object.entries(src).map(([key, val]) => [
        key,
        {
          pointMin: parseFloat(val.min) || 0,
          pointMax: parseFloat(val.max) || 0,
          bonusMin: val.bMin != null && val.bMin !== "" ? parseFloat(val.bMin) : null,
          bonusMax: val.bMax != null && val.bMax !== "" ? parseFloat(val.bMax) : null,
        },
      ])
    ),
  });

  const handleDownload = async () => {
    if (!selectedPeriod) {
      setExportError("Veuillez sélectionner une période valide.");
      return;
    }
    setIsExporting(true);
    setExportError(null);
    setExportDone(false);

    try {
      const payload = buildPayload(useCustomTargets ? targets : defaultTargets);
      const { blob, filename } = await exportPeriodExcel(selectedPeriod, payload);

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setExportDone(true);
      onExportSuccess?.(selectedPeriod, filename);
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err: any) {
      setExportError(err?.message || "Impossible de générer l'export Excel.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isExporting && onClose()}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
          />

          {/* Dialog */}
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="relative z-10 w-full max-w-2xl bg-white rounded-3xl border border-slate-200/90 shadow-[0_24px_70px_-18px_rgba(15,23,42,0.28)] overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-5 bg-slate-900 text-white flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                  <FileSpreadsheet size={22} />
                </div>
                <div>
                  <h2 id="export-modal-title" className="text-lg font-extrabold tracking-tight leading-snug">
                    Export Excel Complet par Période
                  </h2>
                  <p className="text-xs text-slate-300 font-medium mt-0.5">
                    Tous les partenaires • 26 indicateurs • Num, Dénum, Résultat, Bonus &amp; Malus
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isExporting && onClose()}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto custom-scrollbar">
              {/* Period Selection */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="export-period-input"
                    className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"
                  >
                    <Calendar size={14} className="text-blue-600" />
                    Période à exporter
                  </label>
                  <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                    Format AAAA-MM
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input
                    id="export-period-input"
                    type="month"
                    value={selectedPeriod}
                    onChange={(e) => {
                      setSelectedPeriod(e.target.value);
                      setExportError(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-extrabold text-slate-900 tabular-nums focus:bg-white focus:border-blue-500 focus:ring-3 focus:ring-blue-500/10 outline-none transition-all"
                  />

                  {/* Quick Period Chips */}
                  <div className="flex-1 flex items-center gap-1.5 flex-wrap">
                    {loadingPeriods ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 px-2">
                        <Loader2 size={13} className="animate-spin" /> Périodes disponibles...
                      </span>
                    ) : availablePeriods.length > 0 ? (
                      availablePeriods.slice(0, 6).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setSelectedPeriod(p);
                            setExportError(null);
                          }}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer tabular-nums",
                            selectedPeriod === p
                              ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                              : "bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:text-slate-900"
                          )}
                        >
                          {formatPeriodLabel(p)}
                        </button>
                      ))
                    ) : (
                      <span className="text-xs font-medium text-slate-400">
                        Sélectionnez le mois souhaité
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Threshold Mode */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-slate-800">Barème Bonus / Malus appliqué</p>
                  <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                    Utiliser vos paramètres sauvegardés/actifs ou les valeurs d&apos;usine
                  </p>
                </div>
                <div className="flex p-1 bg-white rounded-xl border border-slate-200 shrink-0 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => setUseCustomTargets(true)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer",
                      useCustomTargets ? "bg-slate-900 text-white shadow-2xs" : "text-slate-500 hover:text-slate-900"
                    )}
                  >
                    Paramètres sauvegardés
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseCustomTargets(false)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer",
                      !useCustomTargets ? "bg-slate-900 text-white shadow-2xs" : "text-slate-500 hover:text-slate-900"
                    )}
                  >
                    Valeurs d&apos;usine
                  </button>
                </div>
              </div>

              {/* Workbook Architecture Preview */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Structure du classeur Excel (6 onglets mis en forme)
                  </p>
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    Volets figés • Filtres • Couleurs
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SHEETS_PREVIEW.map((sheet, idx) => {
                    const Icon = sheet.icon;
                    return (
                      <div
                        key={sheet.name}
                        className="flex items-start gap-3 p-3 rounded-xl bg-white border border-slate-200/80"
                      >
                        <div className={cn("p-2 rounded-lg border shrink-0", sheet.accent)}>
                          <Icon size={15} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {idx + 1}. {sheet.name}
                          </p>
                          <p className="text-[11px] font-medium text-slate-500 leading-snug mt-0.5">
                            {sheet.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Error / Success feedback */}
              {exportError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5">
                  <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  <p className="text-xs font-bold text-rose-800">{exportError}</p>
                </div>
              )}

              {exportDone && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <p className="text-xs font-extrabold text-emerald-800">
                    Classeur Excel généré et téléchargé avec succès !
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold text-slate-500 hidden sm:block">
                Fichier : <span className="font-mono text-slate-700">ContratQualite_Complet_{selectedPeriod}.xlsx</span>
              </p>
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isExporting}
                  className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isExporting || !selectedPeriod}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs font-extrabold shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isExporting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Génération Excel...</span>
                    </>
                  ) : (
                    <>
                      <Download size={15} />
                      <span>Télécharger (.xlsx)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

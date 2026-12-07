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
  Users,
  GitBranch,
  Info,
} from "lucide-react";
import {
  fetchAvailablePeriods,
  fetchPeriodExportMeta,
  exportPeriodExcel,
  exportPeriodKynExcel,
  PeriodExportMeta,
} from "@/services/api";
import { cn } from "@/lib/utils";

type ExportType = "PARTNER_SUMMARY" | "PARTNER_KYN_MATRIX";

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPeriod: string;
  targets: Record<string, { min: string; max: string; bMin: string; bMax: string }>;
  defaultTargets: Record<string, { min: string; max: string; bMin: string; bMax: string }>;
  onExportSuccess?: (period: string, filename: string) => void;
}

const SUMMARY_SHEETS_PREVIEW = [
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
    accent: "text-teal-700 bg-teal-50 border-teal-200/80",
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

const KYN_SHEETS_PREVIEW = [
  {
    name: "Feuille 1 : RACC (19 KPI)",
    desc: "Vertical : TOTAL → Partenaire → KYN pliables · Horizontal : B. TOT. + SATCLI, Plainte, GEM, TNH, Cadrage, PTO, Rang 1 & Rang 2 (Num, Dénum, Résultat, Bonus)",
    icon: Network,
    accent: "text-blue-700 bg-blue-50 border-blue-200/80",
  },
  {
    name: "Feuille 2 : SAV (7 KPI)",
    desc: "Vertical : TOTAL → Partenaire → KYN pliables · Horizontal : B. TOT. + CR OK, Sécurisation, Audit 90e, SATCLI SAV, CCR, REE 90e, TNH SAV (Num, Dénum, Résultat, Bonus)",
    icon: Wrench,
    accent: "text-teal-700 bg-teal-50 border-teal-200/80",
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
  const [exportType, setExportType] = useState<ExportType>("PARTNER_KYN_MATRIX");
  const [selectedPeriod, setSelectedPeriod] = useState(currentPeriod);
  const [availablePeriods, setAvailablePeriods] = useState<string[]>([]);
  const [periodMeta, setPeriodMeta] = useState<PeriodExportMeta | null>(null);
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

  useEffect(() => {
    if (!isOpen || !selectedPeriod) return;
    let cancelled = false;
    fetchPeriodExportMeta(selectedPeriod).then((meta) => {
      if (!cancelled) setPeriodMeta(meta);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedPeriod]);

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
      const { blob, filename } =
        exportType === "PARTNER_KYN_MATRIX"
          ? await exportPeriodKynExcel(selectedPeriod, payload)
          : await exportPeriodExcel(selectedPeriod, payload);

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

  const targetFilename =
    exportType === "PARTNER_KYN_MATRIX"
      ? `ContratQualite_Partenaires_KYN_${selectedPeriod}.xlsx`
      : `ContratQualite_Complet_${selectedPeriod}.xlsx`;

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
            className="relative z-10 w-full max-w-2xl bg-white rounded-3xl border border-slate-200/90 shadow-[0_24px_70px_-18px_rgba(15,23,42,0.3)] overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-5 bg-slate-900 text-white flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                  <FileSpreadsheet size={22} />
                </div>
                <div>
                  <h2 id="export-modal-title" className="text-lg font-extrabold tracking-tight leading-snug">
                    Centre d&apos;Export Excel par Période
                  </h2>
                  <p className="text-xs text-slate-300 font-medium mt-0.5">
                    Choisissez le format adapté : Synthèse Partenaires (6 onglets) ou Matrice Partenaires &amp; KYN (2 feuilles)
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
              {/* 2-Card Export Format Selector */}
              <div className="space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  1. Format du classeur Excel
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Mode A: New Partner + KYN 2-sheet Matrix */}
                  <button
                    type="button"
                    onClick={() => {
                      setExportType("PARTNER_KYN_MATRIX");
                      setExportError(null);
                    }}
                    className={cn(
                      "relative text-left p-4 rounded-2xl border-2 transition-all cursor-pointer group",
                      exportType === "PARTNER_KYN_MATRIX"
                        ? "border-blue-600 bg-blue-50/55 shadow-[0_10px_24px_-12px_rgba(37,99,235,0.35)]"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={cn(
                          "p-2 rounded-xl border transition-colors",
                          exportType === "PARTNER_KYN_MATRIX"
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        )}
                      >
                        <GitBranch size={16} />
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-600 text-white">
                        Nouveau · 2 Feuilles
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-950 mt-3 tracking-tight">
                      Partenaires &amp; KYN (RACC / SAV)
                    </h3>
                    <p className="text-[11px] font-medium text-slate-500 mt-1 leading-relaxed">
                      Vertical : <strong className="text-slate-700">TOTAL → Partenaire → KYN</strong> · Horizontal : tous les indicateurs (Num, Dénum, Résultat, Bonus).
                    </p>
                  </button>

                  {/* Mode B: Existing 6-sheet Partner Executive Export */}
                  <button
                    type="button"
                    onClick={() => {
                      setExportType("PARTNER_SUMMARY");
                      setExportError(null);
                    }}
                    className={cn(
                      "relative text-left p-4 rounded-2xl border-2 transition-all cursor-pointer group",
                      exportType === "PARTNER_SUMMARY"
                        ? "border-emerald-600 bg-emerald-50/55 shadow-[0_10px_24px_-12px_rgba(16,185,129,0.35)]"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={cn(
                          "p-2 rounded-xl border transition-colors",
                          exportType === "PARTNER_SUMMARY"
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        )}
                      >
                        <Layers size={16} />
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                        6 Onglets
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-950 mt-3 tracking-tight">
                      Synthèse Globale Partenaires
                    </h3>
                    <p className="text-[11px] font-medium text-slate-500 mt-1 leading-relaxed">
                      Classement partenaires, Bonus/Malus séparés, base normalisée TCD &amp; barème contractuel.
                    </p>
                  </button>
                </div>
              </div>

              {/* Period Selection */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label
                    htmlFor="export-period-input"
                    className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"
                  >
                    <Calendar size={14} className="text-blue-600" />
                    2. Période à exporter
                  </label>
                  {periodMeta && periodMeta.hasData && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold font-mono text-slate-700 tabular-nums">
                      <Users size={11} className="text-blue-600" />
                      {periodMeta.partnerCount} partenaires · {periodMeta.kynCount} KYN
                    </span>
                  )}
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
                    className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-extrabold font-mono text-slate-900 tabular-nums focus:bg-white focus:border-blue-500 focus:ring-3 focus:ring-blue-500/10 outline-none transition-all"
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

                {/* Helpful notice when legacy period has partners but 0 KYN rows yet */}
                {exportType === "PARTNER_KYN_MATRIX" && periodMeta && periodMeta.hasData && periodMeta.kynCount === 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/90 flex items-start gap-2.5">
                    <Info size={15} className="text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-[11px] font-semibold text-amber-800 leading-snug">
                      Cette période a été importée avant l&apos;activation du suivi par KYN. L&apos;export contiendra les partenaires ; réimportez les fichiers sources de <strong>{selectedPeriod}</strong> pour inclure toutes les lignes KYN détaillées.
                    </p>
                  </div>
                )}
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
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {exportType === "PARTNER_KYN_MATRIX"
                      ? "Aperçu du classeur Partenaires & KYN (2 feuilles)"
                      : "Structure du classeur Synthèse (6 onglets)"}
                  </p>
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    {exportType === "PARTNER_KYN_MATRIX"
                      ? "Groupes [+]/[-] · Volets figés · Filtres"
                      : "Volets figés · Filtres · Couleurs"}
                  </span>
                </div>

                {exportType === "PARTNER_KYN_MATRIX" ? (
                  <div className="space-y-2.5">
                    {KYN_SHEETS_PREVIEW.map((sheet) => {
                      const Icon = sheet.icon;
                      return (
                        <div
                          key={sheet.name}
                          className="flex items-start gap-3 p-3.5 rounded-xl bg-white border border-slate-200/85"
                        >
                          <div className={cn("p-2 rounded-lg border shrink-0", sheet.accent)}>
                            <Icon size={16} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-slate-900">{sheet.name}</p>
                            <p className="text-[11px] font-medium text-slate-500 leading-relaxed mt-0.5">
                              {sheet.desc}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SUMMARY_SHEETS_PREVIEW.map((sheet, idx) => {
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
                )}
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
              <p className="text-[11px] font-semibold text-slate-500 hidden sm:block truncate">
                Fichier : <span className="font-mono text-slate-700">{targetFilename}</span>
              </p>
              <div className="flex items-center gap-2.5 ml-auto shrink-0">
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
                  className={cn(
                    "btn-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-extrabold shadow-sm active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
                    exportType === "PARTNER_KYN_MATRIX"
                      ? "bg-blue-600 hover:bg-blue-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  )}
                >
                  {isExporting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Génération Excel...</span>
                    </>
                  ) : (
                    <>
                      <Download size={15} />
                      <span>
                        {exportType === "PARTNER_KYN_MATRIX"
                          ? "Télécharger Matrice KYN (.xlsx)"
                          : "Télécharger Synthèse (.xlsx)"}
                      </span>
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

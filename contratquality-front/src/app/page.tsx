"use client";

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import FileUpload from "@/components/FileUpload";
import IndicatorsTable from "@/components/IndicatorsTable";
import PartnerOverview from "@/components/PartnerOverview";
import InteractiveBackground from "@/components/InteractiveBackground";
import FadeIn from "@/components/animations/FadeIn";
import SlideUp from "@/components/animations/SlideUp";
import { ReportResponse } from "@/types";
import {
  BarChart3,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Star,
  Frown,
  Network,
  Crop,
  Zap,
  Wrench,
  ClipboardCheck,
  Timer,
  Trash2,
  Loader2,
  ArrowLeft,
  DatabaseZap,
  ChevronDown,
  Check,
  X,
  Globe2,
  Calendar,
  Sparkles,
  Building2,
} from "lucide-react";
import {
  fetchReport,
  deleteReport,
  uploadRangFile,
  uploadSatcliFile,
  uploadPlainteFile,
  uploadPtoFile,
  uploadCadrageFile,
  uploadGemNokFile,
  uploadSavFile,
  uploadAuditFile,
  uploadReeFile,
  calculateAllBonuses,
} from "@/services/api";
import { cn } from "@/lib/utils";

export const DEFAULT_TARGETS: Record<string, { min: string; max: string; bMin: string; bMax: string }> = {
  // RACC - RANG 1 & RANG 2 (Carré × PDM)
  "PLP-A": { min: "94", max: "99", bMin: "-2", bMax: "3" },
  "PLP-B": { min: "92", max: "98", bMin: "-2", bMax: "3" },
  "PLP-C": { min: "91", max: "98", bMin: "-2", bMax: "3" },
  "Hotline-A": { min: "86", max: "93", bMin: "-2", bMax: "3" },
  "Hotline-B": { min: "79", max: "90", bMin: "-2", bMax: "3" },
  "Hotline-C": { min: "78", max: "85", bMin: "-2", bMax: "3" },
  "Construction-A": { min: "79", max: "87", bMin: "-2", bMax: "3" },
  "Construction-B": { min: "76", max: "86", bMin: "-2", bMax: "3" },
  "Construction-C": { min: "70", max: "80", bMin: "-2", bMax: "3" },
  "RANG2-A": { min: "70", max: "74", bMin: "-2", bMax: "3" },
  "RANG2-B": { min: "66", max: "77", bMin: "-2", bMax: "3" },
  "RANG2-C": { min: "60", max: "65", bMin: "-2", bMax: "3" },

  // RACC - AUTRES
  SATCLI_OK: { min: "88", max: "95", bMin: "-2", bMax: "3" },
  SATCLI_NOK: { min: "39", max: "59", bMin: "-2", bMax: "2" },
  PLAINTE: { min: "2", max: "0.5", bMin: "-2", bMax: "2" },
  GEM_NOK: { min: "80", max: "89", bMin: "-1", bMax: "1" },
  TNH: { min: "1.5", max: "0.5", bMin: "-2", bMax: "1" },
  CADRAGE: { min: "2", max: "1", bMin: "-2", bMax: "1" },
  INCOHERENCE_PTO: { min: "0.5", max: "0", bMin: "-2", bMax: "1" },

  // SAV
  SAV_PERF: { min: "81", max: "88", bMin: "-2", bMax: "2" },
  SAV_SECURISATION: { min: "3", max: "0", bMin: "-2", bMax: "2" },
  AUDIT: { min: "2", max: "0", bMin: "-1", bMax: "1" },
  SAV_SATCLI: { min: "10", max: "0", bMin: "-2", bMax: "2" },
  SAV_CCR: { min: "2", max: "1", bMin: "-3", bMax: "3" },
  REE: { min: "7", max: "2", bMin: "-2", bMax: "2" },
  SAV_TNH: { min: "5", max: "2", bMin: "-2", bMax: "1" },
};

export default function Home() {
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [allReports, setAllReports] = useState<ReportResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const [isDeleting, setIsDeleting] = useState(false);
  const [showUploads, setShowUploads] = useState(true);
  const [uploadCategory, setUploadCategory] = useState<"RACC" | "SAV">("RACC");

  const [viewState, setViewState] = useState<"OVERVIEW" | "DETAIL">("OVERVIEW");
  const [selectedPartner, setSelectedPartner] = useState<string>("GLOBAL");
  const [isPartnerDropdownOpen, setIsPartnerDropdownOpen] = useState(false);
  const [partnerSearch, setPartnerSearch] = useState("");

  const [overviewBonuses, setOverviewBonuses] = useState<
    Record<string, { racc: number; sav: number; total: number }>
  >({});
  const [isLoadingBonuses, setIsLoadingBonuses] = useState(false);
  const [targets, setTargets] = useState(DEFAULT_TARGETS);

  const fetchAndCalculate = async (p: string) => {
    try {
      const data = await fetchReport(p);
      setAllReports(data || []);
      if (data && data.length > 0) {
        setIsLoadingBonuses(true);
        const payload = {
          bonusMin: -2,
          bonusMax: 3,
          facteurG29: 1,
          facteurG44: 1,
          facteurG45: 1,
          facteurG46: 1,
          targets: Object.fromEntries(
            Object.entries(targets).map(([key, val]) => [
              key,
              {
                pointMin: parseFloat(val.min) || 0,
                pointMax: parseFloat(val.max) || 0,
                bonusMin: val.bMin != null ? parseFloat(val.bMin) : null,
                bonusMax: val.bMax != null ? parseFloat(val.bMax) : null,
              },
            ])
          ),
        };
        const bonusData = await calculateAllBonuses(p, payload);

        const sums: Record<string, { racc: number; sav: number; total: number }> = {};
        for (const [partner, indicators] of Object.entries(bonusData || {})) {
          let racc = 0;
          let sav = 0;
          if (indicators && typeof indicators === "object") {
            Object.values(indicators).forEach((ind: any) => {
              const val = Number(ind?.bonusCalcule ?? ind?.bonus_calcule ?? 0);
              const id = ind?.indicatorId ?? ind?.indicator_id ?? "";
              if (id.startsWith("SAV_") || id === "AUDIT" || id === "REE") sav += val;
              else racc += val;
            });
          }
          sums[partner] = { racc, sav, total: racc + sav };
        }
        setOverviewBonuses(sums);
      } else {
        setOverviewBonuses({});
      }
    } catch (e) {
      console.error(e);
      setAllReports([]);
      setOverviewBonuses({});
    } finally {
      setIsLoadingBonuses(false);
    }
  };

  useEffect(() => {
    fetchAndCalculate(period);
  }, [period, targets]);

  const handleSuccess = (_data: any, sourceTitle?: string) => {
    setError(null);
    if (sourceTitle) {
      setSuccessNotice(`Source « ${sourceTitle} » injectée et agrégée avec succès pour ${period}.`);
      setTimeout(() => setSuccessNotice(null), 5000);
    }
    fetchAndCalculate(period);
  };

  const handleDeletePeriod = async () => {
    if (confirm(`Action irréversible.\nVoulez-vous vraiment supprimer toutes les données de la période ${period} ?`)) {
      setIsDeleting(true);
      try {
        await deleteReport(period);
        setAllReports([]);
        setOverviewBonuses({});
        setViewState("OVERVIEW");
        setShowUploads(true);
        setError(null);
        setSuccessNotice(`Données de la période ${period} réinitialisées.`);
        setTimeout(() => setSuccessNotice(null), 4000);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setIsDeleting(false);
      }
    }
  };

  const handlePartnerClick = (partner: string) => {
    setSelectedPartner(partner);
    setViewState("DETAIL");
    setIsPartnerDropdownOpen(false);
    setPartnerSearch("");
  };

  const globalReport = useMemo(
    () => allReports.find((r) => (r.partenaire || "GLOBAL") === "GLOBAL") || null,
    [allReports]
  );

  // État de synchronisation des 9 fichiers sources (dérivé du rapport GLOBAL)
  const syncStatus = useMemo(() => {
    const g = globalReport;
    const rangDenum = Number(g?.tnh?.denum || 0);
    const satOkDenum = Number((g?.satcli_ok || g?.satcliOk)?.denum || 0);
    const satNokDenum = Number((g?.satcli_nok || g?.satcliNok)?.denum || 0);
    const plainteDenum = Number((g?.taux_plainte || g?.tauxPlainte)?.denum || 0);
    const plainteNum = Number((g?.taux_plainte || g?.tauxPlainte)?.num || 0);
    const ptoDenum = Number((g?.incoherence_pto || g?.incoherencePto)?.denum || 0);
    const cadrageDenum = Number(g?.cadrage?.denum || 0);
    const gemDenum = Number((g?.gem_nok || g?.gemNok)?.denum || 0);

    const savDenum = Number((g?.sav_perf || g?.savPerf)?.denum || 0);
    const auditDenum = Number(g?.audit?.denum || 0);
    const reeDenum = Number(g?.ree?.denum || 0);

    const racc = {
      rang: { ok: rangDenum > 0, metric: `${rangDenum.toLocaleString("fr-FR")} RDV` },
      satcli: {
        ok: satOkDenum + satNokDenum > 0,
        metric: `${(satOkDenum + satNokDenum).toLocaleString("fr-FR")} notes`,
      },
      plainte: {
        ok: plainteDenum > 0,
        metric: `${plainteNum.toLocaleString("fr-FR")} tickets`,
      },
      pto: { ok: ptoDenum > 0, metric: `${ptoDenum.toLocaleString("fr-FR")} contrôles` },
      cadrage: { ok: cadrageDenum > 0, metric: `${cadrageDenum.toLocaleString("fr-FR")} photos` },
      gemnok: { ok: gemDenum > 0, metric: `${gemDenum.toLocaleString("fr-FR")} GEM TVC` },
    };

    const sav = {
      sav: { ok: savDenum > 0, metric: `${savDenum.toLocaleString("fr-FR")} interv.` },
      audit: { ok: auditDenum > 0, metric: `${auditDenum.toLocaleString("fr-FR")} audits` },
      ree: { ok: reeDenum > 0, metric: `${reeDenum.toLocaleString("fr-FR")} dossiers` },
    };

    const raccCount = Object.values(racc).filter((x) => x.ok).length;
    const savCount = Object.values(sav).filter((x) => x.ok).length;

    return { racc, sav, raccCount, savCount, totalCount: raccCount + savCount };
  }, [globalReport]);

  const currentReport = selectedPartner
    ? allReports.find((r) => (r.partenaire || "GLOBAL") === selectedPartner) || null
    : null;
  const hasData = allReports.length > 0 && syncStatus.totalCount > 0;

  const uniquePartners = useMemo(() => {
    const others = Array.from(
      new Set(allReports.map((r) => r.partenaire || "GLOBAL").filter((p) => p !== "GLOBAL"))
    ).sort((a, b) => a.localeCompare(b));
    return ["GLOBAL", ...others];
  }, [allReports]);

  const filteredDropdownPartners = useMemo(() => {
    if (!partnerSearch.trim()) return uniquePartners;
    const q = partnerSearch.toLowerCase();
    return uniquePartners.filter((p) => p.toLowerCase().includes(q));
  }, [uniquePartners, partnerSearch]);

  return (
    <main className="min-h-screen relative font-sans selection:bg-blue-100 bg-transparent pb-20 text-slate-800">
      <InteractiveBackground />
      <div className="max-w-[1440px] mx-auto space-y-6 relative z-10 p-4 md:p-6 lg:p-10">
        {/* TOP COMMAND BAR */}
        <FadeIn
          delay={0.05}
          className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-white/90 backdrop-blur-xl px-5 py-3.5 rounded-2xl border border-slate-200/90 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.08)] sticky top-3 z-50"
        >
          {/* Brand */}
          <div className="flex items-center justify-between">
            <div
              className="flex items-center gap-3.5 cursor-pointer group"
              onClick={() => setViewState("OVERVIEW")}
            >
              <div className="p-2.5 rounded-xl bg-slate-900 text-white shadow-sm group-hover:bg-blue-600 transition-colors">
                <BarChart3 size={22} />
              </div>
              <div>
                <h1 className="text-lg font-black text-slate-900 tracking-tight leading-none">
                  ContratQualité{" "}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">
                    Partenaire
                  </span>
                </h1>
                <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
                  Pilotage RACC & SAV • Référentiel Kyntus
                </p>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Period Selector */}
            <div className="flex items-center gap-2.5 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200/80 hover:border-slate-300 transition-colors">
              <Calendar size={15} className="text-blue-600 shrink-0" />
              <span className="font-extrabold text-slate-400 text-[10px] uppercase tracking-wider">Période</span>
              <input
                type="month"
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value);
                  setViewState("OVERVIEW");
                }}
                className="bg-transparent text-slate-900 font-black focus:outline-none cursor-pointer text-xs tabular-nums"
              />
            </div>

            {/* Partner Quick Switcher */}
            {hasData && (
              <div className="relative z-50">
                <button
                  type="button"
                  onClick={() => setIsPartnerDropdownOpen(!isPartnerDropdownOpen)}
                  className="flex items-center gap-2.5 bg-white px-4 py-2 rounded-xl border border-slate-200 hover:border-blue-400 transition-all cursor-pointer"
                >
                  <span className="font-extrabold text-slate-400 text-[10px] uppercase tracking-wider">Vue</span>
                  <span className="font-black text-slate-900 text-xs max-w-[140px] truncate">
                    {selectedPartner === "GLOBAL" ? "Vue Globale" : selectedPartner}
                  </span>
                  <ChevronDown
                    size={14}
                    className={cn(
                      "text-slate-400 transition-transform duration-200",
                      isPartnerDropdownOpen && "rotate-180"
                    )}
                  />
                </button>

                <AnimatePresence>
                  {isPartnerDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.97 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-full mt-2 w-72 bg-white border border-slate-200 shadow-xl rounded-2xl overflow-hidden flex flex-col max-h-[360px]"
                    >
                      <div className="p-2.5 border-b border-slate-100 bg-slate-50/70">
                        <input
                          type="text"
                          placeholder="Filtrer un partenaire..."
                          value={partnerSearch}
                          onChange={(e) => setPartnerSearch(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-400"
                        />
                      </div>
                      <div className="overflow-y-auto p-1.5 space-y-0.5 custom-scrollbar">
                        {filteredDropdownPartners.map((p) => {
                          const bonusTot = overviewBonuses[p]?.total;
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => handlePartnerClick(p)}
                              className={cn(
                                "w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all text-left cursor-pointer",
                                selectedPartner === p && viewState === "DETAIL"
                                  ? "bg-blue-50 text-blue-700"
                                  : "text-slate-700 hover:bg-slate-50"
                              )}
                            >
                              <span className="truncate flex items-center gap-2 pr-2">
                                {p === "GLOBAL" ? (
                                  <Globe2 size={14} className="text-blue-600 shrink-0" />
                                ) : (
                                  <Building2 size={14} className="text-slate-400 shrink-0" />
                                )}
                                <span className="truncate">{p === "GLOBAL" ? "Vue Globale" : p}</span>
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {bonusTot !== undefined && (
                                  <span
                                    className={cn(
                                      "text-[10px] font-black tabular-nums",
                                      bonusTot > 0
                                        ? "text-emerald-600"
                                        : bonusTot < 0
                                        ? "text-rose-600"
                                        : "text-slate-400"
                                    )}
                                  >
                                    {bonusTot > 0 ? "+" : ""}
                                    {(bonusTot * 100).toFixed(1)}%
                                  </span>
                                )}
                                {selectedPartner === p && viewState === "DETAIL" && (
                                  <Check size={14} className="text-blue-600" />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Toggle Upload Drawer */}
            <button
              type="button"
              onClick={() => setShowUploads(!showUploads)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border",
                showUploads
                  ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              )}
            >
              <DatabaseZap size={15} className={showUploads ? "text-blue-400" : "text-blue-600"} />
              <span>Sources</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums",
                  showUploads ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"
                )}
              >
                {syncStatus.totalCount}/9
              </span>
            </button>

            {/* Delete Period */}
            <button
              type="button"
              onClick={handleDeletePeriod}
              disabled={isDeleting || !hasData}
              className="p-2 bg-white rounded-xl border border-slate-200 text-rose-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-300 transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              title="Purger les données de la période"
            >
              {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
            </button>
          </div>
        </FadeIn>

        {/* BANNERS : ERREUR OU SUCCÈS */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="text-rose-600 shrink-0 mt-0.5" size={19} />
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-rose-800">
                    Erreur lors de l&apos;opération
                  </h3>
                  <p className="text-sm font-semibold text-rose-700 mt-0.5">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="p-1 text-rose-400 hover:text-rose-700"
              >
                <X size={16} />
              </button>
            </motion.div>
          )}

          {successNotice && !error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between gap-3 shadow-xs"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="text-emerald-600 shrink-0" size={18} />
                <p className="text-xs font-extrabold text-emerald-800">{successNotice}</p>
              </div>
              <button
                type="button"
                onClick={() => setSuccessNotice(null)}
                className="p-1 text-emerald-500 hover:text-emerald-800"
              >
                <X size={15} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ZONE D'INJECTION DES FICHIERS */}
        <AnimatePresence>
          {showUploads && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-white/85 backdrop-blur-md border border-slate-200/90 rounded-3xl p-6 md:p-7 space-y-6 shadow-xs relative">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                        <DatabaseZap size={20} className="text-blue-600" />
                        Centre d&apos;Injection des Sources ({period})
                      </h3>
                      {isLoadingBonuses && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600">
                          <Loader2 size={12} className="animate-spin" /> Recalcul...
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-500 mt-1">
                      Importez d&apos;abord le fichier <strong>RANG</strong> (initialise le dénominateur TNH global), puis les autres sources RACC et SAV.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start md:self-center">
                    <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                      <button
                        type="button"
                        onClick={() => setUploadCategory("RACC")}
                        className={cn(
                          "px-4 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer",
                          uploadCategory === "RACC"
                            ? "bg-blue-600 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        <span>Sources RACC</span>
                        <span
                          className={cn(
                            "px-1.5 py-0.2 rounded text-[10px] tabular-nums",
                            uploadCategory === "RACC" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
                          )}
                        >
                          {syncStatus.raccCount}/6
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadCategory("SAV")}
                        className={cn(
                          "px-4 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer",
                          uploadCategory === "SAV"
                            ? "bg-violet-600 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        <span>Sources SAV</span>
                        <span
                          className={cn(
                            "px-1.5 py-0.2 rounded text-[10px] tabular-nums",
                            uploadCategory === "SAV" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
                          )}
                        >
                          {syncStatus.savCount}/3
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowUploads(false)}
                      className="p-2 bg-slate-100 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors cursor-pointer"
                      title="Masquer le panneau d'injection"
                    >
                      <X size={16} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  {uploadCategory === "RACC" ? (
                    <motion.div
                      key="racc"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5"
                    >
                      <FileUpload
                        title="RANG"
                        description="Perf R1/R2 & TNH"
                        badge="1. Prioritaire"
                        isSynchronized={syncStatus.racc.rang.ok}
                        syncedMetric={syncStatus.racc.rang.metric}
                        icon={<FileSpreadsheet size={20} />}
                        uploadAction={(f) => uploadRangFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="SATCLI"
                        description="Satisfaction RDV OK / NOK"
                        isSynchronized={syncStatus.racc.satcli.ok}
                        syncedMetric={syncStatus.racc.satcli.metric}
                        icon={<Star size={20} />}
                        uploadAction={(f) => uploadSatcliFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="Plainte"
                        description="Volume tickets qualité"
                        isSynchronized={syncStatus.racc.plainte.ok}
                        syncedMetric={syncStatus.racc.plainte.metric}
                        warningHint={!syncStatus.racc.rang.ok ? "Importer RANG d'abord" : undefined}
                        icon={<Frown size={20} />}
                        uploadAction={(f) => uploadPlainteFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="PTO"
                        description="Incohérence PTO"
                        isSynchronized={syncStatus.racc.pto.ok}
                        syncedMetric={syncStatus.racc.pto.metric}
                        icon={<Network size={20} />}
                        uploadAction={(f) => uploadPtoFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="Cadrage"
                        description="Photos mal cadrées"
                        isSynchronized={syncStatus.racc.cadrage.ok}
                        syncedMetric={syncStatus.racc.cadrage.metric}
                        icon={<Crop size={20} />}
                        uploadAction={(f) => uploadCadrageFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="GEM NOK"
                        description="Transf. GEM en TVC"
                        isSynchronized={syncStatus.racc.gemnok.ok}
                        syncedMetric={syncStatus.racc.gemnok.metric}
                        icon={<Zap size={20} />}
                        uploadAction={(f) => uploadGemNokFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="sav"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="grid grid-cols-1 md:grid-cols-3 gap-4"
                    >
                      <FileUpload
                        title="Fichier SAV"
                        description="CR OK, Sécurisation, SATCLI, CCR, TNH"
                        isSynchronized={syncStatus.sav.sav.ok}
                        syncedMetric={syncStatus.sav.sav.metric}
                        icon={<Wrench size={20} />}
                        uploadAction={(f) => uploadSavFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="AUDIT"
                        description="Délai traitement audit (90e centile)"
                        isSynchronized={syncStatus.sav.audit.ok}
                        syncedMetric={syncStatus.sav.audit.metric}
                        icon={<ClipboardCheck size={20} />}
                        uploadAction={(f) => uploadAuditFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="REE"
                        description="Délai remises en état (90e centile)"
                        isSynchronized={syncStatus.sav.ree.ok}
                        syncedMetric={syncStatus.sav.ree.metric}
                        icon={<Timer size={20} />}
                        uploadAction={(f) => uploadReeFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* EMPTY PERIOD STATE */}
        {!hasData && (
          <FadeIn delay={0.1}>
            <div className="bg-white/90 rounded-3xl border border-slate-200/80 p-10 md:p-14 text-center shadow-xs">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-5">
                <Sparkles size={28} />
              </div>
              <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">
                Aucune donnée injectée pour {period}
              </h2>
              <p className="text-sm font-medium text-slate-500 max-w-xl mx-auto mt-2">
                Déposez le fichier <strong>RANG</strong> en premier dans la zone ci-dessus pour initialiser les rapports partenaires, puis ajoutez vos exports RACC et SAV.
              </p>
              {!showUploads && (
                <button
                  type="button"
                  onClick={() => setShowUploads(true)}
                  className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black hover:bg-blue-600 transition-colors cursor-pointer"
                >
                  <DatabaseZap size={15} /> Ouvrir le centre d&apos;injection
                </button>
              )}
            </div>
          </FadeIn>
        )}

        {/* OVERVIEW DASHBOARD */}
        {hasData && viewState === "OVERVIEW" && (
          <SlideUp delay={0.05}>
            <PartnerOverview
              period={period}
              allReports={allReports}
              overviewBonuses={overviewBonuses}
              onPartnerSelect={handlePartnerClick}
            />
          </SlideUp>
        )}

        {/* DETAIL VIEW */}
        {hasData && viewState === "DETAIL" && currentReport && (
          <SlideUp delay={0.05}>
            <div className="mb-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setViewState("OVERVIEW")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs text-slate-700 font-extrabold hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all cursor-pointer group"
              >
                <ArrowLeft size={15} />
                <span>Retour à la vue d&apos;ensemble</span>
              </button>
            </div>

            <IndicatorsTable
              period={period}
              partner={selectedPartner}
              category="RACC"
              reportData={currentReport}
              targets={targets}
              setTargets={setTargets}
              onResetTargets={() => setTargets(DEFAULT_TARGETS)}
            />
          </SlideUp>
        )}
      </div>
    </main>
  );
}

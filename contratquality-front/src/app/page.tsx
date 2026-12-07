"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import FileUpload from "@/components/FileUpload";
import IndicatorsTable from "@/components/IndicatorsTable";
import PartnerOverview from "@/components/PartnerOverview";
import PartnerTechniciansSection from "@/components/PartnerTechniciansSection";
import ExportModal from "@/components/ExportModal";
import InteractiveBackground from "@/components/InteractiveBackground";
import FadeIn from "@/components/animations/FadeIn";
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
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Globe2,
  Calendar,
  Building2,
  Download,
  Save,
  Undo2,
  SlidersHorizontal,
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
  fetchSavedBonusConfig,
  saveBonusConfig,
  fetchPartnerKynsSummary,
  PartnerKynsSummary,
} from "@/services/api";
import { cn } from "@/lib/utils";

export type TargetItem = { min: string; max: string; bMin: string; bMax: string };

export const DEFAULT_TARGETS: Record<string, TargetItem> = {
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

const LOCAL_STORAGE_TARGETS_KEY = "cq_saved_bonus_targets_v1";

const cloneTargets = (src: Record<string, TargetItem>): Record<string, TargetItem> =>
  Object.fromEntries(Object.entries(src).map(([k, v]) => [k, { ...v }]));

const shiftYearMonth = (ym: string, deltaMonths: number): string => {
  const [yStr, mStr] = ym.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return ym;
  const d = new Date(y, m - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const valuesDiffer = (a: string | undefined, b: string | undefined): boolean => {
  const sa = String(a ?? "").trim();
  const sb = String(b ?? "").trim();
  const na = parseFloat(sa);
  const nb = parseFloat(sb);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) {
    return Math.abs(na - nb) > 1e-6;
  }
  return sa !== sb;
};

const buildBonusPayload = (targetsMap: Record<string, TargetItem>) => ({
  bonusMin: -2,
  bonusMax: 3,
  facteurG29: 1,
  facteurG44: 1,
  facteurG45: 1,
  facteurG46: 1,
  targets: Object.fromEntries(
    Object.entries(targetsMap).map(([key, val]) => [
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

export default function Home() {
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [allReports, setAllReports] = useState<ReportResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const [isDeleting, setIsDeleting] = useState(false);
  const [showUploads, setShowUploads] = useState(true);
  const [uploadCategory, setUploadCategory] = useState<"RACC" | "SAV">("RACC");
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  const [viewState, setViewState] = useState<"OVERVIEW" | "DETAIL">("OVERVIEW");
  const [selectedPartner, setSelectedPartner] = useState<string>("GLOBAL");
  const [isPartnerDropdownOpen, setIsPartnerDropdownOpen] = useState(false);
  const [partnerSearch, setPartnerSearch] = useState("");

  const [overviewBonuses, setOverviewBonuses] = useState<
    Record<string, { racc: number; sav: number; total: number }>
  >({});
  const [isLoadingBonuses, setIsLoadingBonuses] = useState(false);

  // Working targets vs Saved targets
  const [targets, setTargets] = useState<Record<string, TargetItem>>(() => cloneTargets(DEFAULT_TARGETS));
  const [savedTargets, setSavedTargets] = useState<Record<string, TargetItem>>(() => cloneTargets(DEFAULT_TARGETS));
  const [isSavingTargets, setIsSavingTargets] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Load persisted Bonus/Malus parameters on startup (localStorage instant + Backend DB authoritative)
  useEffect(() => {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_TARGETS_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.targets && typeof parsed.targets === "object") {
          const merged = { ...cloneTargets(DEFAULT_TARGETS), ...parsed.targets };
          setTargets(cloneTargets(merged));
          setSavedTargets(cloneTargets(merged));
          if (parsed.updatedAt) setLastSavedAt(parsed.updatedAt);
        }
      }
    } catch {
      // Ignore invalid local cache
    }

    fetchSavedBonusConfig()
      .then((res) => {
        if (res?.customized && res.targets && Object.keys(res.targets).length > 0) {
          const merged = cloneTargets(DEFAULT_TARGETS);
          for (const [key, cfg] of Object.entries(res.targets)) {
            if (!merged[key]) continue;
            const pMin = cfg.pointMin ?? cfg.point_min;
            const pMax = cfg.pointMax ?? cfg.point_max;
            const bMin = cfg.bonusMin ?? cfg.bonus_min;
            const bMax = cfg.bonusMax ?? cfg.bonus_max;
            merged[key] = {
              min: pMin !== undefined ? String(pMin) : merged[key].min,
              max: pMax !== undefined ? String(pMax) : merged[key].max,
              bMin: bMin !== undefined && bMin !== null ? String(bMin) : merged[key].bMin,
              bMax: bMax !== undefined && bMax !== null ? String(bMax) : merged[key].bMax,
            };
          }
          setTargets(cloneTargets(merged));
          setSavedTargets(cloneTargets(merged));
          const stamp = res.updatedAt || "Sauvegardé";
          setLastSavedAt(stamp);
          try {
            localStorage.setItem(
              LOCAL_STORAGE_TARGETS_KEY,
              JSON.stringify({ targets: merged, updatedAt: stamp })
            );
          } catch {
            // Ignore storage quota errors
          }
        }
      })
      .catch(() => {
        // Fallback silently to localStorage / DEFAULT_TARGETS
      });
  }, []);

  const modifiedIndicatorsCount = useMemo(() => {
    let count = 0;
    for (const key of Object.keys(DEFAULT_TARGETS)) {
      const cur = targets[key];
      const sav = savedTargets[key];
      if (
        valuesDiffer(cur?.min, sav?.min) ||
        valuesDiffer(cur?.max, sav?.max) ||
        valuesDiffer(cur?.bMin, sav?.bMin) ||
        valuesDiffer(cur?.bMax, sav?.bMax)
      ) {
        count++;
      }
    }
    return count;
  }, [targets, savedTargets]);

  const hasUnsavedChanges = modifiedIndicatorsCount > 0;

  const handleSaveTargets = async () => {
    setIsSavingTargets(true);
    setError(null);
    const snapshot = cloneTargets(targets);
    const nowLabel = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

    try {
      // Persist in PostgreSQL backend
      const savedRes = await saveBonusConfig(buildBonusPayload(snapshot));
      const stamp = savedRes?.updatedAt || nowLabel;
      setSavedTargets(cloneTargets(snapshot));
      setLastSavedAt(stamp);
      try {
        localStorage.setItem(
          LOCAL_STORAGE_TARGETS_KEY,
          JSON.stringify({ targets: snapshot, updatedAt: stamp })
        );
      } catch {
        // Ignore
      }
      setSuccessNotice("Paramètres Bonus / Malus sauvegardés et appliqués de façon permanente.");
      setTimeout(() => setSuccessNotice(null), 4500);
    } catch {
      // Fallback: still persist locally if backend hasn't been restarted yet
      setSavedTargets(cloneTargets(snapshot));
      setLastSavedAt(nowLabel);
      try {
        localStorage.setItem(
          LOCAL_STORAGE_TARGETS_KEY,
          JSON.stringify({ targets: snapshot, updatedAt: nowLabel })
        );
      } catch {
        // Ignore
      }
      setSuccessNotice("Paramètres Bonus / Malus sauvegardés localement avec succès.");
      setTimeout(() => setSuccessNotice(null), 4500);
    } finally {
      setIsSavingTargets(false);
    }
  };

  const handleDiscardChanges = () => {
    setTargets(cloneTargets(savedTargets));
  };

  const [partnerKynsMap, setPartnerKynsMap] = useState<Record<string, PartnerKynsSummary>>({});
  const [detailTechCounts, setDetailTechCounts] = useState<{ total: number; activeMonth: number }>({
    total: 0,
    activeMonth: 0,
  });

  const handleTechCountsLoaded = useCallback((total: number, activeMonth: number) => {
    setDetailTechCounts({ total, activeMonth });
  }, []);

  const liveBonusPayload = useMemo(() => buildBonusPayload(targets), [targets]);

  const fetchAndCalculate = async (p: string) => {
    try {
      const [data, kynsSummary] = await Promise.all([
        fetchReport(p),
        fetchPartnerKynsSummary(p),
      ]);
      setAllReports(data || []);
      setPartnerKynsMap(kynsSummary || {});

      if (data && data.length > 0) {
        setIsLoadingBonuses(true);
        const payload = buildBonusPayload(targets);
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
      setPartnerKynsMap({});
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

  const handlePeriodChange = (nextPeriod: string) => {
    setPeriod(nextPeriod);
    setViewState("OVERVIEW");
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

  const syncPct = Math.round((syncStatus.totalCount / 9) * 100);

  return (
    <main className="min-h-screen relative font-sans selection:bg-blue-100 bg-transparent pb-28 text-slate-800">
      <InteractiveBackground />

      <div className="max-w-[1440px] mx-auto space-y-6 relative z-10 p-4 md:p-6 lg:p-8">
        {/* TOP COMMAND BAR */}
        <FadeIn
          delay={0.04}
          className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5 bg-white/88 backdrop-blur-2xl px-5 py-3 rounded-2xl border border-slate-200/90 shadow-[0_10px_32px_-14px_rgba(15,23,42,0.12)] sticky top-3 z-50"
        >
          {/* Brand */}
          <div className="flex items-center justify-between">
            <div
              className="flex items-center gap-3 cursor-pointer group"
              onClick={() => setViewState("OVERVIEW")}
            >
              <div className="icon-morph w-10 h-10 rounded-xl bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white flex items-center justify-center shadow-md group-hover:from-blue-600 group-hover:to-teal-500 shrink-0">
                <BarChart3 size={20} />
              </div>
              <div>
                <h1 className="text-[17px] font-extrabold text-slate-950 tracking-tight leading-none flex items-center gap-1.5">
                  <span>ContratQualité</span>
                  <span className="bg-gradient-to-r from-blue-600 to-teal-600 bg-clip-text text-transparent">
                    Partenaire
                  </span>
                </h1>
                <p className="text-[11px] font-semibold text-slate-400 mt-1">
                  Pilotage RACC &amp; SAV · Référentiel Kyntus
                </p>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Period Stepper & Picker */}
            <div className="flex items-center bg-slate-50/90 rounded-xl border border-slate-200/90 hover:border-blue-400 hover:shadow-xs transition-all overflow-hidden">
              <button
                type="button"
                onClick={() => handlePeriodChange(shiftYearMonth(period, -1))}
                className="p-2 text-slate-500 hover:text-blue-700 hover:bg-blue-50 active:scale-90 transition-all cursor-pointer"
                title="Mois précédent"
                aria-label="Mois précédent"
              >
                <ChevronLeft size={14} />
              </button>
              <div className="flex items-center gap-2 px-2.5 py-1.5 border-x border-slate-200/70">
                <Calendar size={14} className="text-blue-600 shrink-0" />
                <input
                  type="month"
                  value={period}
                  onChange={(e) => handlePeriodChange(e.target.value)}
                  className="bg-transparent text-slate-900 font-bold font-mono focus:outline-none cursor-pointer text-xs tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={() => handlePeriodChange(shiftYearMonth(period, 1))}
                className="p-2 text-slate-500 hover:text-blue-700 hover:bg-blue-50 active:scale-90 transition-all cursor-pointer"
                title="Mois suivant"
                aria-label="Mois suivant"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            {/* Partner Quick Switcher */}
            {hasData && (
              <div className="relative z-50">
                <button
                  type="button"
                  onClick={() => setIsPartnerDropdownOpen(!isPartnerDropdownOpen)}
                  className="morph-control flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-slate-200 hover:border-blue-400 cursor-pointer shadow-2xs"
                >
                  <span className="font-bold text-slate-400 text-[10px] uppercase tracking-wider">Vue</span>
                  <span className="font-bold text-slate-900 text-xs max-w-[140px] truncate">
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
                      transition={{ duration: 0.14 }}
                      className="absolute right-0 top-full mt-2 w-72 bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl rounded-2xl overflow-hidden flex flex-col max-h-[360px]"
                    >
                      <div className="p-2.5 border-b border-slate-100 bg-slate-50/70">
                        <input
                          type="text"
                          placeholder="Filtrer un partenaire..."
                          value={partnerSearch}
                          onChange={(e) => setPartnerSearch(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500"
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
                                  : "text-slate-700 hover:bg-blue-50/50 hover:translate-x-0.5"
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
                                      "text-[10px] font-bold font-mono tabular-nums",
                                      bonusTot > 0
                                        ? "text-emerald-700"
                                        : bonusTot < 0
                                        ? "text-rose-700"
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

            {/* Primary Export Excel by Period CTA */}
            <button
              type="button"
              onClick={() => setIsExportModalOpen(true)}
              className="btn-sheen morph-control flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-[0_6px_18px_-6px_rgba(16,185,129,0.55)] cursor-pointer"
              title="Exporter un classeur Excel (.xlsx) complet par période"
            >
              <FileSpreadsheet size={15} />
              <span>Export Excel</span>
            </button>

            {/* Toggle Upload Drawer */}
            <button
              type="button"
              onClick={() => setShowUploads(!showUploads)}
              className={cn(
                "morph-control flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer border",
                showUploads
                  ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-blue-50/50 hover:border-blue-300"
              )}
            >
              <DatabaseZap size={14} className={showUploads ? "text-blue-400" : "text-blue-600"} />
              <span>Sources</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono tabular-nums",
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
              className="morph-control p-2 bg-white rounded-xl border border-slate-200 text-rose-500 hover:bg-rose-500 hover:text-white hover:border-rose-500 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              title="Purger les données de la période"
            >
              {isDeleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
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
              className="p-4 bg-rose-50/95 backdrop-blur-md border border-rose-200 rounded-2xl flex items-start justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="text-rose-600 shrink-0 mt-0.5" size={18} />
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-800">
                    Erreur lors de l&apos;opération
                  </h3>
                  <p className="text-sm font-medium text-rose-700 mt-0.5">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="p-1 text-rose-400 hover:text-rose-700 cursor-pointer"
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
              className="p-3.5 bg-emerald-50/95 backdrop-blur-md border border-emerald-200 rounded-2xl flex items-center justify-between gap-3 shadow-xs"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="text-emerald-600 shrink-0" size={18} />
                <p className="text-xs font-bold text-emerald-800">{successNotice}</p>
              </div>
              <button
                type="button"
                onClick={() => setSuccessNotice(null)}
                className="p-1 text-emerald-500 hover:text-emerald-800 cursor-pointer"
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
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="surface-card rounded-3xl p-6 md:p-7 space-y-5 relative">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-lg font-extrabold text-slate-950 tracking-tight flex items-center gap-2">
                        <DatabaseZap size={19} className="text-blue-600" />
                        <span>Centre d&apos;Injection des Sources</span>
                        <span className="font-mono text-sm font-bold text-blue-600">({period})</span>
                      </h2>
                      {isLoadingBonuses && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600">
                          <Loader2 size={12} className="animate-spin" /> Recalcul...
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-500">
                      Importez d&apos;abord le fichier <strong className="text-slate-700">RANG</strong> (initialise le dénominateur TNH global), puis les autres sources RACC et SAV.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start md:self-center">
                    {/* Animated Upload Category Switcher */}
                    <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                      {(
                        [
                          { id: "RACC", label: "Sources RACC", count: `${syncStatus.raccCount}/6`, color: "bg-blue-600" },
                          { id: "SAV", label: "Sources SAV", count: `${syncStatus.savCount}/3`, color: "bg-sky-600" },
                        ] as const
                      ).map((tab) => {
                        const active = uploadCategory === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setUploadCategory(tab.id)}
                            className={cn(
                              "relative px-4 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer",
                              active ? "text-white" : "text-slate-600 hover:text-slate-900"
                            )}
                          >
                            {active && (
                              <motion.span
                                layoutId="uploadCategoryPill"
                                transition={{ type: "spring", stiffness: 450, damping: 32 }}
                                className={cn("absolute inset-0 rounded-lg shadow-2xs", tab.color)}
                              />
                            )}
                            <span className="relative z-10">{tab.label}</span>
                            <span
                              className={cn(
                                "relative z-10 px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums",
                                active ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
                              )}
                            >
                              {tab.count}
                            </span>
                          </button>
                        );
                      })}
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

                {/* Progress strip */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-700 progress-shimmer",
                        syncStatus.totalCount === 9 ? "bg-emerald-500" : "bg-blue-600"
                      )}
                      style={{ width: `${syncPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold font-mono text-slate-500 tabular-nums shrink-0">
                    {syncStatus.totalCount}/9 synchronisées ({syncPct}%)
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  {uploadCategory === "RACC" ? (
                    <motion.div
                      key="racc"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.18 }}
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5"
                    >
                      <FileUpload
                        title="RANG"
                        description="Perf R1/R2 & TNH"
                        badge="1. Prioritaire"
                        isSynchronized={syncStatus.racc.rang.ok}
                        syncedMetric={syncStatus.racc.rang.metric}
                        icon={<FileSpreadsheet size={19} />}
                        uploadAction={(f) => uploadRangFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="SATCLI"
                        description="Satisfaction RDV OK / NOK"
                        isSynchronized={syncStatus.racc.satcli.ok}
                        syncedMetric={syncStatus.racc.satcli.metric}
                        icon={<Star size={19} />}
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
                        icon={<Frown size={19} />}
                        uploadAction={(f) => uploadPlainteFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="PTO"
                        description="Incohérence PTO"
                        isSynchronized={syncStatus.racc.pto.ok}
                        syncedMetric={syncStatus.racc.pto.metric}
                        icon={<Network size={19} />}
                        uploadAction={(f) => uploadPtoFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="Cadrage"
                        description="Photos mal cadrées"
                        isSynchronized={syncStatus.racc.cadrage.ok}
                        syncedMetric={syncStatus.racc.cadrage.metric}
                        icon={<Crop size={19} />}
                        uploadAction={(f) => uploadCadrageFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="GEM NOK"
                        description="Transf. GEM en TVC"
                        isSynchronized={syncStatus.racc.gemnok.ok}
                        syncedMetric={syncStatus.racc.gemnok.metric}
                        icon={<Zap size={19} />}
                        uploadAction={(f) => uploadGemNokFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="sav"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.18 }}
                      className="grid grid-cols-1 md:grid-cols-3 gap-4"
                    >
                      <FileUpload
                        title="Fichier SAV"
                        description="CR OK, Sécurisation, SATCLI, CCR, TNH"
                        isSynchronized={syncStatus.sav.sav.ok}
                        syncedMetric={syncStatus.sav.sav.metric}
                        icon={<Wrench size={19} />}
                        uploadAction={(f) => uploadSavFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="AUDIT"
                        description="Délai traitement audit (90e centile)"
                        isSynchronized={syncStatus.sav.audit.ok}
                        syncedMetric={syncStatus.sav.audit.metric}
                        icon={<ClipboardCheck size={19} />}
                        uploadAction={(f) => uploadAuditFile(f, period)}
                        onUploadSuccess={handleSuccess}
                        onUploadError={setError}
                      />
                      <FileUpload
                        title="REE"
                        description="Délai remises en état (90e centile)"
                        isSynchronized={syncStatus.sav.ree.ok}
                        syncedMetric={syncStatus.sav.ree.metric}
                        icon={<Timer size={19} />}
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
          <FadeIn delay={0.08}>
            <div className="surface-card rounded-3xl p-10 md:p-14 text-center">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200/80 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
                <FileSpreadsheet size={24} />
              </div>
              <h2 className="text-xl md:text-2xl font-extrabold text-slate-950 tracking-tight">
                Aucune donnée injectée pour <span className="font-mono text-blue-600">{period}</span>
              </h2>
              <p className="text-sm font-medium text-slate-500 max-w-xl mx-auto mt-2">
                Déposez le fichier <strong className="text-slate-700">RANG</strong> en premier dans la zone ci-dessus pour initialiser les rapports partenaires, ou exportez une période déjà enregistrée.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {!showUploads && (
                  <button
                    type="button"
                    onClick={() => setShowUploads(true)}
                    className="btn-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-blue-600 active:scale-[0.97] transition-all cursor-pointer"
                  >
                    <DatabaseZap size={15} /> Ouvrir le centre d&apos;injection
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsExportModalOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-emerald-500 hover:text-emerald-700 active:scale-[0.97] transition-all cursor-pointer shadow-2xs"
                >
                  <Download size={15} /> Exporter une période existante (.xlsx)
                </button>
              </div>
            </div>
          </FadeIn>
        )}

        {/* MAIN CONTENT : SMOOTH ANIMATED SWITCH BETWEEN OVERVIEW & DETAIL */}
        <AnimatePresence mode="wait">
          {hasData && viewState === "OVERVIEW" && (
            <motion.div
              key={`overview-${period}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <PartnerOverview
                period={period}
                allReports={allReports}
                overviewBonuses={overviewBonuses}
                partnerKynsMap={partnerKynsMap}
                onPartnerSelect={handlePartnerClick}
                onOpenExportModal={() => setIsExportModalOpen(true)}
              />
            </motion.div>
          )}

          {hasData && viewState === "DETAIL" && currentReport && (
            <motion.div
              key={`detail-${selectedPartner}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setViewState("OVERVIEW")}
                  className="morph-control group inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 backdrop-blur-md border border-slate-200 shadow-2xs text-xs text-slate-700 font-bold hover:bg-slate-900 hover:text-white hover:border-slate-900 cursor-pointer"
                >
                  <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
                  <span>Retour à la vue d&apos;ensemble</span>
                </button>
              </div>

              <IndicatorsTable
                period={period}
                partner={selectedPartner}
                category="RACC"
                reportData={currentReport}
                targets={targets}
                savedTargets={savedTargets}
                setTargets={setTargets}
                hasUnsavedChanges={hasUnsavedChanges}
                modifiedCount={modifiedIndicatorsCount}
                isSavingTargets={isSavingTargets}
                lastSavedAt={lastSavedAt}
                techniciansCount={detailTechCounts.total}
                activeMonthTechCount={detailTechCounts.activeMonth}
                onSaveTargets={handleSaveTargets}
                onDiscardChanges={handleDiscardChanges}
                onResetTargets={() => setTargets(cloneTargets(DEFAULT_TARGETS))}
                onOpenExportModal={() => setIsExportModalOpen(true)}
              />

              <PartnerTechniciansSection
                period={period}
                partner={selectedPartner}
                configPayload={liveBonusPayload}
                onCountLoaded={handleTechCountsLoaded}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* FLOATING STICKY SAVE DOCK WHEN BONUS/MALUS PARAMETERS ARE EDITED */}
      <AnimatePresence>
        {hasUnsavedChanges && (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[80] w-[calc(100%-2rem)] max-w-xl"
          >
            <div className="bg-slate-900/95 backdrop-blur-xl text-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl border border-slate-700/90 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.55)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                  <SlidersHorizontal size={17} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold tracking-tight flex items-center gap-2">
                    <span>Paramètres Bonus / Malus modifiés</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-400/20 text-amber-300 font-mono text-[10px] tabular-nums">
                      {modifiedIndicatorsCount} KPI
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400 font-medium truncate">
                    Enregistrez pour conserver ces seuils par défaut sur toute la plateforme
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={handleDiscardChanges}
                  disabled={isSavingTargets}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Undo2 size={13} />
                  <span>Annuler</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveTargets}
                  disabled={isSavingTargets}
                  className="btn-sheen inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.97] text-white text-xs font-extrabold shadow-[0_6px_20px_-4px_rgba(37,99,235,0.65)] transition-all cursor-pointer disabled:opacity-60"
                >
                  {isSavingTargets ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Sauvegarde...</span>
                    </>
                  ) : (
                    <>
                      <Save size={14} />
                      <span>Enregistrer</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* EXPORT BY PERIOD MODAL */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        currentPeriod={period}
        targets={targets}
        defaultTargets={DEFAULT_TARGETS}
        onExportSuccess={(exportedPeriod, filename) => {
          setSuccessNotice(`Export Excel « ${filename} » généré pour la période ${exportedPeriod}.`);
          setTimeout(() => setSuccessNotice(null), 5000);
        }}
      />
    </main>
  );
}

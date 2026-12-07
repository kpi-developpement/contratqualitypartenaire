"use client";

import React, { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { IndicatorResult, ReportResponse } from "@/types";
import {
  Activity,
  Layers,
  Hash,
  Target,
  TrendingUp,
  AlertTriangle,
  Star,
  Frown,
  MessageSquareWarning,
  Network,
  Crop,
  Zap,
  PieChart,
  TableProperties,
  Wifi,
  PhoneCall,
  HardHat,
  ChevronsUp,
  ShieldCheck,
  FileCheck,
  CheckCircle2,
  ClipboardCheck,
  Timer,
  Loader2,
  Globe2,
  Building2,
  RotateCcw,
  Cpu,
  FileSpreadsheet,
  Save,
  Undo2,
  Check,
  Users,
  ArrowDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { calculateBonus } from "@/services/api";
import AnimatedNumber from "@/components/animations/AnimatedNumber";

interface TargetItem {
  min: string;
  max: string;
  bMin: string;
  bMax: string;
}

interface IndicatorsTableProps {
  period: string;
  partner: string;
  category: "RACC" | "SAV";
  reportData: ReportResponse;
  targets: Record<string, TargetItem>;
  savedTargets: Record<string, TargetItem>;
  setTargets: React.Dispatch<React.SetStateAction<Record<string, TargetItem>>>;
  hasUnsavedChanges: boolean;
  modifiedCount: number;
  isSavingTargets: boolean;
  lastSavedAt: string | null;
  techniciansCount?: number;
  activeMonthTechCount?: number;
  onSaveTargets: () => void;
  onDiscardChanges: () => void;
  onResetTargets?: () => void;
  onOpenExportModal?: () => void;
}

const handleSpotlightMove = (e: React.MouseEvent<HTMLElement>) => {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
};

export default function IndicatorsTable({
  period,
  partner,
  category: initialCategory,
  reportData,
  targets,
  savedTargets,
  setTargets,
  hasUnsavedChanges,
  modifiedCount,
  isSavingTargets,
  lastSavedAt,
  techniciansCount,
  activeMonthTechCount,
  onSaveTargets,
  onDiscardChanges,
  onResetTargets,
  onOpenExportModal,
}: IndicatorsTableProps) {
  const [viewMode, setViewMode] = useState<"data" | "bonus">("data");
  const [filterMode, setFilterMode] = useState<"ALL" | "R1" | "R2" | "AUTRES">("ALL");
  const [category, setCategory] = useState<"RACC" | "SAV">(initialCategory);

  const rang1 = (reportData as any)?.perf_rang1 || reportData?.perf_rang_1 || reportData?.perfRang1;
  const rang2 = (reportData as any)?.perf_rang2 || reportData?.perf_rang_2 || reportData?.perfRang2;

  const getSafeStat = (stat: any): IndicatorResult => ({
    num: Number(stat?.num) || 0,
    denum: Number(stat?.denum) || 0,
    resultat: Number(stat?.resultat) || 0.0,
  });

  const formatPercent = (value: any) => (Number(value) * 100).toFixed(2) + "%";
  const formatSignedPercent = (value: any) => {
    const v = Number(value) * 100;
    return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
  };
  const formatPercentOrRaw = (id: string, value: any) => {
    const v = Number(value) || 0;
    if (id === "REE" || id === "AUDIT") return v.toFixed(2);
    return (v * 100).toFixed(2) + "%";
  };

  const isFieldModified = (id: string, field: keyof TargetItem) => {
    const cur = String(targets[id]?.[field] ?? "").trim();
    const sav = String(savedTargets[id]?.[field] ?? "").trim();
    const curNum = parseFloat(cur);
    const savNum = parseFloat(sav);
    if (!Number.isNaN(curNum) && !Number.isNaN(savNum)) {
      return Math.abs(curNum - savNum) > 1e-6;
    }
    return cur !== sav;
  };

  const isRowModified = (id: string) =>
    isFieldModified(id, "min") ||
    isFieldModified(id, "max") ||
    isFieldModified(id, "bMin") ||
    isFieldModified(id, "bMax");

  const tnh = getSafeStat(reportData?.tnh);
  const satcliOk = getSafeStat(reportData?.satcli_ok || reportData?.satcliOk);
  const satcliNok = getSafeStat(reportData?.satcli_nok || reportData?.satcliNok);
  const tauxPlainte = getSafeStat(reportData?.taux_plainte || reportData?.tauxPlainte);
  const incoherencePto = getSafeStat(reportData?.incoherence_pto || reportData?.incoherencePto);
  const cadrage = getSafeStat(reportData?.cadrage);
  const gemNok = getSafeStat(reportData?.gem_nok || reportData?.gemNok);

  const savSatcli = getSafeStat(reportData?.sav_satcli || reportData?.savSatcli);
  const savSecurisation = getSafeStat(reportData?.sav_securisation || reportData?.savSecurisation);
  const savTnh = getSafeStat(reportData?.sav_tnh || reportData?.savTnh);
  const savCcr = getSafeStat(reportData?.sav_ccr || reportData?.savCcr);
  const savPerf = getSafeStat(reportData?.sav_perf || reportData?.savPerf);
  const audit = getSafeStat(reportData?.audit);
  const ree = getSafeStat(reportData?.ree);

  const [bonusResults, setBonusResults] = useState<Record<string, any>>({});
  const [isCalculating, setIsCalculating] = useState(false);

  const activities = ["PLP", "Construction", "Hotline"];
  const zones = ["A", "B", "C"];

  const totalDenumR1 = useMemo(() => {
    let sum = 0;
    if (rang1) activities.forEach((act) => zones.forEach((z) => (sum += Number(rang1[act]?.[z]?.denum) || 0)));
    return sum;
  }, [rang1]);

  const totalDenumR2 = useMemo(() => {
    let sum = 0;
    if (rang2) zones.forEach((z) => (sum += Number(rang2[z]?.denum) || 0));
    return sum;
  }, [rang2]);

  const bonusSummary = useMemo(() => {
    let racc = 0;
    let sav = 0;
    Object.values(bonusResults || {}).forEach((res: any) => {
      const b = Number(res?.bonusCalcule ?? res?.bonus_calcule ?? 0);
      const id = res?.indicatorId ?? res?.indicator_id ?? "";
      if (id.startsWith("SAV_") || id === "AUDIT" || id === "REE") sav += b;
      else racc += b;
    });
    return { racc, sav, total: racc + sav };
  }, [bonusResults]);

  useEffect(() => {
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
            bonusMin: val.bMin != null && val.bMin !== "" ? parseFloat(val.bMin) : null,
            bonusMax: val.bMax != null && val.bMax !== "" ? parseFloat(val.bMax) : null,
          },
        ])
      ),
    };

    const handler = setTimeout(async () => {
      setIsCalculating(true);
      try {
        const data = await calculateBonus(period, partner, payload);
        if (data) setBonusResults(data);
      } catch (error) {
        console.error("Erreur API Bonus:", error);
      } finally {
        setIsCalculating(false);
      }
    }, 220);
    return () => clearTimeout(handler);
  }, [targets, period, partner, reportData]);

  const handleTargetChange = (id: string, field: keyof TargetItem, value: string) => {
    setTargets((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  };

  const evaluateAgainstTarget = (id: string, stat: IndicatorResult, isRaw = false) => {
    if (!stat || stat.denum <= 0) {
      return {
        label: "Non renseigné",
        bar: "bg-slate-300",
        text: "text-slate-500",
        badge: "bg-slate-50 border-slate-200",
        dot: "bg-slate-400",
        progress: 0,
      };
    }

    const t = targets[id];
    const divisor = isRaw ? 1 : 100;
    const g = (parseFloat(t?.min) || 0) / divisor;
    const h = (parseFloat(t?.max) || 0) / divisor;
    const val = stat.resultat;
    const isInverted = g > h;

    if (!isInverted) {
      if (val >= h) {
        return {
          label: "Cible Max",
          bar: "bg-emerald-500 progress-shimmer",
          text: "text-emerald-700",
          badge: "bg-emerald-50 border-emerald-200",
          dot: "bg-emerald-500",
          progress: 100,
        };
      }
      if (val <= g) {
        return {
          label: "Sous plancher",
          bar: "bg-rose-500",
          text: "text-rose-700",
          badge: "bg-rose-50 border-rose-200",
          dot: "bg-rose-500",
          progress: Math.max(8, Math.min(100, val * 100)),
        };
      }
      const ratio = h !== g ? ((val - g) / (h - g)) * 100 : 50;
      return {
        label: "Zone Bonus",
        bar: "bg-blue-500 progress-shimmer",
        text: "text-blue-700",
        badge: "bg-blue-50 border-blue-200",
        dot: "bg-blue-500",
        progress: Math.max(15, Math.min(95, ratio)),
      };
    } else {
      if (val <= h) {
        return {
          label: "Cible Max",
          bar: "bg-emerald-500 progress-shimmer",
          text: "text-emerald-700",
          badge: "bg-emerald-50 border-emerald-200",
          dot: "bg-emerald-500",
          progress: 100,
        };
      }
      if (val >= g) {
        return {
          label: "Zone Malus",
          bar: "bg-rose-500",
          text: "text-rose-700",
          badge: "bg-rose-50 border-rose-200",
          dot: "bg-rose-500",
          progress: 20,
        };
      }
      const ratio = g !== h ? ((g - val) / (g - h)) * 100 : 50;
      return {
        label: "Zone Bonus",
        bar: "bg-blue-500 progress-shimmer",
        text: "text-blue-700",
        badge: "bg-blue-50 border-blue-200",
        dot: "bg-blue-500",
        progress: Math.max(25, Math.min(95, ratio)),
      };
    }
  };

  const rowsDefRaccR1R2 = [
    { id: "PLP-A", cat: "Perf 1er RDV PLP", zone: "Zone A", type: "R1", act: "PLP", z: "A", formula: "Carré × PDM", icon: <Wifi size={14} className="text-blue-600" /> },
    { id: "PLP-B", cat: "Perf 1er RDV PLP", zone: "Zone B", type: "R1", act: "PLP", z: "B", formula: "Carré × PDM", icon: <Wifi size={14} className="text-blue-600" /> },
    { id: "PLP-C", cat: "Perf 1er RDV PLP", zone: "Zone C", type: "R1", act: "PLP", z: "C", formula: "Carré × PDM", icon: <Wifi size={14} className="text-blue-600" /> },
    { id: "Hotline-A", cat: "Perf 1er RDV HOTLINE", zone: "Zone A", type: "R1", act: "Hotline", z: "A", formula: "Carré × PDM", icon: <PhoneCall size={14} className="text-sky-600" /> },
    { id: "Hotline-B", cat: "Perf 1er RDV HOTLINE", zone: "Zone B", type: "R1", act: "Hotline", z: "B", formula: "Carré × PDM", icon: <PhoneCall size={14} className="text-sky-600" /> },
    { id: "Hotline-C", cat: "Perf 1er RDV HOTLINE", zone: "Zone C", type: "R1", act: "Hotline", z: "C", formula: "Carré × PDM", icon: <PhoneCall size={14} className="text-sky-600" /> },
    { id: "Construction-A", cat: "Perf 1er RDV Construction", zone: "Zone A", type: "R1", act: "Construction", z: "A", formula: "Carré × PDM", icon: <HardHat size={14} className="text-cyan-600" /> },
    { id: "Construction-B", cat: "Perf 1er RDV Construction", zone: "Zone B", type: "R1", act: "Construction", z: "B", formula: "Carré × PDM", icon: <HardHat size={14} className="text-cyan-600" /> },
    { id: "Construction-C", cat: "Perf 1er RDV Construction", zone: "Zone C", type: "R1", act: "Construction", z: "C", formula: "Carré × PDM", icon: <HardHat size={14} className="text-cyan-600" /> },
    { id: "RANG2-A", cat: "Perf Rang 2 et plus", zone: "Zone A", type: "R2", z: "A", formula: "Carré × PDM", icon: <ChevronsUp size={14} className="text-teal-600" /> },
    { id: "RANG2-B", cat: "Perf Rang 2 et plus", zone: "Zone B", type: "R2", z: "B", formula: "Carré × PDM", icon: <ChevronsUp size={14} className="text-teal-600" /> },
    { id: "RANG2-C", cat: "Perf Rang 2 et plus", zone: "Zone C", type: "R2", z: "C", formula: "Carré × PDM", icon: <ChevronsUp size={14} className="text-teal-600" /> },
  ];

  const rowsDefRaccAutres = [
    { id: "SATCLI_OK", cat: "Satcli (sur RDV OK)", stat: satcliOk, formula: "Carré (Norm.)", icon: <Star size={17} className="text-teal-600" />, isRaw: false },
    { id: "SATCLI_NOK", cat: "Satcli (sur RDV NOK)", stat: satcliNok, formula: "Carré (Norm.)", icon: <Frown size={17} className="text-amber-600" />, isRaw: false },
    { id: "PLAINTE", cat: "Taux de plainte", stat: tauxPlainte, formula: "Carré (Inv.)", icon: <MessageSquareWarning size={17} className="text-rose-600" />, isRaw: false },
    { id: "GEM_NOK", cat: "Transf. GEM en TVC", stat: gemNok, formula: "Carré (Norm.)", icon: <Zap size={17} className="text-cyan-600" />, isRaw: false },
    { id: "TNH", cat: "Taux RDV non honoré", stat: tnh, formula: "Carré (Inv.)", icon: <AlertTriangle size={17} className="text-amber-600" />, isRaw: false },
    { id: "CADRAGE", cat: "Conformité Cadrage", stat: cadrage, formula: "Carré (Inv.)", icon: <Crop size={17} className="text-blue-600" />, isRaw: false },
    { id: "INCOHERENCE_PTO", cat: "Incohérence PTO", stat: incoherencePto, formula: "Linéaire (Inv.)", icon: <Network size={17} className="text-orange-600" />, isRaw: false },
  ];

  const rowsDefSav = [
    { id: "SAV_PERF", cat: "Taux de CR OK", stat: savPerf, formula: "Linéaire (Norm.)", icon: <CheckCircle2 size={17} className="text-emerald-600" />, isRaw: false },
    { id: "SAV_SECURISATION", cat: "Sécurisation de RDV", stat: savSecurisation, formula: "Linéaire (Inv.)", icon: <ShieldCheck size={17} className="text-blue-600" />, isRaw: false },
    { id: "AUDIT", cat: "Délai traitement audit (90e cent.)", stat: audit, formula: "Linéaire (Inv.)", icon: <ClipboardCheck size={17} className="text-amber-600" />, isRaw: true },
    { id: "SAV_SATCLI", cat: "Clients très insatisfaits", stat: savSatcli, formula: "Linéaire (Inv.)", icon: <Star size={17} className="text-teal-600" />, isRaw: false },
    { id: "SAV_CCR", cat: "Conformité CR", stat: savCcr, formula: "Linéaire (Inv.)", icon: <FileCheck size={17} className="text-sky-600" />, isRaw: false },
    { id: "REE", cat: "Délai remises en état (90e cent.)", stat: ree, formula: "Linéaire (Inv.)", icon: <Timer size={17} className="text-cyan-600" />, isRaw: true },
    { id: "SAV_TNH", cat: "Taux RDV non honoré SAV", stat: savTnh, formula: "Linéaire (Inv.)", icon: <AlertTriangle size={17} className="text-rose-600" />, isRaw: false },
  ];

  const activeCategoryBonus = category === "RACC" ? bonusSummary.racc : bonusSummary.sav;

  return (
    <div className="space-y-5">
      {/* BANDEAU SYNTHÈSE PARTENAIRE */}
      <div
        onMouseMove={handleSpotlightMove}
        className="surface-card spotlight-card rounded-3xl p-6 hover:border-blue-300/95"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div className="flex items-center gap-4 group">
            <div className="icon-morph p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white shadow-lg group-hover:from-blue-600 group-hover:to-teal-500">
              {partner === "GLOBAL" ? <Globe2 size={24} /> : <Building2 size={24} />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 font-mono font-bold">
                  {period}
                </span>
                <span className="font-mono tabular-nums">
                  {tnh.denum.toLocaleString("fr-FR")} RDV RACC (R1: {totalDenumR1.toLocaleString("fr-FR")} · R2:{" "}
                  {totalDenumR2.toLocaleString("fr-FR")})
                </span>
                {techniciansCount !== undefined && techniciansCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      document.getElementById("partner-technicians-section")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="kyn-chip inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 hover:bg-teal-600 text-teal-700 hover:text-white border border-teal-200/90 hover:border-teal-600 font-bold text-[11px] cursor-pointer"
                  >
                    <Users size={11} />
                    <span>
                      {techniciansCount} KYN
                      {activeMonthTechCount !== undefined && activeMonthTechCount > 0
                        ? ` (${activeMonthTechCount} actifs ce mois)`
                        : ""}
                    </span>
                    <ArrowDown size={11} />
                  </button>
                )}
              </div>
              <h2 className="text-2xl font-extrabold text-slate-950 tracking-tight mt-1">
                {partner === "GLOBAL" ? "Rapport Global Consolidé" : partner}
              </h2>
            </div>
          </div>

          {/* 3 Mini Scorecards */}
          <div className="grid grid-cols-3 gap-2.5">
            <motion.div
              whileHover={{ y: -4, scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              onClick={() => setCategory("RACC")}
              className={cn(
                "px-4 py-3 rounded-2xl hover:rounded-3xl border cursor-pointer transition-all",
                category === "RACC"
                  ? "bg-blue-50/90 border-blue-400 shadow-[0_10px_24px_-10px_rgba(37,99,235,0.3)]"
                  : "bg-white/85 border-slate-200/80 hover:border-blue-300 hover:shadow-md"
              )}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Network size={12} className="text-blue-600" /> RACC
              </div>
              <AnimatedNumber
                value={bonusSummary.racc * 100}
                signed
                suffix="%"
                className={cn(
                  "block text-lg font-extrabold font-mono tabular-nums mt-0.5",
                  bonusSummary.racc > 0
                    ? "text-emerald-700"
                    : bonusSummary.racc < 0
                    ? "text-rose-700"
                    : "text-slate-700"
                )}
              />
            </motion.div>

            <motion.div
              whileHover={{ y: -4, scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              onClick={() => setCategory("SAV")}
              className={cn(
                "px-4 py-3 rounded-2xl hover:rounded-3xl border cursor-pointer transition-all",
                category === "SAV"
                  ? "bg-teal-50/90 border-teal-400 shadow-[0_10px_24px_-10px_rgba(13,148,136,0.3)]"
                  : "bg-white/85 border-slate-200/80 hover:border-teal-300 hover:shadow-md"
              )}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Cpu size={12} className="text-teal-600" /> SAV
              </div>
              <AnimatedNumber
                value={bonusSummary.sav * 100}
                signed
                suffix="%"
                className={cn(
                  "block text-lg font-extrabold font-mono tabular-nums mt-0.5",
                  bonusSummary.sav > 0
                    ? "text-emerald-700"
                    : bonusSummary.sav < 0
                    ? "text-rose-700"
                    : "text-slate-700"
                )}
              />
            </motion.div>

            <motion.div
              whileHover={{ y: -4, scale: 1.03 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className="px-4 py-3 rounded-2xl hover:rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white border border-slate-800 shadow-md transition-all"
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                <TrendingUp size={12} className="text-emerald-400" /> Total
              </div>
              <AnimatedNumber
                value={bonusSummary.total * 100}
                signed
                suffix="%"
                className={cn(
                  "block text-lg font-extrabold font-mono tabular-nums mt-0.5",
                  bonusSummary.total > 0
                    ? "text-emerald-400"
                    : bonusSummary.total < 0
                    ? "text-rose-400"
                    : "text-white"
                )}
              />
            </motion.div>
          </div>
        </div>
      </div>

      {/* TABLEAU PRINCIPAL : CONTRÔLES + GRILLE */}
      <div className="w-full surface-card rounded-3xl overflow-hidden">
        {/* BARRE DE NAVIGATION INTERNE */}
        <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Category Switcher with layoutId */}
            <div className="flex p-1 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
              {(
                [
                  { id: "RACC", label: "Indicateurs RACC (19)", color: "bg-blue-600" },
                  { id: "SAV", label: "Indicateurs SAV (7)", color: "bg-sky-600" },
                ] as const
              ).map((tab) => {
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={cn(
                      "relative px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer",
                      active ? "text-white" : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="detailCategoryPill"
                        transition={{ type: "spring", stiffness: 440, damping: 32 }}
                        className={cn("absolute inset-0 rounded-lg shadow-xs", tab.color)}
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {category === "RACC" && (
              <div className="flex p-1 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
                {[
                  { id: "ALL", label: "Tous" },
                  { id: "R1", label: "Rang 1" },
                  { id: "R2", label: "Rang 2" },
                  { id: "AUTRES", label: "Autres KPI" },
                ].map((f) => {
                  const active = filterMode === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterMode(f.id as any)}
                      className={cn(
                        "relative px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer",
                        active ? "text-white" : "text-slate-500 hover:text-slate-800"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="detailFilterPill"
                          transition={{ type: "spring", stiffness: 450, damping: 32 }}
                          className="absolute inset-0 bg-slate-900 rounded-lg"
                        />
                      )}
                      <span className="relative z-10">{f.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Saved Status / Inline Save Controls */}
            <AnimatePresence mode="popLayout">
              {hasUnsavedChanges ? (
                <motion.div
                  key="dirty-actions"
                  initial={{ opacity: 0, scale: 0.94, x: 8 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.94, x: 8 }}
                  transition={{ type: "spring", stiffness: 420, damping: 28 }}
                  className="flex items-center gap-1.5 p-1 pl-2.5 rounded-xl bg-amber-50 border border-amber-300/90 shadow-2xs"
                >
                  <span className="text-[11px] font-extrabold text-amber-800 tabular-nums pr-1">
                    {modifiedCount} modif.
                  </span>
                  <button
                    type="button"
                    onClick={onDiscardChanges}
                    disabled={isSavingTargets}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    title="Annuler les modifications non enregistrées"
                  >
                    <Undo2 size={12} />
                    <span>Annuler</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSaveTargets}
                    disabled={isSavingTargets}
                    className="btn-sheen inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-[0.97] text-white text-[11px] font-extrabold shadow-xs transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isSavingTargets ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                    <span>Enregistrer</span>
                  </button>
                </motion.div>
              ) : (
                viewMode === "bonus" &&
                lastSavedAt && (
                  <motion.span
                    key="saved-badge"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold text-emerald-700"
                  >
                    <Check size={12} />
                    <span>Paramètres sauvegardés</span>
                  </motion.span>
                )
              )}
            </AnimatePresence>

            {viewMode === "bonus" && onResetTargets && (
              <button
                type="button"
                onClick={onResetTargets}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-slate-900 hover:border-slate-300 active:scale-[0.97] transition-all cursor-pointer"
                title="Charger les seuils contractuels d'usine (puis cliquez sur Enregistrer pour confirmer)"
              >
                <RotateCcw size={13} />
                <span>Valeurs d&apos;usine</span>
              </button>
            )}

            {onOpenExportModal && (
              <button
                type="button"
                onClick={onOpenExportModal}
                className="btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.97] text-white text-xs font-bold shadow-2xs transition-all cursor-pointer"
              >
                <FileSpreadsheet size={14} />
                <span>Exporter Excel</span>
              </button>
            )}

            {/* View Mode Switcher with layoutId */}
            <div className="flex p-1 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
              {(
                [
                  { id: "data", label: "Volumes & Taux", icon: TableProperties },
                  { id: "bonus", label: "Grille Bonus / Malus", icon: Activity },
                ] as const
              ).map((m) => {
                const active = viewMode === m.id;
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={cn(
                      "relative px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer",
                      active ? "text-white" : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="detailViewModePill"
                        transition={{ type: "spring", stiffness: 450, damping: 32 }}
                        className="absolute inset-0 bg-slate-900 rounded-lg"
                      />
                    )}
                    <Icon size={14} className="relative z-10" />
                    <span className="relative z-10">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* VUE 1 : VOLUMES & TAUX */}
        <div className={cn("overflow-x-auto custom-scrollbar", viewMode === "data" ? "block" : "hidden")}>
          <table className="w-full text-sm text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-400">
                <th className="py-4 px-5 w-28 text-center border-r border-slate-200/70">Famille</th>
                <th className="py-4 px-6 border-r border-slate-200/70">Indicateur Qualité</th>
                <th className="py-4 px-5 w-28 text-center border-r border-slate-200/70">Périmètre</th>
                <th className="py-4 px-5 w-32 text-right border-r border-slate-200/70">
                  <span className="inline-flex items-center gap-1">
                    <Hash size={13} /> Numérateur
                  </span>
                </th>
                <th className="py-4 px-5 w-32 text-right border-r border-slate-200/70">
                  <span className="inline-flex items-center gap-1">
                    <Target size={13} /> Dénominateur
                  </span>
                </th>
                <th className="py-4 px-5 w-36 text-center border-r border-slate-200/70">Objectif (G → H)</th>
                <th className="py-4 px-6 w-56 text-center">
                  <span className="inline-flex items-center gap-1">
                    <TrendingUp size={13} /> Résultat KPI
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {category === "RACC" &&
                (filterMode === "ALL" || filterMode === "R1" || filterMode === "R2") &&
                rowsDefRaccR1R2.map((row, index) => {
                  if (filterMode === "R1" && row.type !== "R1") return null;
                  if (filterMode === "R2" && row.type !== "R2") return null;

                  const stats = getSafeStat(row.type === "R1" ? rang1?.[row.act!]?.[row.z] : rang2?.[row.z]);
                  const status = evaluateAgainstTarget(row.id, stats, false);
                  const tgt = targets[row.id];

                  return (
                    <tr key={`data-${row.id}`} className="row-morph group">
                      {index % 3 === 0 && (
                        <td rowSpan={3} className="py-4 px-4 align-middle border-r border-slate-100 bg-slate-50/60 text-center">
                          <div className="inline-flex flex-col items-center justify-center gap-2 py-4 px-2.5 rounded-xl bg-slate-900 text-white shadow-xs">
                            <Layers size={15} className="text-blue-400" />
                            <span className="font-black text-[10px] tracking-widest uppercase">
                              {row.type === "R1" ? "RANG 1" : "RANG 2"}
                            </span>
                          </div>
                        </td>
                      )}
                      <td className="py-3.5 px-6 border-r border-slate-100">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/60 group-hover:scale-105 group-hover:border-blue-200 transition-all">
                            {row.icon}
                          </div>
                          <span className="font-extrabold text-slate-800 text-[13px] group-hover:text-blue-700 transition-colors">
                            {row.cat}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-center border-r border-slate-100">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono text-xs">
                          {row.zone}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right border-r border-slate-100 font-bold font-mono text-slate-800 tabular-nums">
                        {stats.num.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-3.5 px-5 text-right border-r border-slate-100 font-semibold font-mono text-slate-500 tabular-nums">
                        {stats.denum.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-3.5 px-5 text-center border-r border-slate-100 text-xs font-bold font-mono text-slate-400 tabular-nums">
                        {tgt?.min}% → {tgt?.max}%
                      </td>
                      <td className="py-3.5 px-6">
                        <div className="flex items-center justify-between gap-3">
                          <span
                            className={cn(
                              "px-3 py-1 rounded-lg text-xs font-bold font-mono border inline-flex items-center gap-1.5 tabular-nums min-w-[84px] justify-center",
                              status.badge,
                              status.text
                            )}
                          >
                            <span className={cn("w-1.5 h-1.5 rounded-full", status.dot)} />
                            {stats.denum > 0 ? formatPercent(stats.resultat) : "—"}
                          </span>
                          <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                            <div
                              className={cn("h-full rounded-full transition-all duration-500", status.bar)}
                              style={{ width: `${status.progress}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}

              {(category === "RACC"
                ? filterMode === "ALL" || filterMode === "AUTRES"
                  ? rowsDefRaccAutres
                  : []
                : rowsDefSav
              ).map((row) => {
                const stats = getSafeStat(row.stat);
                const status = evaluateAgainstTarget(row.id, stats, row.isRaw);
                const tgt = targets[row.id];

                return (
                  <tr key={`other-data-${row.id}`} className="hover:bg-blue-50/40 transition-colors group">
                    <td className="py-3.5 px-4 text-center border-r border-slate-100 bg-slate-50/40">
                      <span className="inline-flex px-2.5 py-1 rounded-md bg-slate-200/70 text-slate-700 font-black text-[10px] uppercase tracking-wider">
                        {category}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 border-r border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/70 group-hover:scale-105 group-hover:border-blue-200 transition-all">
                          {row.icon}
                        </div>
                        <span className="font-extrabold text-slate-800 text-[13px] group-hover:text-blue-700 transition-colors">
                          {row.cat}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-center border-r border-slate-100">
                      <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-50 text-slate-500 font-bold text-xs border border-slate-200/60">
                        Global
                      </span>
                    </td>
                    {row.isRaw ? (
                      <>
                        <td className="py-3.5 px-5 text-right border-r border-slate-100 font-bold text-slate-400">
                          90e cent.
                        </td>
                        <td className="py-3.5 px-5 text-right border-r border-slate-100 font-semibold font-mono text-slate-500 tabular-nums">
                          n = {stats.denum.toLocaleString("fr-FR")}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-3.5 px-5 text-right border-r border-slate-100 font-bold font-mono text-slate-800 tabular-nums">
                          {stats.num.toLocaleString("fr-FR")}
                        </td>
                        <td className="py-3.5 px-5 text-right border-r border-slate-100 font-semibold font-mono text-slate-500 tabular-nums">
                          {stats.denum.toLocaleString("fr-FR")}
                        </td>
                      </>
                    )}
                    <td className="py-3.5 px-5 text-center border-r border-slate-100 text-xs font-bold font-mono text-slate-400 tabular-nums">
                      {tgt?.min}
                      {row.isRaw ? "" : "%"} → {tgt?.max}
                      {row.isRaw ? "" : "%"}
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={cn(
                            "px-3 py-1 rounded-lg text-xs font-bold font-mono border inline-flex items-center gap-1.5 tabular-nums min-w-[84px] justify-center",
                            status.badge,
                            status.text
                          )}
                        >
                          <span className={cn("w-1.5 h-1.5 rounded-full", status.dot)} />
                          {stats.denum > 0 ? formatPercentOrRaw(row.id, stats.resultat) : "—"}
                        </span>
                        <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={cn("h-full rounded-full transition-all duration-500", status.bar)}
                            style={{ width: `${status.progress}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* VUE 2 : SIMULATION & PARAMÈTRES BONUS / MALUS */}
        <div className={cn("overflow-x-auto custom-scrollbar", viewMode === "bonus" ? "block" : "hidden")}>
          <table className="w-full text-sm text-left border-collapse min-w-[1140px]">
            <thead>
              <tr className="bg-slate-900 text-slate-200 text-[11px] font-black uppercase tracking-wider">
                <th className="py-4 px-5 border-r border-slate-800">Indicateur</th>
                <th className="py-4 px-3 text-center border-r border-slate-800 w-20">Zone</th>
                <th className="py-4 px-3 text-center border-r border-slate-800 w-32">Loi / Courbe</th>
                <th className="py-4 px-4 text-right border-r border-slate-800 w-28">Résultat</th>
                <th className="py-4 px-4 text-right border-r border-slate-800 w-24">
                  <span className="inline-flex items-center gap-1 text-blue-300">
                    <PieChart size={13} /> PDM
                  </span>
                </th>
                <th className="py-4 px-4 text-center border-r border-slate-800 w-28">Point Min (G)</th>
                <th className="py-4 px-4 text-center border-r border-slate-800 w-28">Point Max (H)</th>
                <th className="py-4 px-4 text-center border-r border-slate-800 w-28">Malus Min</th>
                <th className="py-4 px-4 text-center border-r border-slate-800 w-28">Bonus Max</th>
                <th className="py-4 px-5 text-right w-36">
                  <span className="inline-flex items-center gap-1.5">
                    Bonus Calculé
                    {isCalculating && <Loader2 size={13} className="animate-spin text-blue-400" />}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white/95">
              {category === "RACC" &&
                (filterMode === "ALL" || filterMode === "R1" || filterMode === "R2") &&
                rowsDefRaccR1R2.map((row, index) => {
                  if (filterMode === "R1" && row.type !== "R1") return null;
                  if (filterMode === "R2" && row.type !== "R2") return null;

                  const localStat = getSafeStat(row.type === "R1" ? rang1?.[row.act!]?.[row.z] : rang2?.[row.z]);
                  const pdm =
                    row.type === "R1"
                      ? totalDenumR1 > 0
                        ? localStat.denum / totalDenumR1
                        : 0
                      : totalDenumR2 > 0
                      ? localStat.denum / totalDenumR2
                      : 0;

                  const bonus = Number(bonusResults[row.id]?.bonusCalcule ?? bonusResults[row.id]?.bonus_calcule ?? 0);
                  const rowChanged = isRowModified(row.id);

                  return (
                    <tr
                      key={`bonus-${row.id}`}
                      className={cn(
                        "transition-colors",
                        rowChanged ? "bg-amber-50/35 hover:bg-amber-50/60" : "hover:bg-blue-50/35"
                      )}
                    >
                      {index % 3 === 0 && (
                        <td rowSpan={3} className="py-3.5 px-5 align-middle border-r border-slate-100 bg-slate-50/60">
                          <span className="font-extrabold text-slate-800 text-[13px]">{row.cat}</span>
                        </td>
                      )}
                      <td className="py-3 px-3 text-center border-r border-slate-100">
                        <span className="inline-flex items-center gap-1.5 font-bold font-mono text-slate-700 text-xs">
                          {row.icon} {row.z}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center border-r border-slate-100">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold text-[10px]">
                          {row.formula}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right border-r border-slate-100 font-bold font-mono text-slate-800 tabular-nums">
                        {localStat.denum > 0 ? formatPercent(localStat.resultat) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right border-r border-slate-100 bg-blue-50/30 font-bold font-mono text-blue-700 text-xs tabular-nums">
                        {formatPercent(pdm)}
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-100">
                        <div
                          className={cn(
                            "inline-flex items-center rounded-lg px-2 py-1 border transition-all",
                            isFieldModified(row.id, "min")
                              ? "bg-amber-50 border-amber-400 ring-2 ring-amber-400/20"
                              : "bg-slate-50 border-slate-200 focus-within:bg-white focus-within:border-blue-500"
                          )}
                        >
                          <input
                            type="number"
                            step="0.1"
                            value={targets[row.id]?.min ?? "0"}
                            onChange={(e) => handleTargetChange(row.id, "min", e.target.value)}
                            className="w-11 bg-transparent text-right outline-none font-bold font-mono text-slate-800 text-xs tabular-nums"
                          />
                          <span className="text-slate-400 font-bold text-[10px] ml-0.5">%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-100">
                        <div
                          className={cn(
                            "inline-flex items-center rounded-lg px-2 py-1 border transition-all",
                            isFieldModified(row.id, "max")
                              ? "bg-amber-50 border-amber-400 ring-2 ring-amber-400/20"
                              : "bg-slate-50 border-slate-200 focus-within:bg-white focus-within:border-blue-500"
                          )}
                        >
                          <input
                            type="number"
                            step="0.1"
                            value={targets[row.id]?.max ?? "0"}
                            onChange={(e) => handleTargetChange(row.id, "max", e.target.value)}
                            className="w-11 bg-transparent text-right outline-none font-bold font-mono text-slate-800 text-xs tabular-nums"
                          />
                          <span className="text-slate-400 font-bold text-[10px] ml-0.5">%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-100">
                        <div
                          className={cn(
                            "inline-flex items-center rounded-lg px-2 py-1 border transition-all",
                            isFieldModified(row.id, "bMin")
                              ? "bg-amber-50 border-amber-400 ring-2 ring-amber-400/20"
                              : "bg-slate-50 border-slate-200 focus-within:bg-white focus-within:border-rose-500"
                          )}
                        >
                          <input
                            type="number"
                            step="0.1"
                            value={targets[row.id]?.bMin ?? "-2"}
                            onChange={(e) => handleTargetChange(row.id, "bMin", e.target.value)}
                            className="w-10 bg-transparent text-right outline-none font-bold font-mono text-rose-600 text-xs tabular-nums"
                          />
                          <span className="text-rose-400 font-bold text-[10px] ml-0.5">%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-100">
                        <div
                          className={cn(
                            "inline-flex items-center rounded-lg px-2 py-1 border transition-all",
                            isFieldModified(row.id, "bMax")
                              ? "bg-amber-50 border-amber-400 ring-2 ring-amber-400/20"
                              : "bg-slate-50 border-slate-200 focus-within:bg-white focus-within:border-emerald-500"
                          )}
                        >
                          <input
                            type="number"
                            step="0.1"
                            value={targets[row.id]?.bMax ?? "3"}
                            onChange={(e) => handleTargetChange(row.id, "bMax", e.target.value)}
                            className="w-10 bg-transparent text-right outline-none font-bold font-mono text-emerald-600 text-xs tabular-nums"
                          />
                          <span className="text-emerald-500 font-bold text-[10px] ml-0.5">%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-5 text-right">
                        <span
                          className={cn(
                            "inline-flex items-center justify-end px-3 py-1 rounded-lg font-bold font-mono text-xs border tabular-nums min-w-[82px]",
                            bonus > 0
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : bonus < 0
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-slate-50 text-slate-500 border-slate-200"
                          )}
                        >
                          {formatSignedPercent(bonus)}
                        </span>
                      </td>
                    </tr>
                  );
                })}

              {(category === "RACC"
                ? filterMode === "ALL" || filterMode === "AUTRES"
                  ? rowsDefRaccAutres
                  : []
                : rowsDefSav
              ).map((row) => {
                const stat = getSafeStat(row.stat);
                const bonus = Number(bonusResults[row.id]?.bonusCalcule ?? bonusResults[row.id]?.bonus_calcule ?? 0);
                const rowChanged = isRowModified(row.id);

                return (
                  <tr
                    key={`bonus-other-${row.id}`}
                    className={cn(
                      "transition-colors",
                      rowChanged ? "bg-amber-50/35 hover:bg-amber-50/60" : "hover:bg-blue-50/35"
                    )}
                  >
                    <td className="py-3.5 px-5 border-r border-slate-100">
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-200/70">{row.icon}</div>
                        <span className="font-extrabold text-slate-800 text-[13px]">{row.cat}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center border-r border-slate-100 text-xs font-bold text-slate-400">
                      Global
                    </td>
                    <td className="py-3 px-3 text-center border-r border-slate-100">
                      <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold text-[10px]">
                        {row.formula}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right border-r border-slate-100 font-bold font-mono text-slate-800 tabular-nums">
                      {stat.denum > 0 ? formatPercentOrRaw(row.id, stat.resultat) : "—"}
                    </td>
                    <td className="py-3 px-4 text-right border-r border-slate-100 bg-blue-50/20 text-slate-300 font-bold text-xs">
                      —
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-100">
                      <div
                        className={cn(
                          "inline-flex items-center rounded-lg px-2 py-1 border transition-all",
                          isFieldModified(row.id, "min")
                            ? "bg-amber-50 border-amber-400 ring-2 ring-amber-400/20"
                            : "bg-slate-50 border-slate-200 focus-within:bg-white focus-within:border-blue-500"
                        )}
                      >
                        <input
                          type="number"
                          step="0.1"
                          value={targets[row.id]?.min ?? "0"}
                          onChange={(e) => handleTargetChange(row.id, "min", e.target.value)}
                          className="w-11 bg-transparent text-right outline-none font-bold font-mono text-slate-800 text-xs tabular-nums"
                        />
                        <span className="text-slate-400 font-bold text-[10px] ml-0.5">{row.isRaw ? "" : "%"}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-100">
                      <div
                        className={cn(
                          "inline-flex items-center rounded-lg px-2 py-1 border transition-all",
                          isFieldModified(row.id, "max")
                            ? "bg-amber-50 border-amber-400 ring-2 ring-amber-400/20"
                            : "bg-slate-50 border-slate-200 focus-within:bg-white focus-within:border-blue-500"
                        )}
                      >
                        <input
                          type="number"
                          step="0.1"
                          value={targets[row.id]?.max ?? "0"}
                          onChange={(e) => handleTargetChange(row.id, "max", e.target.value)}
                          className="w-11 bg-transparent text-right outline-none font-bold font-mono text-slate-800 text-xs tabular-nums"
                        />
                        <span className="text-slate-400 font-bold text-[10px] ml-0.5">{row.isRaw ? "" : "%"}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-100">
                      <div
                        className={cn(
                          "inline-flex items-center rounded-lg px-2 py-1 border transition-all",
                          isFieldModified(row.id, "bMin")
                            ? "bg-amber-50 border-amber-400 ring-2 ring-amber-400/20"
                            : "bg-slate-50 border-slate-200 focus-within:bg-white focus-within:border-rose-500"
                        )}
                      >
                        <input
                          type="number"
                          step="0.1"
                          value={targets[row.id]?.bMin ?? "0"}
                          onChange={(e) => handleTargetChange(row.id, "bMin", e.target.value)}
                          className="w-10 bg-transparent text-right outline-none font-bold font-mono text-rose-600 text-xs tabular-nums"
                        />
                        <span className="text-rose-400 font-bold text-[10px] ml-0.5">%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-100">
                      <div
                        className={cn(
                          "inline-flex items-center rounded-lg px-2 py-1 border transition-all",
                          isFieldModified(row.id, "bMax")
                            ? "bg-amber-50 border-amber-400 ring-2 ring-amber-400/20"
                            : "bg-slate-50 border-slate-200 focus-within:bg-white focus-within:border-emerald-500"
                        )}
                      >
                        <input
                          type="number"
                          step="0.1"
                          value={targets[row.id]?.bMax ?? "0"}
                          onChange={(e) => handleTargetChange(row.id, "bMax", e.target.value)}
                          className="w-10 bg-transparent text-right outline-none font-bold font-mono text-emerald-600 text-xs tabular-nums"
                        />
                        <span className="text-emerald-500 font-bold text-[10px] ml-0.5">%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-5 text-right">
                      <span
                        className={cn(
                          "inline-flex items-center justify-end px-3 py-1 rounded-lg font-bold font-mono text-xs border tabular-nums min-w-[82px]",
                          bonus > 0
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : bonus < 0
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-slate-50 text-slate-500 border-slate-200"
                        )}
                      >
                        {formatSignedPercent(bonus)}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {/* FOOTER RÉCAPITULATIF */}
              <tr className="bg-slate-900 text-white">
                <td colSpan={6} className="py-4 px-6 text-left text-xs font-bold text-slate-400">
                  Bonus Global Cumulé (RACC + SAV) :{" "}
                  <span
                    className={cn(
                      "font-extrabold font-mono ml-1 tabular-nums",
                      bonusSummary.total >= 0 ? "text-emerald-400" : "text-rose-400"
                    )}
                  >
                    {formatSignedPercent(bonusSummary.total)}
                  </span>
                </td>
                <td colSpan={3} className="py-4 px-4 text-right font-black text-xs uppercase tracking-wider text-slate-200">
                  Total Bonus {category}
                </td>
                <td className="py-4 px-5 text-right">
                  <span
                    className={cn(
                      "inline-flex items-center justify-end px-4 py-1.5 rounded-xl font-extrabold font-mono text-sm tabular-nums",
                      activeCategoryBonus > 0
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                        : activeCategoryBonus < 0
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                        : "bg-slate-800 text-slate-200 border border-slate-700"
                    )}
                  >
                    {formatSignedPercent(activeCategoryBonus)}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

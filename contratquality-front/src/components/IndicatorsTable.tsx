"use client";

import React, { useState, useMemo, useEffect } from "react";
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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { calculateBonus } from "@/services/api";

interface IndicatorsTableProps {
  period: string;
  partner: string;
  category: "RACC" | "SAV";
  reportData: ReportResponse;
  targets: Record<string, any>;
  setTargets: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  onResetTargets?: () => void;
  onOpenExportModal?: () => void;
}

export default function IndicatorsTable({
  period,
  partner,
  category: initialCategory,
  reportData,
  targets,
  setTargets,
  onResetTargets,
  onOpenExportModal,
}: IndicatorsTableProps) {
  const [viewMode, setViewMode] = useState<"data" | "bonus">("data");
  const [filterMode, setFilterMode] = useState<"ALL" | "R1" | "R2" | "AUTRES">("ALL");
  const [category, setCategory] = useState<"RACC" | "SAV">(initialCategory);

  const rang1 = (reportData as any)?.perf_rang1 || reportData?.perf_rang_1 || reportData?.perfRang1;
  const rang2 = (reportData as any)?.perf_rang2 || reportData?.perf_rang_2 || reportData?.perfRang2;

  const getSafeStat = (stat: any): IndicatorResult => {
    return {
      num: Number(stat?.num) || 0,
      denum: Number(stat?.denum) || 0,
      resultat: Number(stat?.resultat) || 0.0,
    };
  };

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
    }, 250);
    return () => clearTimeout(handler);
  }, [targets, period, partner, reportData]);

  const handleTargetChange = (id: string, field: string, value: string) => {
    setTargets((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  };

  /**
   * Évaluation intelligente par rapport aux seuils métier (G = min, H = max)
   */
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
          bar: "bg-emerald-500",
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
        bar: "bg-blue-500",
        text: "text-blue-700",
        badge: "bg-blue-50 border-blue-200",
        dot: "bg-blue-500",
        progress: Math.max(15, Math.min(95, ratio)),
      };
    } else {
      // Indicateur inversé (plus bas = meilleur, ex: TNH, Plainte, Cadrage, PTO, Audit, REE)
      if (val <= h) {
        return {
          label: "Cible Max",
          bar: "bg-emerald-500",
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
        bar: "bg-blue-500",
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
    { id: "Hotline-A", cat: "Perf 1er RDV HOTLINE", zone: "Zone A", type: "R1", act: "Hotline", z: "A", formula: "Carré × PDM", icon: <PhoneCall size={14} className="text-indigo-600" /> },
    { id: "Hotline-B", cat: "Perf 1er RDV HOTLINE", zone: "Zone B", type: "R1", act: "Hotline", z: "B", formula: "Carré × PDM", icon: <PhoneCall size={14} className="text-indigo-600" /> },
    { id: "Hotline-C", cat: "Perf 1er RDV HOTLINE", zone: "Zone C", type: "R1", act: "Hotline", z: "C", formula: "Carré × PDM", icon: <PhoneCall size={14} className="text-indigo-600" /> },
    { id: "Construction-A", cat: "Perf 1er RDV Construction", zone: "Zone A", type: "R1", act: "Construction", z: "A", formula: "Carré × PDM", icon: <HardHat size={14} className="text-sky-600" /> },
    { id: "Construction-B", cat: "Perf 1er RDV Construction", zone: "Zone B", type: "R1", act: "Construction", z: "B", formula: "Carré × PDM", icon: <HardHat size={14} className="text-sky-600" /> },
    { id: "Construction-C", cat: "Perf 1er RDV Construction", zone: "Zone C", type: "R1", act: "Construction", z: "C", formula: "Carré × PDM", icon: <HardHat size={14} className="text-sky-600" /> },
    { id: "RANG2-A", cat: "Perf Rang 2 et plus", zone: "Zone A", type: "R2", z: "A", formula: "Carré × PDM", icon: <ChevronsUp size={14} className="text-violet-600" /> },
    { id: "RANG2-B", cat: "Perf Rang 2 et plus", zone: "Zone B", type: "R2", z: "B", formula: "Carré × PDM", icon: <ChevronsUp size={14} className="text-violet-600" /> },
    { id: "RANG2-C", cat: "Perf Rang 2 et plus", zone: "Zone C", type: "R2", z: "C", formula: "Carré × PDM", icon: <ChevronsUp size={14} className="text-violet-600" /> },
  ];

  const rowsDefRaccAutres = [
    { id: "SATCLI_OK", cat: "Satcli (sur RDV OK)", stat: satcliOk, formula: "Carré (Norm.)", icon: <Star size={18} className="text-teal-600" />, isRaw: false },
    { id: "SATCLI_NOK", cat: "Satcli (sur RDV NOK)", stat: satcliNok, formula: "Carré (Norm.)", icon: <Frown size={18} className="text-amber-600" />, isRaw: false },
    { id: "PLAINTE", cat: "Taux de plainte", stat: tauxPlainte, formula: "Carré (Inv.)", icon: <MessageSquareWarning size={18} className="text-rose-600" />, isRaw: false },
    { id: "GEM_NOK", cat: "Transf. GEM en TVC", stat: gemNok, formula: "Carré (Norm.)", icon: <Zap size={18} className="text-cyan-600" />, isRaw: false },
    { id: "TNH", cat: "Taux RDV non honoré", stat: tnh, formula: "Carré (Inv.)", icon: <AlertTriangle size={18} className="text-purple-600" />, isRaw: false },
    { id: "CADRAGE", cat: "Conformité Cadrage", stat: cadrage, formula: "Carré (Inv.)", icon: <Crop size={18} className="text-indigo-600" />, isRaw: false },
    { id: "INCOHERENCE_PTO", cat: "Incohérence PTO", stat: incoherencePto, formula: "Linéaire (Inv.)", icon: <Network size={18} className="text-orange-600" />, isRaw: false },
  ];

  const rowsDefSav = [
    { id: "SAV_PERF", cat: "Taux de CR OK", stat: savPerf, formula: "Linéaire (Norm.)", icon: <CheckCircle2 size={18} className="text-emerald-600" />, isRaw: false },
    { id: "SAV_SECURISATION", cat: "Sécurisation de RDV", stat: savSecurisation, formula: "Linéaire (Inv.)", icon: <ShieldCheck size={18} className="text-blue-600" />, isRaw: false },
    { id: "AUDIT", cat: "Délai traitement audit (90e cent.)", stat: audit, formula: "Linéaire (Inv.)", icon: <ClipboardCheck size={18} className="text-amber-600" />, isRaw: true },
    { id: "SAV_SATCLI", cat: "Clients très insatisfaits", stat: savSatcli, formula: "Linéaire (Inv.)", icon: <Star size={18} className="text-teal-600" />, isRaw: false },
    { id: "SAV_CCR", cat: "Conformité CR", stat: savCcr, formula: "Linéaire (Inv.)", icon: <FileCheck size={18} className="text-indigo-600" />, isRaw: false },
    { id: "REE", cat: "Délai remises en état (90e cent.)", stat: ree, formula: "Linéaire (Inv.)", icon: <Timer size={18} className="text-violet-600" />, isRaw: true },
    { id: "SAV_TNH", cat: "Taux RDV non honoré SAV", stat: savTnh, formula: "Linéaire (Inv.)", icon: <AlertTriangle size={18} className="text-rose-600" />, isRaw: false },
  ];

  const activeCategoryBonus = category === "RACC" ? bonusSummary.racc : bonusSummary.sav;

  return (
    <div className="space-y-5">
      {/* BANDEAU SYNTHÈSE PARTENAIRE */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="p-3.5 rounded-2xl bg-slate-900 text-white shadow-sm">
              {partner === "GLOBAL" ? <Globe2 size={24} /> : <Building2 size={24} />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="font-mono font-bold text-slate-800">{period}</span>
                <span className="text-slate-300">•</span>
                <span className="font-mono tabular-nums">
                  {tnh.denum.toLocaleString("fr-FR")} RDV RACC (R1: {totalDenumR1.toLocaleString("fr-FR")} · R2:{" "}
                  {totalDenumR2.toLocaleString("fr-FR")})
                </span>
              </div>
              <h2 className="text-2xl font-extrabold text-slate-950 tracking-tight mt-0.5">
                {partner === "GLOBAL" ? "Rapport Global Consolidé" : partner}
              </h2>
            </div>
          </div>

          {/* 3 Mini Scorecards */}
          <div className="grid grid-cols-3 gap-2.5">
            <div
              onClick={() => setCategory("RACC")}
              className={cn(
                "px-4 py-3 rounded-2xl border cursor-pointer transition-all",
                category === "RACC"
                  ? "bg-blue-50/75 border-blue-300 shadow-2xs"
                  : "bg-slate-50 border-slate-200/80 hover:border-slate-300"
              )}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Network size={12} className="text-blue-600" /> RACC
              </div>
              <p
                className={cn(
                  "text-lg font-extrabold font-mono tabular-nums mt-0.5",
                  bonusSummary.racc > 0
                    ? "text-emerald-700"
                    : bonusSummary.racc < 0
                    ? "text-rose-700"
                    : "text-slate-700"
                )}
              >
                {formatSignedPercent(bonusSummary.racc)}
              </p>
            </div>

            <div
              onClick={() => setCategory("SAV")}
              className={cn(
                "px-4 py-3 rounded-2xl border cursor-pointer transition-all",
                category === "SAV"
                  ? "bg-indigo-50/75 border-indigo-300 shadow-2xs"
                  : "bg-slate-50 border-slate-200/80 hover:border-slate-300"
              )}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Cpu size={12} className="text-indigo-600" /> SAV
              </div>
              <p
                className={cn(
                  "text-lg font-extrabold font-mono tabular-nums mt-0.5",
                  bonusSummary.sav > 0
                    ? "text-emerald-700"
                    : bonusSummary.sav < 0
                    ? "text-rose-700"
                    : "text-slate-700"
                )}
              >
                {formatSignedPercent(bonusSummary.sav)}
              </p>
            </div>

            <div className="px-4 py-3 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-xs">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                <TrendingUp size={12} className="text-emerald-400" /> Total
              </div>
              <p
                className={cn(
                  "text-lg font-extrabold font-mono tabular-nums mt-0.5",
                  bonusSummary.total > 0
                    ? "text-emerald-400"
                    : bonusSummary.total < 0
                    ? "text-rose-400"
                    : "text-white"
                )}
              >
                {formatSignedPercent(bonusSummary.total)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* TABLEAU PRINCIPAL : CONTRÔLES + GRILLE */}
      <div className="w-full surface-card rounded-3xl overflow-hidden">
        {/* BARRE DE NAVIGATION INTERNE */}
        <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/85 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex p-1 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
              <button
                type="button"
                onClick={() => setCategory("RACC")}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                  category === "RACC" ? "bg-blue-600 text-white shadow-xs" : "text-slate-600 hover:bg-slate-50"
                )}
              >
                Indicateurs RACC (19)
              </button>
              <button
                type="button"
                onClick={() => setCategory("SAV")}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                  category === "SAV" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600 hover:bg-slate-50"
                )}
              >
                Indicateurs SAV (7)
              </button>
            </div>

            {category === "RACC" && (
              <div className="flex p-1 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
                {[
                  { id: "ALL", label: "Tous" },
                  { id: "R1", label: "Rang 1" },
                  { id: "R2", label: "Rang 2" },
                  { id: "AUTRES", label: "Autres KPI" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterMode(f.id as any)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                      filterMode === f.id ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === "bonus" && onResetTargets && (
              <button
                type="button"
                onClick={onResetTargets}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors cursor-pointer"
                title="Restaurer les seuils contractuels par défaut"
              >
                <RotateCcw size={13} />
                <span>Seuils par défaut</span>
              </button>
            )}

            {onOpenExportModal && (
              <button
                type="button"
                onClick={onOpenExportModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              >
                <FileSpreadsheet size={14} />
                <span>Exporter Excel</span>
              </button>
            )}

            <div className="flex p-1 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode("data")}
                className={cn(
                  "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
                  viewMode === "data" ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-800"
                )}
              >
                <TableProperties size={14} /> Volumes &amp; Taux
              </button>
              <button
                type="button"
                onClick={() => setViewMode("bonus")}
                className={cn(
                  "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
                  viewMode === "bonus" ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-800"
                )}
              >
                <Activity size={14} /> Grille Bonus
              </button>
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
                    <tr key={`data-${row.id}`} className="hover:bg-slate-50/70 transition-colors">
                      {index % 3 === 0 && (
                        <td rowSpan={3} className="py-4 px-4 align-middle border-r border-slate-100 bg-slate-50/60 text-center">
                          <div className="inline-flex flex-col items-center justify-center gap-2 py-4 px-2.5 rounded-xl bg-slate-900 text-white">
                            <Layers size={15} className="text-blue-400" />
                            <span className="font-black text-[10px] tracking-widest uppercase">
                              {row.type === "R1" ? "RANG 1" : "RANG 2"}
                            </span>
                          </div>
                        </td>
                      )}
                      <td className="py-3.5 px-6 border-r border-slate-100">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/60">{row.icon}</div>
                          <span className="font-extrabold text-slate-800 text-[13px]">{row.cat}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-center border-r border-slate-100">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-black text-xs">
                          {row.zone}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right border-r border-slate-100 font-extrabold text-slate-800 tabular-nums">
                        {stats.num.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-3.5 px-5 text-right border-r border-slate-100 font-bold text-slate-500 tabular-nums">
                        {stats.denum.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-3.5 px-5 text-center border-r border-slate-100 text-xs font-bold text-slate-400 tabular-nums">
                        {tgt?.min}% → {tgt?.max}%
                      </td>
                      <td className="py-3.5 px-6">
                        <div className="flex items-center justify-between gap-3">
                          <span
                            className={cn(
                              "px-3 py-1 rounded-lg text-xs font-black border inline-flex items-center gap-1.5 tabular-nums min-w-[84px] justify-center",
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
                  <tr key={`other-data-${row.id}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 text-center border-r border-slate-100 bg-slate-50/40">
                      <span className="inline-flex px-2.5 py-1 rounded-md bg-slate-200/70 text-slate-700 font-black text-[10px] uppercase tracking-wider">
                        {category}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 border-r border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/70">{row.icon}</div>
                        <span className="font-extrabold text-slate-800 text-[13px]">{row.cat}</span>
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
                        <td className="py-3.5 px-5 text-right border-r border-slate-100 font-bold text-slate-500 tabular-nums">
                          n = {stats.denum.toLocaleString("fr-FR")}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-3.5 px-5 text-right border-r border-slate-100 font-extrabold text-slate-800 tabular-nums">
                          {stats.num.toLocaleString("fr-FR")}
                        </td>
                        <td className="py-3.5 px-5 text-right border-r border-slate-100 font-bold text-slate-500 tabular-nums">
                          {stats.denum.toLocaleString("fr-FR")}
                        </td>
                      </>
                    )}
                    <td className="py-3.5 px-5 text-center border-r border-slate-100 text-xs font-bold text-slate-400 tabular-nums">
                      {tgt?.min}
                      {row.isRaw ? "" : "%"} → {tgt?.max}
                      {row.isRaw ? "" : "%"}
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={cn(
                            "px-3 py-1 rounded-lg text-xs font-black border inline-flex items-center gap-1.5 tabular-nums min-w-[84px] justify-center",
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

        {/* VUE 2 : SIMULATION & CALCUL BONUS */}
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
            <tbody className="divide-y divide-slate-100 bg-white">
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

                  return (
                    <tr key={`bonus-${row.id}`} className="hover:bg-slate-50/70 transition-colors">
                      {index % 3 === 0 && (
                        <td rowSpan={3} className="py-3.5 px-5 align-middle border-r border-slate-100 bg-slate-50/60">
                          <span className="font-extrabold text-slate-800 text-[13px]">{row.cat}</span>
                        </td>
                      )}
                      <td className="py-3 px-3 text-center border-r border-slate-100">
                        <span className="inline-flex items-center gap-1.5 font-black text-slate-700 text-xs">
                          {row.icon} {row.z}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center border-r border-slate-100">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold text-[10px]">
                          {row.formula}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right border-r border-slate-100 font-extrabold text-slate-800 tabular-nums">
                        {localStat.denum > 0 ? formatPercent(localStat.resultat) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right border-r border-slate-100 bg-blue-50/30 font-bold text-blue-700 text-xs tabular-nums">
                        {formatPercent(pdm)}
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-100">
                        <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus-within:bg-white focus-within:border-blue-500">
                          <input
                            type="number"
                            step="0.1"
                            value={targets[row.id]?.min ?? "0"}
                            onChange={(e) => handleTargetChange(row.id, "min", e.target.value)}
                            className="w-11 bg-transparent text-right outline-none font-bold text-slate-800 text-xs tabular-nums"
                          />
                          <span className="text-slate-400 font-bold text-[10px] ml-0.5">%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-100">
                        <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus-within:bg-white focus-within:border-blue-500">
                          <input
                            type="number"
                            step="0.1"
                            value={targets[row.id]?.max ?? "0"}
                            onChange={(e) => handleTargetChange(row.id, "max", e.target.value)}
                            className="w-11 bg-transparent text-right outline-none font-bold text-slate-800 text-xs tabular-nums"
                          />
                          <span className="text-slate-400 font-bold text-[10px] ml-0.5">%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-100">
                        <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus-within:bg-white focus-within:border-rose-500">
                          <input
                            type="number"
                            step="0.1"
                            value={targets[row.id]?.bMin ?? "-2"}
                            onChange={(e) => handleTargetChange(row.id, "bMin", e.target.value)}
                            className="w-10 bg-transparent text-right outline-none font-bold text-rose-600 text-xs tabular-nums"
                          />
                          <span className="text-rose-400 font-bold text-[10px] ml-0.5">%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-100">
                        <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus-within:bg-white focus-within:border-emerald-500">
                          <input
                            type="number"
                            step="0.1"
                            value={targets[row.id]?.bMax ?? "3"}
                            onChange={(e) => handleTargetChange(row.id, "bMax", e.target.value)}
                            className="w-10 bg-transparent text-right outline-none font-bold text-emerald-600 text-xs tabular-nums"
                          />
                          <span className="text-emerald-500 font-bold text-[10px] ml-0.5">%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-5 text-right">
                        <span
                          className={cn(
                            "inline-flex items-center justify-end px-3 py-1 rounded-lg font-black text-xs border tabular-nums min-w-[82px]",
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

                return (
                  <tr key={`bonus-other-${row.id}`} className="hover:bg-slate-50/70 transition-colors">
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
                    <td className="py-3 px-4 text-right border-r border-slate-100 font-extrabold text-slate-800 tabular-nums">
                      {stat.denum > 0 ? formatPercentOrRaw(row.id, stat.resultat) : "—"}
                    </td>
                    <td className="py-3 px-4 text-right border-r border-slate-100 bg-blue-50/20 text-slate-300 font-bold text-xs">
                      —
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-100">
                      <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus-within:bg-white focus-within:border-blue-500">
                        <input
                          type="number"
                          step="0.1"
                          value={targets[row.id]?.min ?? "0"}
                          onChange={(e) => handleTargetChange(row.id, "min", e.target.value)}
                          className="w-11 bg-transparent text-right outline-none font-bold text-slate-800 text-xs tabular-nums"
                        />
                        <span className="text-slate-400 font-bold text-[10px] ml-0.5">{row.isRaw ? "" : "%"}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-100">
                      <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus-within:bg-white focus-within:border-blue-500">
                        <input
                          type="number"
                          step="0.1"
                          value={targets[row.id]?.max ?? "0"}
                          onChange={(e) => handleTargetChange(row.id, "max", e.target.value)}
                          className="w-11 bg-transparent text-right outline-none font-bold text-slate-800 text-xs tabular-nums"
                        />
                        <span className="text-slate-400 font-bold text-[10px] ml-0.5">{row.isRaw ? "" : "%"}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-100">
                      <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus-within:bg-white focus-within:border-rose-500">
                        <input
                          type="number"
                          step="0.1"
                          value={targets[row.id]?.bMin ?? "0"}
                          onChange={(e) => handleTargetChange(row.id, "bMin", e.target.value)}
                          className="w-10 bg-transparent text-right outline-none font-bold text-rose-600 text-xs tabular-nums"
                        />
                        <span className="text-rose-400 font-bold text-[10px] ml-0.5">%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-100">
                      <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus-within:bg-white focus-within:border-emerald-500">
                        <input
                          type="number"
                          step="0.1"
                          value={targets[row.id]?.bMax ?? "0"}
                          onChange={(e) => handleTargetChange(row.id, "bMax", e.target.value)}
                          className="w-10 bg-transparent text-right outline-none font-bold text-emerald-600 text-xs tabular-nums"
                        />
                        <span className="text-emerald-500 font-bold text-[10px] ml-0.5">%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-5 text-right">
                      <span
                        className={cn(
                          "inline-flex items-center justify-end px-3 py-1 rounded-lg font-black text-xs border tabular-nums min-w-[82px]",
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
                      "font-black ml-1 tabular-nums",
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
                      "inline-flex items-center justify-end px-4 py-1.5 rounded-xl font-black text-sm tabular-nums",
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

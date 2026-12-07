"use client";

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Search,
  X,
  ArrowUpDown,
  UserCheck,
  UserX,
  Loader2,
  ChevronRight,
  Network,
  Cpu,
  TrendingUp,
  Sparkles,
  Building2,
  Hash,
} from "lucide-react";
import { fetchPartnerTechnicians, TechnicianSummaryItem } from "@/services/api";
import { cn } from "@/lib/utils";
import AnimatedNumber from "@/components/animations/AnimatedNumber";

interface PartnerTechniciansSectionProps {
  period: string;
  partner: string;
  configPayload: any;
  onCountLoaded?: (count: number, activeMonthCount: number) => void;
}

const formatSignedPct = (val: number) => {
  const pct = val * 100;
  return `${pct > 0 ? "+" : ""}${pct.toFixed(2)}%`;
};

const getInitials = (name: string, kyn: string) => {
  const clean = (name || "").trim();
  if (clean) {
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }
  return kyn.slice(-2).toUpperCase();
};

const RACC_INDICATORS = [
  { id: "SATCLI_OK", label: "SATCLI (RDV OK)", isRaw: false },
  { id: "SATCLI_NOK", label: "SATCLI (RDV NOK)", isRaw: false },
  { id: "PLAINTE", label: "Taux de plainte", isRaw: false },
  { id: "GEM_NOK", label: "Transf. GEM → TVC", isRaw: false },
  { id: "TNH", label: "TNH RACC", isRaw: false },
  { id: "CADRAGE", label: "Conformité Cadrage", isRaw: false },
  { id: "INCOHERENCE_PTO", label: "Incohérence PTO", isRaw: false },
  { id: "PLP-A", label: "PLP • Zone A", isRaw: false },
  { id: "PLP-B", label: "PLP • Zone B", isRaw: false },
  { id: "PLP-C", label: "PLP • Zone C", isRaw: false },
  { id: "Hotline-A", label: "Hotline • Zone A", isRaw: false },
  { id: "Hotline-B", label: "Hotline • Zone B", isRaw: false },
  { id: "Hotline-C", label: "Hotline • Zone C", isRaw: false },
  { id: "Construction-A", label: "Construction • Zone A", isRaw: false },
  { id: "Construction-B", label: "Construction • Zone B", isRaw: false },
  { id: "Construction-C", label: "Construction • Zone C", isRaw: false },
  { id: "RANG2-A", label: "Rang 2 • Zone A", isRaw: false },
  { id: "RANG2-B", label: "Rang 2 • Zone B", isRaw: false },
  { id: "RANG2-C", label: "Rang 2 • Zone C", isRaw: false },
];

const SAV_INDICATORS = [
  { id: "SAV_PERF", label: "SAV CR OK", isRaw: false },
  { id: "SAV_SECURISATION", label: "Sécurisation RDV", isRaw: false },
  { id: "AUDIT", label: "Délai Audit (90e cent.)", isRaw: true },
  { id: "SAV_SATCLI", label: "SATCLI SAV", isRaw: false },
  { id: "SAV_CCR", label: "Conformité CR", isRaw: false },
  { id: "REE", label: "Délai REE (90e cent.)", isRaw: true },
  { id: "SAV_TNH", label: "TNH SAV", isRaw: false },
];

function extractIndicatorFromReport(report: any, id: string) {
  if (!report) return null;
  if (id.startsWith("RANG2-")) {
    const z = id.split("-")[1];
    const r2 = report.perf_rang2 || report.perf_rang_2 || report.perfRang2;
    return r2?.[z] || null;
  }
  if (id.startsWith("PLP-") || id.startsWith("Hotline-") || id.startsWith("Construction-")) {
    const [act, z] = id.split("-");
    const r1 = report.perf_rang1 || report.perf_rang_1 || report.perfRang1;
    return r1?.[act]?.[z] || null;
  }
  const map: Record<string, any> = {
    SATCLI_OK: report.satcli_ok || report.satcliOk,
    SATCLI_NOK: report.satcli_nok || report.satcliNok,
    PLAINTE: report.taux_plainte || report.tauxPlainte,
    GEM_NOK: report.gem_nok || report.gemNok,
    TNH: report.tnh,
    CADRAGE: report.cadrage,
    INCOHERENCE_PTO: report.incoherence_pto || report.incoherencePto,
    AUDIT: report.audit,
    REE: report.ree,
    SAV_SATCLI: report.sav_satcli || report.savSatcli,
    SAV_SECURISATION: report.sav_securisation || report.savSecurisation,
    SAV_TNH: report.sav_tnh || report.savTnh,
    SAV_CCR: report.sav_ccr || report.savCcr,
    SAV_PERF: report.sav_perf || report.savPerf,
  };
  return map[id] || null;
}

export default function PartnerTechniciansSection({
  period,
  partner,
  configPayload,
  onCountLoaded,
}: PartnerTechniciansSectionProps) {
  const [technicians, setTechnicians] = useState<TechnicianSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "activity" | "actif" | "inactif" | "bonus" | "malus">("all");
  const [sortBy, setSortBy] = useState<"activity" | "bonus-desc" | "bonus-asc" | "kyn" | "name" | "vol-desc">("activity");
  const [selectedKyn, setSelectedKyn] = useState<TechnicianSummaryItem | null>(null);
  const [drawerTab, setDrawerTab] = useState<"RACC" | "SAV">("RACC");

  const isGlobal = partner === "GLOBAL";

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      fetchPartnerTechnicians(period, partner, configPayload)
        .then((list) => {
          if (cancelled) return;
          setTechnicians(list);
          const actCount = list.filter((t) => t.hasActivity).length;
          onCountLoaded?.(list.length, actCount);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [period, partner, configPayload, onCountLoaded]);

  const stats = useMemo(() => {
    const total = technicians.length;
    const actifs = technicians.filter((t) => t.etat?.toLowerCase() === "actif").length;
    const inactifs = technicians.filter((t) => t.etat?.toLowerCase() === "inactif").length;
    const activeMonth = technicians.filter((t) => t.hasActivity).length;
    const bonusPos = technicians.filter((t) => t.hasActivity && t.bonusTotal > 0.00001).length;
    const malusNeg = technicians.filter((t) => t.hasActivity && t.bonusTotal < -0.00001).length;
    return { total, actifs, inactifs, activeMonth, bonusPos, malusNeg };
  }, [technicians]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return technicians
      .filter((t) => {
        if (q) {
          const matchKyn = t.kyn.toLowerCase().includes(q);
          const matchNom = (t.nom || "").toLowerCase().includes(q);
          const matchPart = (t.partenaire || "").toLowerCase().includes(q);
          if (!matchKyn && !matchNom && !matchPart) return false;
        }
        if (statusFilter === "activity" && !t.hasActivity) return false;
        if (statusFilter === "actif" && t.etat?.toLowerCase() !== "actif") return false;
        if (statusFilter === "inactif" && t.etat?.toLowerCase() !== "inactif") return false;
        if (statusFilter === "bonus" && (!t.hasActivity || t.bonusTotal <= 0.00001)) return false;
        if (statusFilter === "malus" && (!t.hasActivity || t.bonusTotal >= -0.00001)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "kyn") return a.kyn.localeCompare(b.kyn);
        if (sortBy === "name") return (a.nom || a.kyn).localeCompare(b.nom || b.kyn);
        if (sortBy === "bonus-desc") return b.bonusTotal - a.bonusTotal;
        if (sortBy === "bonus-asc") return a.bonusTotal - b.bonusTotal;
        if (sortBy === "vol-desc") return b.rdvVolume + b.savVolume - (a.rdvVolume + a.savVolume);
        // default: activity first, then volume desc, then kyn
        if (a.hasActivity !== b.hasActivity) return a.hasActivity ? -1 : 1;
        return b.rdvVolume + b.savVolume - (a.rdvVolume + a.savVolume) || a.kyn.localeCompare(b.kyn);
      });
  }, [technicians, search, statusFilter, sortBy]);

  return (
    <section id="partner-technicians-section" className="surface-card rounded-3xl overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-200/80 bg-gradient-to-r from-white/95 via-blue-50/40 to-teal-50/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="icon-morph w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-teal-600 text-white flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(37,99,235,0.5)] shrink-0">
            <Users size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-lg font-extrabold text-slate-950 tracking-tight">
                Techniciens (KYN)
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-600/10 text-blue-700 border border-blue-200/80 font-mono text-xs font-extrabold tabular-nums">
                {stats.total} KYN
              </span>
              {stats.activeMonth > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-bold tabular-nums">
                  {stats.activeMonth} actifs ce mois
                </span>
              )}
              {stats.inactifs > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/80 text-[11px] font-bold tabular-nums">
                  {stats.inactifs} inactifs
                </span>
              )}
            </div>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Cliquez sur un code KYN pour inspecter le détail complet de ses indicateurs RACC &amp; SAV
            </p>
          </div>
        </div>

        {/* Search + Sort */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[230px] flex-1 sm:flex-initial">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Rechercher un KYN ou nom..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-white/90 border border-slate-200/90 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:ring-3 focus:ring-blue-500/15 outline-none transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 bg-white/90 px-3 py-2 rounded-xl border border-slate-200/90 hover:border-blue-300 transition-colors">
            <ArrowUpDown size={13} className="text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
            >
              <option value="activity">Tri : Activité du mois</option>
              <option value="bonus-desc">Tri : Meilleur Bonus</option>
              <option value="bonus-asc">Tri : Plus fort Malus</option>
              <option value="vol-desc">Tri : Volume RDV</option>
              <option value="name">Tri : Nom (A-Z)</option>
              <option value="kyn">Tri : Code KYN</option>
            </select>
          </div>
        </div>
      </div>

      {/* Filter Pills Bar */}
      <div className="px-6 py-2.5 border-b border-slate-100 bg-slate-50/70 flex items-center gap-1.5 overflow-x-auto">
        {[
          { id: "all", label: `Tous (${stats.total})` },
          { id: "activity", label: `Actifs ce mois (${stats.activeMonth})` },
          { id: "actif", label: `État Actif (${stats.actifs})` },
          { id: "inactif", label: `Inactifs (${stats.inactifs})` },
          { id: "bonus", label: `Bonus + (${stats.bonusPos})` },
          { id: "malus", label: `Malus - (${stats.malusNeg})` },
        ].map((f) => {
          const active = statusFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id as any)}
              className={cn(
                "relative px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                active ? "text-white" : "text-slate-600 hover:text-slate-950 hover:bg-white/80"
              )}
            >
              {active && (
                <motion.span
                  layoutId="techFilterPill"
                  transition={{ type: "spring", stiffness: 460, damping: 32 }}
                  className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg shadow-xs"
                />
              )}
              <span className="relative z-10">{f.label}</span>
            </button>
          );
        })}
      </div>

      {/* Table Body */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 size={24} className="animate-spin text-blue-600" />
          <p className="text-xs font-bold">Chargement des techniciens (KYN)...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-14 text-center px-6">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Users size={22} />
          </div>
          <p className="text-sm font-extrabold text-slate-700">Aucun technicien trouvé</p>
          <p className="text-xs font-medium text-slate-500 mt-1">
            Essayez un autre filtre ou réimportez les fichiers sources de {period} pour alimenter les KYN.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto custom-scrollbar max-h-[580px]">
          <table className="w-full text-sm text-left border-collapse min-w-[820px]">
            <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-md border-b border-slate-200/90">
              <tr className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5 w-36">Code</th>
                <th className="py-3.5 px-5">Technicien</th>
                {isGlobal && <th className="py-3.5 px-4">Partenaire</th>}
                <th className="py-3.5 px-4 text-center w-32">État Actuel</th>
                <th className="py-3.5 px-4 text-right w-28">Vol. RACC</th>
                <th className="py-3.5 px-4 text-right w-24">Vol. SAV</th>
                <th className="py-3.5 px-4 text-right w-28">Bonus RACC</th>
                <th className="py-3.5 px-4 text-right w-28">Bonus SAV</th>
                <th className="py-3.5 px-5 text-right w-36">Bonus Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/90">
              {filtered.map((tech) => {
                const isActif = tech.etat?.toLowerCase() === "actif";
                const isInactif = tech.etat?.toLowerCase() === "inactif";
                const totalBg =
                  !tech.hasActivity
                    ? "bg-slate-50/50 text-slate-400"
                    : tech.bonusTotal > 0.00001
                    ? "bg-emerald-50/85 text-emerald-700 group-hover:bg-emerald-100/90"
                    : tech.bonusTotal < -0.00001
                    ? "bg-rose-50/85 text-rose-700 group-hover:bg-rose-100/90"
                    : "bg-slate-50/60 text-slate-600";

                return (
                  <tr
                    key={`${tech.partenaire}-${tech.kyn}`}
                    onClick={() => {
                      setSelectedKyn(tech);
                      setDrawerTab(tech.rdvVolume === 0 && tech.savVolume > 0 ? "SAV" : "RACC");
                    }}
                    className="row-morph group cursor-pointer"
                  >
                    {/* CODE KYN */}
                    <td className="py-3 px-5">
                      <span className="kyn-chip inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50/90 border border-blue-200/80 text-blue-700 font-mono font-extrabold text-xs group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600">
                        <Hash size={11} className="opacity-70" />
                        {tech.kyn}
                      </span>
                    </td>

                    {/* TECHNICIEN */}
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "icon-morph w-8 h-8 rounded-xl text-[11px] font-extrabold flex items-center justify-center border shrink-0",
                            tech.hasActivity
                              ? "bg-gradient-to-br from-slate-100 to-blue-50 text-slate-700 border-slate-200/90 group-hover:from-blue-600 group-hover:to-indigo-600 group-hover:text-white group-hover:border-blue-600"
                              : "bg-slate-50 text-slate-400 border-slate-200/70"
                          )}
                        >
                          {getInitials(tech.nom, tech.kyn)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-xs truncate group-hover:text-blue-700 transition-colors">
                            {tech.nom || tech.kyn}
                          </p>
                          {!tech.hasActivity && (
                            <p className="text-[10px] font-semibold text-slate-400">
                              Aucune intervention importée ce mois
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* PARTENAIRE (in GLOBAL view) */}
                    {isGlobal && (
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
                          <Building2 size={12} className="text-slate-400 shrink-0" />
                          <span className="truncate max-w-[160px]">{tech.partenaire}</span>
                        </span>
                      </td>
                    )}

                    {/* ÉTAT ACTUEL */}
                    <td className="py-3 px-4 text-center">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border transition-transform group-hover:scale-105",
                          isActif
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200/90"
                            : isInactif
                            ? "bg-rose-50 text-rose-700 border-rose-200/90"
                            : "bg-slate-100 text-slate-500 border-slate-200"
                        )}
                      >
                        {isActif ? (
                          <UserCheck size={11} />
                        ) : isInactif ? (
                          <UserX size={11} />
                        ) : null}
                        {tech.etat || "—"}
                      </span>
                    </td>

                    {/* VOL. RACC */}
                    <td className="py-3 px-4 text-right font-mono text-xs font-bold text-slate-700 tabular-nums">
                      {tech.rdvVolume > 0 ? tech.rdvVolume.toLocaleString("fr-FR") : "—"}
                    </td>

                    {/* VOL. SAV */}
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-500 tabular-nums">
                      {tech.savVolume > 0 ? tech.savVolume.toLocaleString("fr-FR") : "—"}
                    </td>

                    {/* BONUS RACC */}
                    <td
                      className={cn(
                        "py-3 px-4 text-right font-mono text-xs font-bold tabular-nums",
                        !tech.hasActivity
                          ? "text-slate-300"
                          : tech.bonusRacc > 0.00001
                          ? "text-emerald-700"
                          : tech.bonusRacc < -0.00001
                          ? "text-rose-700"
                          : "text-slate-500"
                      )}
                    >
                      {tech.hasActivity ? formatSignedPct(tech.bonusRacc) : "—"}
                    </td>

                    {/* BONUS SAV */}
                    <td
                      className={cn(
                        "py-3 px-4 text-right font-mono text-xs font-bold tabular-nums",
                        !tech.hasActivity
                          ? "text-slate-300"
                          : tech.bonusSav > 0.00001
                          ? "text-emerald-700"
                          : tech.bonusSav < -0.00001
                          ? "text-rose-700"
                          : "text-slate-500"
                      )}
                    >
                      {tech.hasActivity ? formatSignedPct(tech.bonusSav) : "—"}
                    </td>

                    {/* BONUS TOTAL (Full-cell semantic highlight like reference) */}
                    <td className={cn("py-3 px-5 text-right font-mono text-xs font-extrabold tabular-nums transition-colors", totalBg)}>
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <span>{tech.hasActivity ? formatSignedPct(tech.bonusTotal) : "—"}</span>
                        <ChevronRight
                          size={13}
                          className="opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200"
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* SLIDE-OVER KYN KPI INSPECTOR DRAWER */}
      <AnimatePresence>
        {selectedKyn && (
          <div className="fixed inset-0 z-[110] flex justify-end" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedKyn(null)}
              className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="p-6 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/35 text-blue-200 flex items-center justify-center font-mono font-extrabold text-sm">
                      {getInitials(selectedKyn.nom, selectedKyn.kyn)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-blue-500/25 border border-blue-400/40 text-blue-200 font-mono text-xs font-extrabold">
                          {selectedKyn.kyn}
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                            selectedKyn.etat?.toLowerCase() === "actif"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                              : "bg-rose-500/20 text-rose-300 border border-rose-400/30"
                          )}
                        >
                          {selectedKyn.etat || "—"}
                        </span>
                      </div>
                      <h4 className="text-lg font-extrabold tracking-tight mt-1">
                        {selectedKyn.nom || selectedKyn.kyn}
                      </h4>
                      <p className="text-xs text-slate-300 font-medium">
                        {selectedKyn.partenaire} · Période {period}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedKyn(null)}
                    className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* 3 Mini KPIs */}
                <div className="grid grid-cols-3 gap-2.5 mt-5">
                  <div className="p-3 rounded-xl bg-white/8 border border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1">
                      <Network size={11} className="text-blue-400" /> RACC
                    </p>
                    <p className="text-base font-extrabold font-mono mt-1 tabular-nums">
                      <AnimatedNumber value={selectedKyn.bonusRacc * 100} signed suffix="%" />
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/8 border border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1">
                      <Cpu size={11} className="text-teal-400" /> SAV
                    </p>
                    <p className="text-base font-extrabold font-mono mt-1 tabular-nums">
                      <AnimatedNumber value={selectedKyn.bonusSav * 100} signed suffix="%" />
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/12 border border-white/15">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1">
                      <TrendingUp size={11} className="text-emerald-400" /> Total
                    </p>
                    <p
                      className={cn(
                        "text-base font-extrabold font-mono mt-1 tabular-nums",
                        selectedKyn.bonusTotal > 0
                          ? "text-emerald-300"
                          : selectedKyn.bonusTotal < 0
                          ? "text-rose-300"
                          : "text-white"
                      )}
                    >
                      <AnimatedNumber value={selectedKyn.bonusTotal * 100} signed suffix="%" />
                    </p>
                  </div>
                </div>
              </div>

              {/* Drawer Tabs */}
              <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div className="flex p-1 bg-white rounded-xl border border-slate-200">
                  {(["RACC", "SAV"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setDrawerTab(tab)}
                      className={cn(
                        "relative px-4 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer",
                        drawerTab === tab ? "text-white" : "text-slate-600 hover:text-slate-900"
                      )}
                    >
                      {drawerTab === tab && (
                        <motion.span
                          layoutId="kynDrawerTab"
                          transition={{ type: "spring", stiffness: 450, damping: 32 }}
                          className={cn(
                            "absolute inset-0 rounded-lg",
                            tab === "RACC" ? "bg-blue-600" : "bg-teal-600"
                          )}
                        />
                      )}
                      <span className="relative z-10">
                        {tab === "RACC" ? "Indicateurs RACC (19)" : "Indicateurs SAV (7)"}
                      </span>
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-mono font-bold text-slate-500">
                  {selectedKyn.rdvVolume} RDV · {selectedKyn.savVolume} SAV
                </span>
              </div>

              {/* Drawer Indicators List */}
              <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
                {!selectedKyn.hasActivity || !selectedKyn.report ? (
                  <div className="py-16 text-center">
                    <Sparkles size={28} className="text-slate-300 mx-auto mb-3" />
                    <p className="text-sm font-extrabold text-slate-700">Aucune donnée KPI pour ce mois</p>
                    <p className="text-xs font-medium text-slate-500 mt-1">
                      Ce technicien est rattaché à {selectedKyn.partenaire} dans Kyntus mais n&apos;a pas d&apos;intervention enregistrée sur {period}.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-400">
                        <th className="py-2.5 px-3 text-left">Indicateur</th>
                        <th className="py-2.5 px-2 text-right">Num</th>
                        <th className="py-2.5 px-2 text-right">Dénum</th>
                        <th className="py-2.5 px-2 text-right">Résultat</th>
                        <th className="py-2.5 px-3 text-right">Bonus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(drawerTab === "RACC" ? RACC_INDICATORS : SAV_INDICATORS).map((ind) => {
                        const stat = extractIndicatorFromReport(selectedKyn.report, ind.id);
                        const denum = Number(stat?.denum || 0);
                        const num = Number(stat?.num || 0);
                        const res = Number(stat?.resultat || 0);
                        const bObj = selectedKyn.bonuses?.[ind.id];
                        const bVal = Number(bObj?.bonusCalcule ?? bObj?.bonus_calcule ?? 0);

                        return (
                          <tr key={ind.id} className="row-morph">
                            <td className="py-2.5 px-3 font-bold text-slate-800">{ind.label}</td>
                            <td className="py-2.5 px-2 text-right font-mono text-slate-600 tabular-nums">
                              {denum > 0 ? (ind.isRaw ? "90e" : num.toLocaleString("fr-FR")) : "—"}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono text-slate-500 tabular-nums">
                              {denum > 0 ? denum.toLocaleString("fr-FR") : "—"}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-800 tabular-nums">
                              {denum > 0 ? (ind.isRaw ? res.toFixed(2) : `${(res * 100).toFixed(2)}%`) : "—"}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {denum > 0 ? (
                                <span
                                  className={cn(
                                    "inline-flex px-2 py-0.5 rounded-md font-mono font-extrabold tabular-nums border",
                                    bVal > 0.00001
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : bVal < -0.00001
                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                      : "bg-slate-50 text-slate-500 border-slate-200"
                                  )}
                                >
                                  {formatSignedPct(bVal)}
                                </span>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}

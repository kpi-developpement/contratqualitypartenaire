"use client";

import React, { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Globe2,
  Building2,
  Search,
  ArrowUpDown,
  LayoutGrid,
  ListOrdered,
  Network,
  Cpu,
  ArrowUpRight,
  UserX,
  Trophy,
  Download,
  FileSpreadsheet,
  X,
  TrendingUp,
  Users,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ReportResponse } from "@/types";

interface PartnerOverviewProps {
  period: string;
  allReports: ReportResponse[];
  overviewBonuses: Record<string, { racc: number; sav: number; total: number }>;
  onPartnerSelect: (partner: string) => void;
  onOpenExportModal: () => void;
}

interface EnrichedPartner {
  partner: string;
  racc: number;
  sav: number;
  total: number;
  rdvVolume: number;
  savVolume: number;
}

const formatSignedPct = (val: number) => {
  const pct = val * 100;
  return `${pct > 0 ? "+" : ""}${pct.toFixed(2)}%`;
};

const handleSpotlightMove = (e: React.MouseEvent<HTMLElement>) => {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
};

const PartnerCard = React.memo(
  ({
    item,
    rank,
    index,
    onClick,
  }: {
    item: EnrichedPartner;
    rank: number;
    index: number;
    onClick: () => void;
  }) => {
    const isUnknown = item.partner === "INCONNU";
    const isTop3 = !isUnknown && rank <= 3;

    const topAccentBar = isUnknown
      ? "bg-amber-400"
      : item.total > 0
      ? "bg-emerald-500"
      : item.total < 0
      ? "bg-rose-500"
      : "bg-slate-300";

    const rankBadgeStyle =
      rank === 1
        ? "bg-amber-50 text-amber-800 border-amber-200/90 shadow-[0_2px_8px_-2px_rgba(245,158,11,0.25)]"
        : rank === 2
        ? "bg-slate-100 text-slate-700 border-slate-300/80"
        : rank === 3
        ? "bg-orange-50 text-orange-800 border-orange-200/90"
        : "bg-slate-50 text-slate-500 border-slate-200/80";

    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.28,
          delay: Math.min(index * 0.018, 0.28),
          ease: [0.22, 1, 0.36, 1],
        }}
        whileHover={{ y: -5, scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
        onClick={onClick}
        onMouseMove={handleSpotlightMove}
        className={cn(
          "spotlight-card group relative flex flex-col justify-between rounded-2xl p-5 cursor-pointer transition-colors duration-200 bg-white/88 backdrop-blur-md border transform-gpu",
          isUnknown
            ? "border-amber-200/90 hover:border-amber-400 shadow-[0_2px_10px_-4px_rgba(245,158,11,0.14)] hover:shadow-[0_18px_38px_-12px_rgba(245,158,11,0.26)]"
            : "border-slate-200/85 hover:border-blue-400/90 shadow-[0_2px_8px_-4px_rgba(15,23,42,0.05)] hover:shadow-[0_20px_42px_-14px_rgba(37,99,235,0.18)]"
        )}
      >
        {/* Top status indicator bar */}
        <div className={cn("absolute inset-x-0 top-0 h-[3px] transition-all duration-300 group-hover:h-[4px]", topAccentBar)} />

        {/* Top Row : Icon + Name + Total */}
        <div className="flex items-start justify-between gap-3 relative z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex items-center justify-center rounded-xl w-10 h-10 shrink-0 border transition-all duration-300 transform-gpu group-hover:scale-110 group-hover:-rotate-3",
                isUnknown
                  ? "bg-amber-50 text-amber-700 border-amber-200/80 group-hover:bg-amber-500 group-hover:text-white group-hover:border-amber-500"
                  : "bg-slate-50 text-slate-700 border-slate-200/80 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 group-hover:shadow-sm"
              )}
            >
              {isUnknown ? <UserX size={18} /> : <Building2 size={18} />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {!isUnknown ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border font-mono tabular-nums",
                      rankBadgeStyle
                    )}
                  >
                    {isTop3 && <Trophy size={9} />}#{rank}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 uppercase tracking-wide">
                    Non rattaché
                  </span>
                )}
              </div>
              <h3
                className="font-extrabold text-[14px] text-slate-900 truncate mt-1 tracking-tight group-hover:text-blue-700 transition-colors"
                title={item.partner}
              >
                {item.partner}
              </h3>
            </div>
          </div>

          <div
            className={cn(
              "px-2.5 py-1 rounded-lg text-xs font-bold border font-mono tabular-nums shrink-0 transition-transform duration-200 group-hover:scale-105",
              item.total > 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200/90"
                : item.total < 0
                ? "bg-rose-50 text-rose-700 border-rose-200/90"
                : "bg-slate-50 text-slate-600 border-slate-200"
            )}
          >
            {formatSignedPct(item.total)}
          </div>
        </div>

        {/* Middle : RACC & SAV Split */}
        <div className="grid grid-cols-2 gap-2 my-4 relative z-10">
          <div className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-100 group-hover:bg-white group-hover:border-blue-100 transition-all duration-200">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Network size={11} className="text-blue-600" />
              <span>RACC</span>
            </div>
            <p
              className={cn(
                "text-sm font-bold font-mono tabular-nums mt-1",
                item.racc > 0 ? "text-emerald-700" : item.racc < 0 ? "text-rose-700" : "text-slate-600"
              )}
            >
              {formatSignedPct(item.racc)}
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-100 group-hover:bg-white group-hover:border-sky-100 transition-all duration-200">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Cpu size={11} className="text-sky-600" />
              <span>SAV</span>
            </div>
            <p
              className={cn(
                "text-sm font-bold font-mono tabular-nums mt-1",
                item.sav > 0 ? "text-emerald-700" : item.sav < 0 ? "text-rose-700" : "text-slate-600"
              )}
            >
              {formatSignedPct(item.sav)}
            </p>
          </div>
        </div>

        {/* Footer : Volumes & CTA */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-[11px] relative z-10">
          <div className="flex items-center gap-1.5 text-slate-500 font-semibold font-mono tabular-nums">
            <span>{item.rdvVolume.toLocaleString("fr-FR")} RDV</span>
            {item.savVolume > 0 && (
              <>
                <span className="text-slate-300">·</span>
                <span>{item.savVolume.toLocaleString("fr-FR")} SAV</span>
              </>
            )}
          </div>
          <span className="inline-flex items-center gap-0.5 font-bold text-slate-500 group-hover:text-blue-600 transition-colors">
            Explorer
            <ArrowUpRight
              size={13}
              className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200"
            />
          </span>
        </div>
      </motion.div>
    );
  }
);
PartnerCard.displayName = "PartnerCard";

export default function PartnerOverview({
  period,
  allReports,
  overviewBonuses,
  onPartnerSelect,
  onOpenExportModal,
}: PartnerOverviewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "positive" | "negative" | "known">("all");
  const [sortBy, setSortBy] = useState<"total-desc" | "racc-desc" | "sav-desc" | "vol-desc" | "alpha">("total-desc");
  const [displayMode, setDisplayMode] = useState<"grid" | "table">("grid");

  const reportsMap = useMemo(() => {
    const map: Record<string, ReportResponse> = {};
    for (const r of allReports) {
      map[r.partenaire || "GLOBAL"] = r;
    }
    return map;
  }, [allReports]);

  const globalData = overviewBonuses["GLOBAL"] || { racc: 0, sav: 0, total: 0 };
  const globalReport = reportsMap["GLOBAL"];
  const globalRdvVolume = Number(globalReport?.tnh?.denum || 0);
  const globalSavVolume = Number((globalReport?.sav_perf || globalReport?.savPerf)?.denum || 0);

  const enrichedPartners = useMemo<EnrichedPartner[]>(() => {
    const entries = Object.entries(overviewBonuses).filter(([partner]) => partner !== "GLOBAL");
    return entries.map(([partner, sums]) => {
      const rep = reportsMap[partner];
      const rdvVolume = Number(rep?.tnh?.denum || 0);
      const savVolume = Number((rep?.sav_perf || rep?.savPerf)?.denum || 0);
      return {
        partner,
        racc: sums.racc || 0,
        sav: sums.sav || 0,
        total: sums.total || 0,
        rdvVolume,
        savVolume,
      };
    });
  }, [overviewBonuses, reportsMap]);

  const rankMap = useMemo(() => {
    const sorted = [...enrichedPartners]
      .filter((p) => p.partner !== "INCONNU")
      .sort((a, b) => b.total - a.total || b.rdvVolume - a.rdvVolume);
    const map: Record<string, number> = {};
    sorted.forEach((item, idx) => {
      map[item.partner] = idx + 1;
    });
    return map;
  }, [enrichedPartners]);

  const filteredPartners = useMemo(() => {
    return enrichedPartners
      .filter((item) => {
        if (searchTerm && !item.partner.toLowerCase().includes(searchTerm.toLowerCase())) {
          return false;
        }
        if (filterStatus === "positive" && item.total <= 0) return false;
        if (filterStatus === "negative" && item.total >= 0) return false;
        if (filterStatus === "known" && item.partner === "INCONNU") return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "alpha") return a.partner.localeCompare(b.partner);
        if (sortBy === "total-desc") return b.total - a.total || b.rdvVolume - a.rdvVolume;
        if (sortBy === "racc-desc") return b.racc - a.racc;
        if (sortBy === "sav-desc") return b.sav - a.sav;
        if (sortBy === "vol-desc") return b.rdvVolume - a.rdvVolume;
        return 0;
      });
  }, [enrichedPartners, searchTerm, filterStatus, sortBy]);

  const distribution = useMemo(() => {
    const known = enrichedPartners.filter((p) => p.partner !== "INCONNU");
    const pos = known.filter((p) => p.total > 0).length;
    const neg = known.filter((p) => p.total < 0).length;
    const neu = known.length - pos - neg;
    const total = known.length || 1;
    return {
      knownCount: known.length,
      pos,
      neg,
      neu,
      posPct: (pos / total) * 100,
      negPct: (neg / total) * 100,
      neuPct: (neu / total) * 100,
    };
  }, [enrichedPartners]);

  const handleExportCsv = () => {
    const header = ["Rang", "Partenaire", "Volume RDV RACC", "Volume SAV", "Bonus RACC (%)", "Bonus SAV (%)", "Bonus Global (%)"];
    const rows = [
      [
        "-",
        "GLOBAL",
        String(globalRdvVolume),
        String(globalSavVolume),
        (globalData.racc * 100).toFixed(2),
        (globalData.sav * 100).toFixed(2),
        (globalData.total * 100).toFixed(2),
      ],
      ...filteredPartners.map((p) => [
        p.partner === "INCONNU" ? "-" : String(rankMap[p.partner] || "-"),
        `"${p.partner.replace(/"/g, '""')}"`,
        String(p.rdvVolume),
        String(p.savVolume),
        (p.racc * 100).toFixed(2),
        (p.sav * 100).toFixed(2),
        (p.total * 100).toFixed(2),
      ]),
    ];

    const csvContent = "\uFEFF" + [header.join(";"), ...rows.map((r) => r.join(";"))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ContratQualite_Synthese_${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* EXECUTIVE SYNTHESIS PANEL */}
      <section
        onMouseMove={handleSpotlightMove}
        className="surface-card spotlight-card rounded-3xl overflow-hidden hover:border-blue-300/90"
      >
        <div
          onClick={() => onPartnerSelect("GLOBAL")}
          className="p-6 md:p-7 cursor-pointer group relative z-10"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start sm:items-center gap-4">
              <div className="p-3.5 rounded-2xl bg-slate-900 text-white shadow-md group-hover:bg-blue-600 group-hover:scale-105 group-hover:-rotate-3 transition-all duration-300 shrink-0">
                <Globe2 size={26} strokeWidth={1.9} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 font-mono font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                    {period}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100/90 text-slate-600 tabular-nums">
                    <Users size={12} className="text-slate-400" /> {distribution.knownCount} partenaires actifs
                  </span>
                  {globalRdvVolume > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100/90 text-slate-600 font-mono tabular-nums">
                      <Layers size={12} className="text-slate-400" /> {globalRdvVolume.toLocaleString("fr-FR")} RDV
                    </span>
                  )}
                </div>
                <h2 className="text-2xl md:text-[26px] font-extrabold text-slate-950 tracking-tight mt-1.5 group-hover:text-blue-700 transition-colors">
                  Synthèse Globale Consolidée
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2.5 self-start lg:self-center">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenExportModal();
                }}
                className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.97] text-white text-xs font-bold shadow-[0_8px_20px_-6px_rgba(16,185,129,0.45)] transition-all cursor-pointer"
              >
                <FileSpreadsheet size={15} />
                <span>Exporter Excel (.xlsx)</span>
              </button>
              <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900 transition-all shadow-2xs">
                <span>Matrice globale</span>
                <ArrowUpRight
                  size={15}
                  className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                />
              </span>
            </div>
          </div>

          {/* 3 Primary KPI Tiles */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100">
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ type: "spring", stiffness: 400, damping: 28 }}
              className="flex items-center justify-between p-5 rounded-2xl bg-white/90 border border-slate-200/75 hover:border-blue-300 hover:shadow-md transition-all"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <Network size={14} className="text-blue-600" />
                  <span>Solde RACC</span>
                </div>
                <p className="text-[11px] font-medium text-slate-400 mt-1">Rang 1, Rang 2 &amp; 7 KPI RACC</p>
              </div>
              <span
                className={cn(
                  "text-2xl md:text-[28px] font-extrabold font-mono tabular-nums tracking-tight",
                  globalData.racc > 0 ? "text-emerald-700" : globalData.racc < 0 ? "text-rose-700" : "text-slate-700"
                )}
              >
                {formatSignedPct(globalData.racc)}
              </span>
            </motion.div>

            <motion.div
              whileHover={{ y: -3 }}
              transition={{ type: "spring", stiffness: 400, damping: 28 }}
              className="flex items-center justify-between p-5 rounded-2xl bg-white/90 border border-slate-200/75 hover:border-sky-300 hover:shadow-md transition-all"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <Cpu size={14} className="text-sky-600" />
                  <span>Solde SAV</span>
                </div>
                <p className="text-[11px] font-medium text-slate-400 mt-1">Perf, Sécu, Audit, REE, CCR, TNH</p>
              </div>
              <span
                className={cn(
                  "text-2xl md:text-[28px] font-extrabold font-mono tabular-nums tracking-tight",
                  globalData.sav > 0 ? "text-emerald-700" : globalData.sav < 0 ? "text-rose-700" : "text-slate-700"
                )}
              >
                {formatSignedPct(globalData.sav)}
              </span>
            </motion.div>

            <motion.div
              whileHover={{ y: -3 }}
              transition={{ type: "spring", stiffness: 400, damping: 28 }}
              className="flex items-center justify-between p-5 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-[0_12px_28px_-10px_rgba(15,23,42,0.35)]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  <TrendingUp size={14} className="text-emerald-400" />
                  <span>Solde Cumulé Global</span>
                </div>
                <p className="text-[11px] font-medium text-slate-400 mt-1">
                  {distribution.pos}/{distribution.knownCount} partenaires en bonus positif
                </p>
              </div>
              <span
                className={cn(
                  "text-2xl md:text-[28px] font-extrabold font-mono tabular-nums tracking-tight",
                  globalData.total > 0
                    ? "text-emerald-400"
                    : globalData.total < 0
                    ? "text-rose-400"
                    : "text-slate-200"
                )}
              >
                {formatSignedPct(globalData.total)}
              </span>
            </motion.div>
          </div>
        </div>

        {/* Partner Distribution Bar */}
        {distribution.knownCount > 0 && (
          <div className="px-6 md:px-7 py-3.5 bg-slate-50/80 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
            <div className="flex items-center gap-4 text-[11px] font-bold">
              <span className="text-slate-500 uppercase tracking-wider">Répartition</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700 tabular-nums">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {distribution.pos} Bonus
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-700 tabular-nums">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                {distribution.neg} Malus
              </span>
              {distribution.neu > 0 && (
                <span className="inline-flex items-center gap-1.5 text-slate-500 tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-slate-300" />
                  {distribution.neu} Neutre
                </span>
              )}
            </div>
            <div className="flex-1 max-w-md h-2 rounded-full bg-slate-200/80 overflow-hidden flex">
              {distribution.posPct > 0 && (
                <div className="bg-emerald-500 h-full transition-all duration-700 progress-shimmer" style={{ width: `${distribution.posPct}%` }} />
              )}
              {distribution.neuPct > 0 && (
                <div className="bg-slate-300 h-full transition-all duration-700" style={{ width: `${distribution.neuPct}%` }} />
              )}
              {distribution.negPct > 0 && (
                <div className="bg-rose-500 h-full transition-all duration-700" style={{ width: `${distribution.negPct}%` }} />
              )}
            </div>
          </div>
        )}
      </section>

      {/* TOOLBAR : SEARCH, FILTERS, SORT, EXPORT */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 p-3 bg-white/90 backdrop-blur-xl rounded-2xl border border-slate-200/90 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)] sticky top-[76px] z-30">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Rechercher un partenaire..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-9 py-2 bg-slate-50/90 border border-slate-200/80 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:ring-3 focus:ring-blue-500/10 transition-all outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Animated Sliding Filter Pills */}
          <div className="flex items-center p-1 bg-slate-100/90 rounded-xl border border-slate-200/60 overflow-x-auto">
            {[
              { id: "all", label: `Tous (${enrichedPartners.length})` },
              { id: "positive", label: "Bonus +" },
              { id: "negative", label: "Malus -" },
              { id: "known", label: "Hors Inconnu" },
            ].map((f) => {
              const active = filterStatus === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterStatus(f.id as any)}
                  className={cn(
                    "relative px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                    active ? "text-slate-900" : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="partnerFilterPill"
                      transition={{ type: "spring", stiffness: 450, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-lg shadow-2xs"
                    />
                  )}
                  <span className="relative z-10">{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
          <div className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100/80 px-3 py-2 rounded-xl border border-slate-200/80 transition-colors">
            <ArrowUpDown size={13} className="text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-slate-700 text-xs font-bold outline-none cursor-pointer"
            >
              <option value="total-desc">Tri : Solde Global</option>
              <option value="racc-desc">Tri : Meilleur RACC</option>
              <option value="sav-desc">Tri : Meilleur SAV</option>
              <option value="vol-desc">Tri : Volume RDV</option>
              <option value="alpha">Tri : Alphabétique (A-Z)</option>
            </select>
          </div>

          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => setDisplayMode("grid")}
              className={cn(
                "p-1.5 rounded-lg transition-all cursor-pointer",
                displayMode === "grid" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-400 hover:text-slate-700"
              )}
              title="Vue Cartes"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode("table")}
              className={cn(
                "p-1.5 rounded-lg transition-all cursor-pointer",
                displayMode === "table" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-400 hover:text-slate-700"
              )}
              title="Vue Classement"
            >
              <ListOrdered size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 active:scale-[0.97] border border-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
            title="Télécharger la synthèse rapide en CSV"
          >
            <Download size={13} />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            className="btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 active:scale-[0.97] text-white text-xs font-bold transition-all shadow-2xs cursor-pointer"
            title="Exporter tous les indicateurs (Num, Dénum, Résultat, Bonus, Malus) en Excel"
          >
            <FileSpreadsheet size={14} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* CONTENT : GRID OR RANKING TABLE */}
      {filteredPartners.length === 0 ? (
        <div className="py-16 flex flex-col items-center justify-center text-center surface-card rounded-3xl border-dashed border-slate-300">
          <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center mb-3.5 border border-slate-200/70">
            <LayoutGrid size={24} className="text-slate-400" />
          </div>
          <h3 className="font-extrabold text-base text-slate-800">Aucun partenaire trouvé</h3>
          <p className="text-slate-500 font-medium mt-1 text-xs">
            Modifiez vos critères de recherche ou de filtrage.
          </p>
        </div>
      ) : displayMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredPartners.map((item, idx) => (
            <PartnerCard
              key={item.partner}
              item={item}
              index={idx}
              rank={rankMap[item.partner] || 999}
              onClick={() => onPartnerSelect(item.partner)}
            />
          ))}
        </div>
      ) : (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5 w-20 text-center">Rang</th>
                  <th className="py-3.5 px-5">Entreprise Partenaire</th>
                  <th className="py-3.5 px-5 text-right">Vol. RDV RACC</th>
                  <th className="py-3.5 px-5 text-right">Vol. SAV</th>
                  <th className="py-3.5 px-5 text-right">Solde RACC</th>
                  <th className="py-3.5 px-5 text-right">Solde SAV</th>
                  <th className="py-3.5 px-5 text-right">Solde Cumulé</th>
                  <th className="py-3.5 px-5 w-24 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPartners.map((item) => {
                  const isUnknown = item.partner === "INCONNU";
                  const rnk = rankMap[item.partner];
                  return (
                    <tr
                      key={item.partner}
                      onClick={() => onPartnerSelect(item.partner)}
                      className="hover:bg-blue-50/50 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-5 text-center font-bold font-mono text-xs text-slate-500 tabular-nums">
                        {isUnknown ? "—" : `#${rnk}`}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={cn(
                              "w-8 h-8 rounded-lg flex items-center justify-center border transition-all group-hover:scale-105",
                              isUnknown
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-slate-50 text-slate-600 border-slate-200 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600"
                            )}
                          >
                            {isUnknown ? <UserX size={14} /> : <Building2 size={14} />}
                          </div>
                          <span className="font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                            {item.partner}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right font-semibold font-mono text-xs text-slate-600 tabular-nums">
                        {item.rdvVolume.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-3.5 px-5 text-right font-semibold font-mono text-xs text-slate-500 tabular-nums">
                        {item.savVolume > 0 ? item.savVolume.toLocaleString("fr-FR") : "—"}
                      </td>
                      <td
                        className={cn(
                          "py-3.5 px-5 text-right font-bold font-mono text-xs tabular-nums",
                          item.racc > 0 ? "text-emerald-700" : item.racc < 0 ? "text-rose-700" : "text-slate-500"
                        )}
                      >
                        {formatSignedPct(item.racc)}
                      </td>
                      <td
                        className={cn(
                          "py-3.5 px-5 text-right font-bold font-mono text-xs tabular-nums",
                          item.sav > 0 ? "text-emerald-700" : item.sav < 0 ? "text-rose-700" : "text-slate-500"
                        )}
                      >
                        {formatSignedPct(item.sav)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <span
                          className={cn(
                            "inline-flex items-center justify-end px-2.5 py-1 rounded-lg text-xs font-bold font-mono border tabular-nums min-w-[78px] group-hover:scale-105 transition-transform",
                            item.total > 0
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : item.total < 0
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-slate-50 text-slate-600 border-slate-200"
                          )}
                        >
                          {formatSignedPct(item.total)}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 group-hover:text-blue-700 transition-colors">
                          Ouvrir <ArrowUpRight size={13} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

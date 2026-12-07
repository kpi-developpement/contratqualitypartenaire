"use client";

import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
  UserCheck,
  Trophy,
  Download,
  FileSpreadsheet,
  X,
  TrendingUp,
  Users,
  Layers,
  Hash,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ReportResponse } from "@/types";
import { PartnerKynsSummary } from "@/services/api";
import AnimatedNumber from "@/components/animations/AnimatedNumber";

interface PartnerOverviewProps {
  period: string;
  allReports: ReportResponse[];
  overviewBonuses: Record<string, { racc: number; sav: number; total: number }>;
  partnerKynsMap: Record<string, PartnerKynsSummary>;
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
  kynSummary?: PartnerKynsSummary;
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
    onInspectKyns,
  }: {
    item: EnrichedPartner;
    rank: number;
    index: number;
    onClick: () => void;
    onInspectKyns: (partner: string) => void;
  }) => {
    const isUnknown = item.partner === "INCONNU";
    const isTop3 = !isUnknown && rank <= 3;
    const kyns = item.kynSummary?.kyns || [];
    const kynCount = item.kynSummary?.count || 0;

    const topAccentBar = isUnknown
      ? "bg-gradient-to-r from-amber-400 to-orange-500"
      : item.total > 0
      ? "bg-gradient-to-r from-emerald-500 to-teal-500"
      : item.total < 0
      ? "bg-gradient-to-r from-rose-500 to-pink-500"
      : "bg-gradient-to-r from-slate-300 to-slate-400";

    const rankBadgeStyle =
      rank === 1
        ? "bg-amber-50 text-amber-800 border-amber-300/90 shadow-[0_2px_10px_-2px_rgba(245,158,11,0.3)]"
        : rank === 2
        ? "bg-slate-100 text-slate-700 border-slate-300/80"
        : rank === 3
        ? "bg-orange-50 text-orange-800 border-orange-200/90"
        : "bg-slate-50 text-slate-500 border-slate-200/80";

    return (
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.3,
          delay: Math.min(index * 0.018, 0.28),
          ease: [0.22, 1, 0.36, 1],
        }}
        whileHover={{ y: -6, scale: 1.015 }}
        whileTap={{ scale: 0.985 }}
        onClick={onClick}
        onMouseMove={handleSpotlightMove}
        className={cn(
          "spotlight-card group relative flex flex-col justify-between rounded-2xl hover:rounded-3xl p-5 cursor-pointer bg-white/88 backdrop-blur-xl border transform-gpu",
          isUnknown
            ? "border-amber-200/90 hover:border-amber-400 shadow-[0_4px_14px_-6px_rgba(245,158,11,0.16)] hover:shadow-[0_22px_46px_-14px_rgba(245,158,11,0.3)]"
            : "border-slate-200/85 hover:border-blue-400/95 shadow-[0_4px_14px_-6px_rgba(15,23,42,0.06)] hover:shadow-[0_24px_48px_-14px_rgba(37,99,235,0.24)]"
        )}
      >
        {/* Top chromatic status bar */}
        <div className={cn("absolute inset-x-0 top-0 h-[3px] transition-all duration-300 group-hover:h-[5px]", topAccentBar)} />

        {/* Top Row : Icon + Name + Total */}
        <div className="flex items-start justify-between gap-3 relative z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "icon-morph flex items-center justify-center rounded-xl w-10 h-10 shrink-0 border",
                isUnknown
                  ? "bg-amber-50 text-amber-700 border-amber-200/80 group-hover:bg-amber-500 group-hover:text-white group-hover:border-amber-500"
                  : "bg-gradient-to-br from-slate-50 to-blue-50/70 text-slate-700 border-slate-200/80 group-hover:from-blue-600 group-hover:to-indigo-600 group-hover:text-white group-hover:border-blue-600 group-hover:shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)]"
              )}
            >
              {isUnknown ? <UserX size={18} /> : <Building2 size={18} />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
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
                {kynCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectKyns(item.partner);
                    }}
                    className="kyn-chip inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold font-mono bg-blue-50 text-blue-700 border border-blue-200/80 hover:bg-blue-600 hover:text-white hover:border-blue-600 cursor-pointer"
                    title="Voir tous les KYN de ce partenaire"
                  >
                    <Users size={9} />
                    {kynCount} KYN
                  </button>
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
              "px-2.5 py-1 rounded-lg group-hover:rounded-full text-xs font-extrabold border font-mono tabular-nums shrink-0 transition-all duration-300 group-hover:scale-105",
              item.total > 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200/90 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600"
                : item.total < 0
                ? "bg-rose-50 text-rose-700 border-rose-200/90 group-hover:bg-rose-600 group-hover:text-white group-hover:border-rose-600"
                : "bg-slate-50 text-slate-600 border-slate-200"
            )}
          >
            {formatSignedPct(item.total)}
          </div>
        </div>

        {/* Middle : RACC & SAV Split */}
        <div className="grid grid-cols-2 gap-2 my-3.5 relative z-10">
          <div className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-100 group-hover:bg-white group-hover:border-blue-200/80 group-hover:shadow-2xs transition-all duration-200">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Network size={11} className="text-blue-600" />
              <span>RACC</span>
            </div>
            <p
              className={cn(
                "text-sm font-extrabold font-mono tabular-nums mt-1",
                item.racc > 0 ? "text-emerald-700" : item.racc < 0 ? "text-rose-700" : "text-slate-600"
              )}
            >
              {formatSignedPct(item.racc)}
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-100 group-hover:bg-white group-hover:border-teal-200/80 group-hover:shadow-2xs transition-all duration-200">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Cpu size={11} className="text-teal-600" />
              <span>SAV</span>
            </div>
            <p
              className={cn(
                "text-sm font-extrabold font-mono tabular-nums mt-1",
                item.sav > 0 ? "text-emerald-700" : item.sav < 0 ? "text-rose-700" : "text-slate-600"
              )}
            >
              {formatSignedPct(item.sav)}
            </p>
          </div>
        </div>

        {/* KYN Preview Strip */}
        {kyns.length > 0 && (
          <div
            className="flex items-center gap-1 flex-wrap mb-3 relative z-10"
            onClick={(e) => {
              e.stopPropagation();
              onInspectKyns(item.partner);
            }}
          >
            {kyns.slice(0, 3).map((k) => (
              <span
                key={k.kyn}
                className="kyn-chip px-1.5 py-0.5 rounded-md bg-slate-100/90 hover:bg-blue-600 hover:text-white text-slate-600 font-mono text-[10px] font-bold border border-slate-200/70"
              >
                {k.kyn}
              </span>
            ))}
            {kyns.length > 3 && (
              <span className="kyn-chip px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white font-mono text-[10px] font-extrabold border border-blue-200/80">
                +{kyns.length - 3}
              </span>
            )}
          </div>
        )}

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
          <span className="inline-flex items-center gap-0.5 font-extrabold text-slate-500 group-hover:text-blue-600 transition-colors">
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
  partnerKynsMap,
  onPartnerSelect,
  onOpenExportModal,
}: PartnerOverviewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "positive" | "negative" | "known">("all");
  const [sortBy, setSortBy] = useState<"total-desc" | "racc-desc" | "sav-desc" | "vol-desc" | "kyn-desc" | "alpha">("total-desc");
  const [displayMode, setDisplayMode] = useState<"grid" | "table">("table");
  const [inspectPartnerKyns, setInspectPartnerKyns] = useState<string | null>(null);
  const [kynModalSearch, setKynModalSearch] = useState("");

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
        kynSummary: partnerKynsMap[partner],
      };
    });
  }, [overviewBonuses, reportsMap, partnerKynsMap]);

  const totalKynCount = useMemo(
    () => enrichedPartners.reduce((acc, p) => acc + (p.kynSummary?.count || 0), 0),
    [enrichedPartners]
  );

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
    const q = searchTerm.trim().toLowerCase();
    return enrichedPartners
      .filter((item) => {
        if (q) {
          const matchPartner = item.partner.toLowerCase().includes(q);
          const matchAnyKyn = (item.kynSummary?.kyns || []).some(
            (k) => k.kyn.toLowerCase().includes(q) || (k.nom || "").toLowerCase().includes(q)
          );
          if (!matchPartner && !matchAnyKyn) return false;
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
        if (sortBy === "kyn-desc") return (b.kynSummary?.count || 0) - (a.kynSummary?.count || 0);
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

  const inspectedKynsList = useMemo(() => {
    if (!inspectPartnerKyns) return [];
    const list = partnerKynsMap[inspectPartnerKyns]?.kyns || [];
    const q = kynModalSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (k) => k.kyn.toLowerCase().includes(q) || (k.nom || "").toLowerCase().includes(q)
    );
  }, [inspectPartnerKyns, partnerKynsMap, kynModalSearch]);

  const handleExportCsv = () => {
    const header = [
      "Rang",
      "Partenaire",
      "Nb KYN",
      "Liste KYN",
      "Volume RDV RACC",
      "Volume SAV",
      "Bonus RACC (%)",
      "Bonus SAV (%)",
      "Bonus Global (%)",
    ];
    const rows = [
      [
        "-",
        "GLOBAL",
        String(totalKynCount),
        "",
        String(globalRdvVolume),
        String(globalSavVolume),
        (globalData.racc * 100).toFixed(2),
        (globalData.sav * 100).toFixed(2),
        (globalData.total * 100).toFixed(2),
      ],
      ...filteredPartners.map((p) => [
        p.partner === "INCONNU" ? "-" : String(rankMap[p.partner] || "-"),
        `"${p.partner.replace(/"/g, '""')}"`,
        String(p.kynSummary?.count || 0),
        `"${(p.kynSummary?.kyns || []).map((k) => k.kyn).join(", ")}"`,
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
        className="surface-card spotlight-card rounded-3xl overflow-hidden hover:border-blue-300/95"
      >
        <div
          onClick={() => onPartnerSelect("GLOBAL")}
          className="p-6 md:p-7 cursor-pointer group relative z-10"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start sm:items-center gap-4">
              <div className="icon-morph p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white shadow-lg group-hover:from-blue-600 group-hover:to-teal-500 shrink-0">
                <Globe2 size={26} strokeWidth={1.9} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/90 font-mono font-extrabold">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                    {period}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100/90 text-slate-600 tabular-nums">
                    <Building2 size={12} className="text-slate-400" /> {distribution.knownCount} partenaires
                  </span>
                  {totalKynCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200/80 font-mono font-bold tabular-nums">
                      <Users size={12} className="text-teal-600" /> {totalKynCount.toLocaleString("fr-FR")} KYN
                    </span>
                  )}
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
                className="btn-sheen morph-control inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold shadow-[0_8px_22px_-6px_rgba(16,185,129,0.5)] cursor-pointer"
              >
                <FileSpreadsheet size={15} />
                <span>Exports Excel (.xlsx)</span>
              </button>
              <span className="morph-control inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-700 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900 shadow-2xs">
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
              whileHover={{ y: -4, scale: 1.015 }}
              transition={{ type: "spring", stiffness: 400, damping: 26 }}
              className="flex items-center justify-between p-5 rounded-2xl hover:rounded-3xl bg-white/90 border border-slate-200/80 hover:border-blue-400 hover:shadow-[0_16px_34px_-12px_rgba(37,99,235,0.2)] transition-all"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <Network size={14} className="text-blue-600" />
                  <span>Solde RACC</span>
                </div>
                <p className="text-[11px] font-medium text-slate-400 mt-1">Rang 1, Rang 2 &amp; 7 KPI RACC</p>
              </div>
              <AnimatedNumber
                value={globalData.racc * 100}
                signed
                suffix="%"
                className={cn(
                  "text-2xl md:text-[28px] font-extrabold font-mono tabular-nums tracking-tight",
                  globalData.racc > 0 ? "text-emerald-700" : globalData.racc < 0 ? "text-rose-700" : "text-slate-700"
                )}
              />
            </motion.div>

            <motion.div
              whileHover={{ y: -4, scale: 1.015 }}
              transition={{ type: "spring", stiffness: 400, damping: 26 }}
              className="flex items-center justify-between p-5 rounded-2xl hover:rounded-3xl bg-white/90 border border-slate-200/80 hover:border-teal-400 hover:shadow-[0_16px_34px_-12px_rgba(13,148,136,0.2)] transition-all"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <Cpu size={14} className="text-teal-600" />
                  <span>Solde SAV</span>
                </div>
                <p className="text-[11px] font-medium text-slate-400 mt-1">Perf, Sécu, Audit, REE, CCR, TNH</p>
              </div>
              <AnimatedNumber
                value={globalData.sav * 100}
                signed
                suffix="%"
                className={cn(
                  "text-2xl md:text-[28px] font-extrabold font-mono tabular-nums tracking-tight",
                  globalData.sav > 0 ? "text-emerald-700" : globalData.sav < 0 ? "text-rose-700" : "text-slate-700"
                )}
              />
            </motion.div>

            <motion.div
              whileHover={{ y: -4, scale: 1.015 }}
              transition={{ type: "spring", stiffness: 400, damping: 26 }}
              className="flex items-center justify-between p-5 rounded-2xl hover:rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white border border-slate-800 shadow-[0_14px_32px_-10px_rgba(15,23,42,0.45)] transition-all"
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
              <AnimatedNumber
                value={globalData.total * 100}
                signed
                suffix="%"
                className={cn(
                  "text-2xl md:text-[28px] font-extrabold font-mono tabular-nums tracking-tight",
                  globalData.total > 0
                    ? "text-emerald-400"
                    : globalData.total < 0
                    ? "text-rose-400"
                    : "text-slate-200"
                )}
              />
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
                <div className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full transition-all duration-700 progress-shimmer" style={{ width: `${distribution.posPct}%` }} />
              )}
              {distribution.neuPct > 0 && (
                <div className="bg-slate-300 h-full transition-all duration-700" style={{ width: `${distribution.neuPct}%` }} />
              )}
              {distribution.negPct > 0 && (
                <div className="bg-gradient-to-r from-rose-500 to-pink-500 h-full transition-all duration-700" style={{ width: `${distribution.negPct}%` }} />
              )}
            </div>
          </div>
        )}
      </section>

      {/* TOOLBAR : SEARCH (PARTNER OR KYN!), FILTERS, SORT, VIEW, EXPORT */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 p-3 bg-white/90 backdrop-blur-2xl rounded-2xl border border-slate-200/90 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.1)] sticky top-[76px] z-30">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          {/* Search Partner OR KYN */}
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Rechercher un partenaire, un code KYN ou un technicien..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-9 py-2 bg-slate-50/90 border border-slate-200/80 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:ring-3 focus:ring-blue-500/15 transition-all outline-none"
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
                    active ? "text-white" : "text-slate-600 hover:text-slate-950"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="partnerFilterPill"
                      transition={{ type: "spring", stiffness: 460, damping: 32 }}
                      className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg shadow-xs"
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
          <div className="flex items-center gap-1.5 bg-slate-50 hover:bg-white px-3 py-2 rounded-xl border border-slate-200/80 hover:border-blue-300 transition-all">
            <ArrowUpDown size={13} className="text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-slate-700 text-xs font-bold outline-none cursor-pointer"
            >
              <option value="total-desc">Tri : Solde Global</option>
              <option value="kyn-desc">Tri : Nombre de KYN</option>
              <option value="racc-desc">Tri : Meilleur RACC</option>
              <option value="sav-desc">Tri : Meilleur SAV</option>
              <option value="vol-desc">Tri : Volume RDV</option>
              <option value="alpha">Tri : Alphabétique (A-Z)</option>
            </select>
          </div>

          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => setDisplayMode("table")}
              className={cn(
                "p-1.5 rounded-lg transition-all cursor-pointer",
                displayMode === "table" ? "bg-white text-blue-700 shadow-2xs scale-105" : "text-slate-400 hover:text-slate-700"
              )}
              title="Vue Tableau avec colonne KYN"
            >
              <ListOrdered size={15} />
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode("grid")}
              className={cn(
                "p-1.5 rounded-lg transition-all cursor-pointer",
                displayMode === "grid" ? "bg-white text-blue-700 shadow-2xs scale-105" : "text-slate-400 hover:text-slate-700"
              )}
              title="Vue Cartes"
            >
              <LayoutGrid size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="morph-control inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-blue-300 text-slate-700 text-xs font-bold cursor-pointer"
            title="Télécharger la synthèse + liste KYN en CSV"
          >
            <Download size={13} />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            className="btn-sheen morph-control inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-slate-900 to-blue-900 hover:from-blue-600 hover:to-teal-600 text-white text-xs font-extrabold shadow-xs cursor-pointer"
            title="Exporter en Excel (.xlsx) : Partenaires & KYN ou Synthèse"
          >
            <FileSpreadsheet size={14} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* CONTENT : RANKING TABLE (WITH KYN COLUMN!) OR CARD GRID */}
      {filteredPartners.length === 0 ? (
        <div className="py-16 flex flex-col items-center justify-center text-center surface-card rounded-3xl border-dashed border-slate-300">
          <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center mb-3.5 border border-slate-200/70">
            <LayoutGrid size={24} className="text-slate-400" />
          </div>
          <h3 className="font-extrabold text-base text-slate-800">Aucun partenaire ou KYN trouvé</h3>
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
              onInspectKyns={(p) => {
                setInspectPartnerKyns(p);
                setKynModalSearch("");
              }}
            />
          ))}
        </div>
      ) : (
        <div className="surface-card rounded-3xl overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-sm text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="bg-slate-50/95 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4 w-16 text-center">Rang</th>
                  <th className="py-3.5 px-4">Entreprise Partenaire</th>
                  <th className="py-3.5 px-4 min-w-[290px]">
                    <span className="inline-flex items-center gap-1.5 text-blue-700">
                      <Users size={13} /> Techniciens (KYN)
                    </span>
                  </th>
                  <th className="py-3.5 px-4 text-right">Vol. RDV</th>
                  <th className="py-3.5 px-4 text-right">Vol. SAV</th>
                  <th className="py-3.5 px-4 text-right">Solde RACC</th>
                  <th className="py-3.5 px-4 text-right">Solde SAV</th>
                  <th className="py-3.5 px-4 text-right">Solde Cumulé</th>
                  <th className="py-3.5 px-4 w-24 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPartners.map((item) => {
                  const isUnknown = item.partner === "INCONNU";
                  const rnk = rankMap[item.partner];
                  const kyns = item.kynSummary?.kyns || [];
                  const kynCount = item.kynSummary?.count || 0;

                  return (
                    <tr
                      key={item.partner}
                      onClick={() => onPartnerSelect(item.partner)}
                      className="row-morph cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 text-center font-extrabold font-mono text-xs text-slate-500 tabular-nums">
                        {isUnknown ? "—" : `#${rnk}`}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={cn(
                              "icon-morph w-8 h-8 rounded-xl flex items-center justify-center border shrink-0",
                              isUnknown
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-slate-50 text-slate-600 border-slate-200 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600"
                            )}
                          >
                            {isUnknown ? <UserX size={14} /> : <Building2 size={14} />}
                          </div>
                          <span className="font-extrabold text-slate-900 group-hover:text-blue-700 transition-colors">
                            {item.partner}
                          </span>
                        </div>
                      </td>

                      {/* NEW DEDICATED KYN COLUMN */}
                      <td
                        className="py-3 px-4"
                        onClick={(e) => {
                          if (kynCount > 0) {
                            e.stopPropagation();
                            setInspectPartnerKyns(item.partner);
                            setKynModalSearch("");
                          }
                        }}
                      >
                        {kynCount === 0 ? (
                          <span className="text-xs font-medium text-slate-300">—</span>
                        ) : (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="kyn-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 text-white font-mono text-[10px] font-extrabold shadow-2xs">
                              {kynCount}
                            </span>
                            {kyns.slice(0, 3).map((k) => (
                              <span
                                key={k.kyn}
                                title={k.nom ? `${k.kyn} — ${k.nom} (${k.etat})` : k.kyn}
                                className={cn(
                                  "kyn-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border",
                                  k.hasActivity
                                    ? "bg-blue-50/90 text-blue-700 border-blue-200/80 hover:bg-blue-600 hover:text-white hover:border-blue-600"
                                    : "bg-slate-50 text-slate-500 border-slate-200/80 hover:bg-slate-800 hover:text-white"
                                )}
                              >
                                {k.kyn}
                              </span>
                            ))}
                            {kyns.length > 3 && (
                              <button
                                type="button"
                                className="kyn-chip inline-flex items-center px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200/90 hover:bg-teal-600 hover:text-white hover:border-teal-600 font-mono text-[10px] font-extrabold cursor-pointer"
                              >
                                +{kyns.length - 3} voir tout
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-semibold font-mono text-xs text-slate-600 tabular-nums">
                        {item.rdvVolume.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold font-mono text-xs text-slate-500 tabular-nums">
                        {item.savVolume > 0 ? item.savVolume.toLocaleString("fr-FR") : "—"}
                      </td>
                      <td
                        className={cn(
                          "py-3.5 px-4 text-right font-bold font-mono text-xs tabular-nums",
                          item.racc > 0 ? "text-emerald-700" : item.racc < 0 ? "text-rose-700" : "text-slate-500"
                        )}
                      >
                        {formatSignedPct(item.racc)}
                      </td>
                      <td
                        className={cn(
                          "py-3.5 px-4 text-right font-bold font-mono text-xs tabular-nums",
                          item.sav > 0 ? "text-emerald-700" : item.sav < 0 ? "text-rose-700" : "text-slate-500"
                        )}
                      >
                        {formatSignedPct(item.sav)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span
                          className={cn(
                            "inline-flex items-center justify-end px-2.5 py-1 rounded-lg group-hover:rounded-full text-xs font-extrabold font-mono border tabular-nums min-w-[78px] transition-all duration-200 group-hover:scale-105",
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
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-500 group-hover:text-blue-600 transition-colors">
                          Ouvrir
                          <ArrowUpRight
                            size={13}
                            className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                          />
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

      {/* QUICK KYN DIRECTORY MODAL WHEN CLICKING A PARTNER'S KYN COLUMN */}
      <AnimatePresence>
        {inspectPartnerKyns && (
          <div className="fixed inset-0 z-[105] flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInspectPartnerKyns(null)}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className="relative z-10 w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
            >
              <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-blue-500/20 border border-blue-400/35 text-blue-300 flex items-center justify-center shrink-0">
                    <Users size={20} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold tracking-tight truncate">
                      KYN rattachés — {inspectPartnerKyns}
                    </h3>
                    <p className="text-xs text-slate-300 font-medium mt-0.5">
                      {partnerKynsMap[inspectPartnerKyns]?.count || 0} techniciens ·{" "}
                      {partnerKynsMap[inspectPartnerKyns]?.activeMonthCount || 0} avec activité sur {period}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectPartnerKyns(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex items-center gap-3">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Filtrer par code KYN ou nom..."
                    value={kynModalSearch}
                    onChange={(e) => setKynModalSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectPartnerKyns;
                    setInspectPartnerKyns(null);
                    onPartnerSelect(target);
                  }}
                  className="btn-sheen morph-control inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                >
                  <span>Ouvrir fiche &amp; Bonus KYN</span>
                  <ArrowUpRight size={14} />
                </button>
              </div>

              <div className="overflow-y-auto p-4 custom-scrollbar">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {inspectedKynsList.map((k) => {
                    const isActif = k.etat?.toLowerCase() === "actif";
                    return (
                      <div
                        key={k.kyn}
                        onClick={() => {
                          const target = inspectPartnerKyns;
                          setInspectPartnerKyns(null);
                          onPartnerSelect(target);
                        }}
                        className="group p-3 rounded-2xl border border-slate-200/85 hover:border-blue-400 hover:bg-blue-50/40 hover:-translate-y-0.5 transition-all cursor-pointer flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="kyn-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 font-mono text-[11px] font-extrabold group-hover:bg-blue-600 group-hover:text-white">
                              <Hash size={10} />
                              {k.kyn}
                            </span>
                            {k.hasActivity && (
                              <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-extrabold uppercase">
                                Ce mois
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-slate-800 truncate mt-1.5">
                            {k.nom || "Technicien"}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0",
                            isActif
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          )}
                        >
                          {isActif ? <UserCheck size={10} /> : <UserX size={10} />}
                          {k.etat}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

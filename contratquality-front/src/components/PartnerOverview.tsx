"use client";

import React, { useState, useMemo } from "react";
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

const PartnerCard = React.memo(
  ({
    item,
    rank,
    onClick,
  }: {
    item: EnrichedPartner;
    rank: number;
    onClick: () => void;
  }) => {
    const isUnknown = item.partner === "INCONNU";
    const isTop3 = !isUnknown && rank <= 3;

    const rankBadgeStyle =
      rank === 1
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : rank === 2
        ? "bg-slate-100 text-slate-700 border-slate-300"
        : rank === 3
        ? "bg-orange-50 text-orange-700 border-orange-200"
        : "bg-slate-50 text-slate-500 border-slate-200/80";

    return (
      <div
        onClick={onClick}
        className={cn(
          "group relative flex flex-col justify-between rounded-2xl p-5 cursor-pointer transition-all duration-200 border bg-white hover:-translate-y-1 transform-gpu",
          isUnknown
            ? "border-amber-200/90 hover:border-amber-400 hover:shadow-[0_14px_34px_-12px_rgba(245,158,11,0.2)]"
            : "border-slate-200/85 hover:border-blue-400 hover:shadow-[0_16px_38px_-14px_rgba(15,23,42,0.12)]"
        )}
      >
        {/* Top Row : Icon + Name + Rank/Total */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex items-center justify-center rounded-xl w-11 h-11 shrink-0 border transition-colors",
                isUnknown
                  ? "bg-amber-50 text-amber-600 border-amber-200"
                  : "bg-slate-50 text-slate-700 border-slate-200/70 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900"
              )}
            >
              {isUnknown ? <UserX size={20} /> : <Building2 size={20} />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {!isUnknown && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black border tabular-nums",
                      rankBadgeStyle
                    )}
                  >
                    {isTop3 && <Trophy size={9} />}#{rank}
                  </span>
                )}
                {isUnknown && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-black bg-amber-50 text-amber-700 border border-amber-200 uppercase">
                    Non rattaché
                  </span>
                )}
              </div>
              <h3
                className="font-black text-[15px] text-slate-900 truncate mt-1 group-hover:text-blue-700 transition-colors"
                title={item.partner}
              >
                {item.partner}
              </h3>
            </div>
          </div>

          <div
            className={cn(
              "px-2.5 py-1 rounded-xl text-xs font-black border tabular-nums shrink-0",
              item.total > 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : item.total < 0
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : "bg-slate-50 text-slate-600 border-slate-200"
            )}
          >
            {formatSignedPct(item.total)}
          </div>
        </div>

        {/* Middle : RACC & SAV Split */}
        <div className="grid grid-cols-2 gap-2.5 my-4">
          <div className="p-3 rounded-xl bg-slate-50/90 border border-slate-100 group-hover:bg-blue-50/40 group-hover:border-blue-100 transition-colors">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              <Network size={12} className="text-blue-500" />
              <span>Bonus RACC</span>
            </div>
            <p
              className={cn(
                "text-base font-black tabular-nums mt-1",
                item.racc > 0 ? "text-emerald-600" : item.racc < 0 ? "text-rose-600" : "text-slate-700"
              )}
            >
              {formatSignedPct(item.racc)}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50/90 border border-slate-100 group-hover:bg-violet-50/40 group-hover:border-violet-100 transition-colors">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              <Cpu size={12} className="text-violet-500" />
              <span>Bonus SAV</span>
            </div>
            <p
              className={cn(
                "text-base font-black tabular-nums mt-1",
                item.sav > 0 ? "text-emerald-600" : item.sav < 0 ? "text-rose-600" : "text-slate-700"
              )}
            >
              {formatSignedPct(item.sav)}
            </p>
          </div>
        </div>

        {/* Footer : Volumes & CTA */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2 text-slate-500 font-semibold tabular-nums">
            <span>{item.rdvVolume.toLocaleString("fr-FR")} RDV</span>
            {item.savVolume > 0 && (
              <>
                <span className="text-slate-300">•</span>
                <span>{item.savVolume.toLocaleString("fr-FR")} SAV</span>
              </>
            )}
          </div>
          <span className="inline-flex items-center gap-1 font-extrabold text-slate-500 group-hover:text-blue-600 transition-colors">
            Détails
            <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </span>
        </div>
      </div>
    );
  }
);
PartnerCard.displayName = "PartnerCard";

export default function PartnerOverview({
  period,
  allReports,
  overviewBonuses,
  onPartnerSelect,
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

  // Classement global basé sur le bonus total décroissant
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

  const knownPartnersCount = useMemo(
    () => enrichedPartners.filter((p) => p.partner !== "INCONNU").length,
    [enrichedPartners]
  );

  const positivePartnersCount = useMemo(
    () => enrichedPartners.filter((p) => p.partner !== "INCONNU" && p.total > 0).length,
    [enrichedPartners]
  );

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
    link.download = `ContratQualite_Synthèse_${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* BANNIÈRE EXÉCUTIVE : RAPPORT GLOBAL */}
      <div
        onClick={() => onPartnerSelect("GLOBAL")}
        className="relative bg-white rounded-3xl p-6 md:p-8 border border-slate-200/90 shadow-[0_12px_40px_-15px_rgba(15,23,42,0.07)] hover:border-blue-300 transition-all duration-300 cursor-pointer group overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-[480px] h-[480px] bg-[radial-gradient(circle,rgba(37,99,235,0.06)_0%,transparent_65%)] pointer-events-none translate-x-1/4 -translate-y-1/3" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="p-4 rounded-2xl bg-slate-900 text-white shadow-lg border border-slate-800 group-hover:bg-blue-600 group-hover:border-blue-500 transition-colors">
              <Globe2 size={30} strokeWidth={2} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                  Période {period}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 tabular-nums">
                  <Users size={12} /> {knownPartnersCount} partenaires actifs
                </span>
                {globalRdvVolume > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 tabular-nums">
                    <Layers size={12} /> {globalRdvVolume.toLocaleString("fr-FR")} RDV analysés
                  </span>
                )}
              </div>
              <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight mt-2">
                Synthèse Globale Consolidée
              </h2>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 self-start lg:self-center px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-extrabold text-slate-700 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900 transition-colors">
            <span>Ouvrir la matrice globale</span>
            <ArrowUpRight size={16} />
          </div>
        </div>

        {/* 3 KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100 relative z-10">
          <div className="flex items-center justify-between p-5 rounded-2xl bg-slate-50/80 border border-slate-200/60">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                <Network size={15} className="text-blue-600" />
                <span>Total Bonus RACC</span>
              </div>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">Rang 1, Rang 2 & 7 KPI RACC</p>
            </div>
            <span
              className={cn(
                "text-2xl md:text-3xl font-black tabular-nums",
                globalData.racc > 0 ? "text-emerald-600" : globalData.racc < 0 ? "text-rose-600" : "text-slate-700"
              )}
            >
              {formatSignedPct(globalData.racc)}
            </span>
          </div>

          <div className="flex items-center justify-between p-5 rounded-2xl bg-slate-50/80 border border-slate-200/60">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                <Cpu size={15} className="text-violet-600" />
                <span>Total Bonus SAV</span>
              </div>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">Perf, Sécu, Audit, REE, CCR, TNH</p>
            </div>
            <span
              className={cn(
                "text-2xl md:text-3xl font-black tabular-nums",
                globalData.sav > 0 ? "text-emerald-600" : globalData.sav < 0 ? "text-rose-600" : "text-slate-700"
              )}
            >
              {formatSignedPct(globalData.sav)}
            </span>
          </div>

          <div className="flex items-center justify-between p-5 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-sm">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                <TrendingUp size={15} className="text-emerald-400" />
                <span>Bonus Cumulé Global</span>
              </div>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">
                {positivePartnersCount}/{knownPartnersCount} partenaires en bonus positif
              </p>
            </div>
            <span
              className={cn(
                "text-2xl md:text-3xl font-black tabular-nums",
                globalData.total > 0
                  ? "text-emerald-400"
                  : globalData.total < 0
                  ? "text-rose-400"
                  : "text-slate-200"
              )}
            >
              {formatSignedPct(globalData.total)}
            </span>
          </div>
        </div>
      </div>

      {/* BARRE D'OUTILS : RECHERCHE, FILTRES, TRI, EXPORT */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 p-3.5 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-xs sticky top-[84px] z-30">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Rechercher une entreprise partenaire..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-bold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-400 focus:ring-3 focus:ring-blue-500/10 transition-all outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex items-center p-1 bg-slate-100/90 rounded-xl border border-slate-200/60 overflow-x-auto">
            {[
              { id: "all", label: `Tous (${enrichedPartners.length})` },
              { id: "positive", label: "Bonus +" },
              { id: "negative", label: "Malus -" },
              { id: "known", label: "Hors Inconnu" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterStatus(f.id as any)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer",
                  filterStatus === f.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/80">
            <ArrowUpDown size={14} className="text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-slate-700 text-xs font-extrabold outline-none cursor-pointer"
            >
              <option value="total-desc">Tri : Bonus Global</option>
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
                displayMode === "grid" ? "bg-white text-slate-900 shadow-xs" : "text-slate-400 hover:text-slate-700"
              )}
              title="Vue Cartes"
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode("table")}
              className={cn(
                "p-1.5 rounded-lg transition-all cursor-pointer",
                displayMode === "table" ? "bg-white text-slate-900 shadow-xs" : "text-slate-400 hover:text-slate-700"
              )}
              title="Vue Classement"
            >
              <ListOrdered size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-extrabold transition-colors shadow-xs cursor-pointer"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* CONTENU : GRILLE OU CLASSEMENT */}
      {filteredPartners.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center text-center bg-white rounded-3xl border border-dashed border-slate-300">
          <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4 border border-slate-200/60">
            <LayoutGrid size={28} className="text-slate-400" />
          </div>
          <h3 className="font-black text-lg text-slate-800">Aucun partenaire trouvé</h3>
          <p className="text-slate-500 font-medium mt-1 text-xs">
            Modifiez vos critères de recherche ou de filtrage.
          </p>
        </div>
      ) : displayMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredPartners.map((item) => (
            <PartnerCard
              key={item.partner}
              item={item}
              rank={rankMap[item.partner] || 999}
              onClick={() => onPartnerSelect(item.partner)}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5 w-20 text-center">Rang</th>
                  <th className="py-3.5 px-5">Entreprise Partenaire</th>
                  <th className="py-3.5 px-5 text-right">Vol. RDV RACC</th>
                  <th className="py-3.5 px-5 text-right">Vol. SAV</th>
                  <th className="py-3.5 px-5 text-right">Bonus RACC</th>
                  <th className="py-3.5 px-5 text-right">Bonus SAV</th>
                  <th className="py-3.5 px-5 text-right">Bonus Cumulé</th>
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
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-5 text-center font-black text-xs text-slate-500 tabular-nums">
                        {isUnknown ? "-" : `#${rnk}`}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={cn(
                              "w-8 h-8 rounded-lg flex items-center justify-center border",
                              isUnknown
                                ? "bg-amber-50 text-amber-600 border-amber-200"
                                : "bg-slate-50 text-slate-600 border-slate-200"
                            )}
                          >
                            {isUnknown ? <UserX size={15} /> : <Building2 size={15} />}
                          </div>
                          <span className="font-extrabold text-slate-900 group-hover:text-blue-700">
                            {item.partner}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right font-bold text-slate-600 tabular-nums">
                        {item.rdvVolume.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-3.5 px-5 text-right font-bold text-slate-500 tabular-nums">
                        {item.savVolume > 0 ? item.savVolume.toLocaleString("fr-FR") : "-"}
                      </td>
                      <td
                        className={cn(
                          "py-3.5 px-5 text-right font-black tabular-nums",
                          item.racc > 0 ? "text-emerald-600" : item.racc < 0 ? "text-rose-600" : "text-slate-600"
                        )}
                      >
                        {formatSignedPct(item.racc)}
                      </td>
                      <td
                        className={cn(
                          "py-3.5 px-5 text-right font-black tabular-nums",
                          item.sav > 0 ? "text-emerald-600" : item.sav < 0 ? "text-rose-600" : "text-slate-600"
                        )}
                      >
                        {formatSignedPct(item.sav)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <span
                          className={cn(
                            "inline-flex items-center justify-end px-2.5 py-1 rounded-lg text-xs font-black border tabular-nums min-w-[78px]",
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
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-blue-600 group-hover:translate-x-0.5 transition-transform">
                          Ouvrir <ArrowUpRight size={14} />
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

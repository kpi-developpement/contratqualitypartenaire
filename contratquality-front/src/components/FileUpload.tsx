"use client";

import React, { useState, useRef } from "react";
import { motion } from "framer-motion";
import { Loader2, CheckCircle2, X, Zap, UploadCloud, RefreshCw, AlertTriangle, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  title: string;
  description: string;
  badge?: string;
  isSynchronized?: boolean;
  syncedMetric?: string;
  warningHint?: string;
  icon: React.ReactNode;
  uploadAction: (file: File) => Promise<any>;
  onUploadSuccess: (data: any, sourceTitle: string) => void;
  onUploadError: (error: string) => void;
}

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
};

export default function FileUpload({
  title,
  description,
  badge,
  isSynchronized = false,
  syncedMetric,
  warningHint,
  icon,
  uploadAction,
  onUploadSuccess,
  onUploadError,
}: FileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [justUploaded, setJustUploaded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (file: File | null) => {
    if (file) {
      setSelectedFile(file);
      setJustUploaded(false);
      onUploadError("");
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    onUploadError("");
    try {
      const data = await uploadAction(selectedFile);
      setSelectedFile(null);
      setJustUploaded(true);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onUploadSuccess(data, title);
      setTimeout(() => setJustUploaded(false), 3500);
    } catch (error: any) {
      onUploadError(error.message || "Erreur d'injection");
    } finally {
      setIsUploading(false);
    }
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 380, damping: 26 }}
      className="w-full h-full"
    >
      <div
        onMouseMove={handleCardMouseMove}
        className={cn(
          "spotlight-card relative group flex flex-col justify-between w-full h-full min-h-[212px] p-5 rounded-2xl hover:rounded-3xl transition-all duration-300 border backdrop-blur-xl",
          selectedFile
            ? "bg-blue-50/85 border-blue-400 shadow-[0_16px_34px_-10px_rgba(37,99,235,0.26)]"
            : isSynchronized || justUploaded
            ? "bg-white/90 border-emerald-200/95 hover:border-emerald-400 shadow-xs hover:shadow-[0_20px_40px_-12px_rgba(16,185,129,0.25)] cursor-pointer"
            : "bg-white/85 border-slate-200/85 hover:border-blue-400/95 shadow-xs hover:shadow-[0_20px_40px_-12px_rgba(37,99,235,0.22)] cursor-pointer",
          isDragging && "border-blue-500 bg-blue-50/90 ring-4 ring-blue-500/15 scale-[1.02]"
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFileChange(e.dataTransfer.files[0]);
          }
        }}
        onClick={() => !selectedFile && !isUploading && fileInputRef.current?.click()}
      >
        {/* Top status accent line */}
        <div
          className={cn(
            "absolute inset-x-0 top-0 h-[3px] group-hover:h-[4px] transition-all duration-300",
            isUploading
              ? "bg-blue-500 opacity-100 progress-shimmer"
              : isSynchronized || justUploaded
              ? "bg-gradient-to-r from-emerald-500 to-teal-500 opacity-95"
              : selectedFile
              ? "bg-gradient-to-r from-blue-500 to-indigo-500 opacity-100"
              : "bg-gradient-to-r from-blue-500 to-cyan-500 opacity-0 group-hover:opacity-100"
          )}
        />

        <input
          type="file"
          ref={fileInputRef}
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
        />

        {/* En-tête de carte : Icône + Statut */}
        <div className="flex items-start justify-between gap-2 relative z-10">
          <div
            className={cn(
              "icon-morph p-3 rounded-xl border",
              selectedFile
                ? "bg-white border-blue-200 text-blue-600 shadow-xs"
                : isSynchronized || justUploaded
                ? "bg-emerald-50/90 border-emerald-200/90 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 group-hover:shadow-md"
                : "bg-slate-50 border-slate-200/70 text-slate-600 group-hover:bg-gradient-to-br group-hover:from-blue-600 group-hover:to-indigo-600 group-hover:border-blue-600 group-hover:text-white group-hover:shadow-md"
            )}
          >
            {icon}
          </div>

          {!selectedFile && (isSynchronized || justUploaded) ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
              <CheckCircle2 size={12} className="text-emerald-600" />
              {justUploaded ? "Injecté" : "Sync"}
            </span>
          ) : !selectedFile && badge ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
              {badge}
            </span>
          ) : selectedFile && !isUploading ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
              title="Retirer le fichier"
            >
              <X size={14} strokeWidth={2.5} />
            </button>
          ) : null}
        </div>

        {/* Corps de carte */}
        {!selectedFile ? (
          <div className="mt-4 space-y-3 relative z-10">
            <div>
              <h4 className="text-[14px] font-extrabold text-slate-900 tracking-tight group-hover:text-blue-700 transition-colors">
                {title}
              </h4>
              <p className="text-xs font-medium text-slate-500 mt-0.5 line-clamp-1">{description}</p>
            </div>

            {warningHint ? (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                <AlertTriangle size={12} className="shrink-0 text-amber-600" />
                <span className="truncate">{warningHint}</span>
              </div>
            ) : isSynchronized && syncedMetric ? (
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-100/90">
                <span className="text-[11px] font-bold font-mono text-emerald-700 tabular-nums">{syncedMetric}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 group-hover:text-blue-600 transition-colors">
                  <RefreshCw size={11} className="group-hover:rotate-180 transition-transform duration-500" /> Remplacer
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-100/90">
                <span className="text-[11px] font-medium font-mono text-slate-400">.xlsx · .csv</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 group-hover:translate-x-1 transition-transform">
                  <UploadCloud size={13} /> Importer
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 space-y-3 relative z-10" onClick={(e) => e.stopPropagation()}>
            <div className="p-2.5 rounded-xl bg-white border border-blue-200/90 flex items-center gap-2.5 shadow-2xs">
              <FileText size={17} className="text-blue-600 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-800 truncate" title={selectedFile.name}>
                  {selectedFile.name}
                </p>
                <p className="text-[10px] font-semibold font-mono text-slate-400 tabular-nums mt-0.5">
                  {formatFileSize(selectedFile.size)} · Prêt à injecter
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleUpload}
              disabled={isUploading}
              className="btn-sheen flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-blue-700 active:scale-[0.98] disabled:bg-slate-400 transition-all shadow-xs cursor-pointer disabled:cursor-not-allowed"
            >
              {isUploading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Analyse &amp; Injection...</span>
                </>
              ) : (
                <>
                  <Zap size={13} className="text-amber-300 fill-amber-300" />
                  <span>Injecter dans {title}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

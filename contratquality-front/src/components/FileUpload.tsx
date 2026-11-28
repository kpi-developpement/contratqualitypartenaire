"use client";

import React, { useState, useRef } from "react";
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

  return (
    <div className="w-full h-full">
      <div
        className={cn(
          "relative group flex flex-col justify-between w-full h-full min-h-[215px] p-5 rounded-2xl transition-all duration-300 border overflow-hidden",
          selectedFile
            ? "bg-blue-50/60 border-blue-400 shadow-[0_8px_24px_-8px_rgba(37,99,235,0.2)]"
            : isSynchronized || justUploaded
            ? "bg-white border-emerald-200/90 hover:border-emerald-400 shadow-xs hover:shadow-md cursor-pointer"
            : "bg-white border-slate-200/80 hover:border-blue-300 shadow-xs hover:shadow-md hover:-translate-y-0.5 cursor-pointer",
          isDragging && "border-blue-500 bg-blue-50 ring-4 ring-blue-500/10 scale-[1.01]"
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
        {/* Barre de progression animée pendant l'injection */}
        {isUploading && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-blue-100 overflow-hidden">
            <div className="h-full w-1/2 bg-gradient-to-r from-blue-500 via-indigo-500 to-blue-500 animate-pulse rounded-full" />
          </div>
        )}

        <input
          type="file"
          ref={fileInputRef}
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
        />

        {/* En-tête de carte : Icône + Statut */}
        <div className="flex items-start justify-between gap-2">
          <div
            className={cn(
              "p-3 rounded-xl border transition-all duration-300",
              selectedFile
                ? "bg-white border-blue-200 text-blue-600 shadow-xs"
                : isSynchronized || justUploaded
                ? "bg-emerald-50/80 border-emerald-200/80 text-emerald-600"
                : "bg-slate-50 border-slate-200/60 text-slate-600 group-hover:bg-blue-50 group-hover:border-blue-200 group-hover:text-blue-600"
            )}
          >
            {icon}
          </div>

          {!selectedFile && (isSynchronized || justUploaded) ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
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
              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors"
              title="Retirer le fichier"
            >
              <X size={14} strokeWidth={2.5} />
            </button>
          ) : null}
        </div>

        {/* Corps de carte */}
        {!selectedFile ? (
          <div className="mt-4 space-y-3">
            <div>
              <h4 className="text-[14px] font-extrabold text-slate-900 tracking-tight">{title}</h4>
              <p className="text-xs font-medium text-slate-500 mt-0.5 line-clamp-1">{description}</p>
            </div>

            {warningHint ? (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                <AlertTriangle size={12} className="shrink-0 text-amber-600" />
                <span className="truncate">{warningHint}</span>
              </div>
            ) : isSynchronized && syncedMetric ? (
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                <span className="text-[11px] font-bold font-mono text-emerald-700 tabular-nums">{syncedMetric}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 group-hover:text-blue-600 transition-colors">
                  <RefreshCw size={11} /> Remplacer
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                <span className="text-[11px] font-medium font-mono text-slate-400">.xlsx · .csv</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 group-hover:translate-x-0.5 transition-transform">
                  <UploadCloud size={13} /> Importer
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="p-2.5 rounded-xl bg-white border border-blue-200/90 flex items-center gap-2.5">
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
              className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-blue-700 disabled:bg-slate-400 transition-all shadow-2xs cursor-pointer disabled:cursor-not-allowed"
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
    </div>
  );
}

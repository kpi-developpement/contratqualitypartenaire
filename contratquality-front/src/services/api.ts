import { ReportResponse } from "@/types";

const getApiBaseUrl = (): string => {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== "undefined" && window.location?.hostname) {
    return `http://${window.location.hostname}:6355/api/v1`;
  }
  return "http://10.10.10.25:6355/api/v1";
};

const extractErrorMessage = async (response: Response, fallback: string): Promise<string> => {
  if (response.status === 413) {
    return "Fichier trop volumineux pour le serveur (limite dépassée).";
  }
  const text = await response.text().catch(() => "");
  if (text) {
    try {
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
      if (parsed?.error) return parsed.error;
    } catch {
      if (text.length < 250) return text;
    }
  }
  return `${fallback} (HTTP ${response.status})`;
};

export const fetchReport = async (period: string): Promise<ReportResponse[]> => {
  const response = await fetch(`${getApiBaseUrl()}/excel/report/${period}`, { cache: "no-store" });
  if (!response.ok) throw new Error(await extractErrorMessage(response, "Erreur de récupération du rapport"));
  return response.json();
};

export const deleteReport = async (period: string) => {
  const response = await fetch(`${getApiBaseUrl()}/excel/report/${period}`, { method: "DELETE" });
  if (!response.ok) throw new Error(await extractErrorMessage(response, "Erreur lors de la suppression"));
  return response.json();
};

export const fetchAvailablePeriods = async (): Promise<string[]> => {
  const response = await fetch(`${getApiBaseUrl()}/excel/periods`, { cache: "no-store" });
  if (!response.ok) return [];
  return response.json();
};

export interface PeriodExportMeta {
  period: string;
  partnerCount: number;
  kynCount: number;
  hasData: boolean;
}

export const fetchPeriodExportMeta = async (period: string): Promise<PeriodExportMeta | null> => {
  try {
    const response = await fetch(`${getApiBaseUrl()}/excel/period-meta/${encodeURIComponent(period)}`, {
      cache: "no-store",
    });
    if (!response.ok) return null;
    const raw = await response.json();
    return {
      period: raw.period ?? period,
      partnerCount: Number(raw.partnerCount ?? raw.partner_count ?? 0),
      kynCount: Number(raw.kynCount ?? raw.kyn_count ?? 0),
      hasData: Boolean(raw.hasData ?? raw.has_data ?? false),
    };
  } catch {
    return null;
  }
};

export interface PartnerKynEntry {
  kyn: string;
  nom: string;
  etat: string;
  hasActivity: boolean;
}

export interface PartnerKynsSummary {
  count: number;
  activeMonthCount: number;
  actifCount: number;
  kyns: PartnerKynEntry[];
}

export interface TechnicianSummaryItem {
  kyn: string;
  partenaire: string;
  nom: string;
  etat: string;
  rdvVolume: number;
  savVolume: number;
  bonusRacc: number;
  bonusSav: number;
  bonusTotal: number;
  hasActivity: boolean;
  bonuses?: Record<string, any>;
  report?: ReportResponse | null;
}

export const fetchPartnerKynsSummary = async (
  period: string
): Promise<Record<string, PartnerKynsSummary>> => {
  try {
    const response = await fetch(`${getApiBaseUrl()}/excel/partner-kyns/${encodeURIComponent(period)}`, {
      cache: "no-store",
    });
    if (!response.ok) return {};
    return response.json();
  } catch {
    return {};
  }
};

export const fetchPartnerTechnicians = async (
  period: string,
  partner: string,
  configPayload?: any
): Promise<TechnicianSummaryItem[]> => {
  try {
    const response = await fetch(
      `${getApiBaseUrl()}/excel/technicians/${encodeURIComponent(period)}/${encodeURIComponent(partner)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: configPayload ? JSON.stringify(configPayload) : "{}",
      }
    );
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

const sanitizeXlsxFilename = (
  rawName: string | null | undefined,
  period: string,
  prefix = "ContratQualite_Complet_"
): string => {
  const safePeriod = period.replace(/[^a-zA-Z0-9_-]/g, "_");
  const fallback = `${prefix}${safePeriod}.xlsx`;
  if (!rawName) return fallback;

  const trimmed = rawName.trim().replace(/^["']|["']$/g, "");
  // Reject RFC-2047 Q-encoded strings like =?UTF-8?Q?...?=
  if (!trimmed || trimmed.startsWith("=?") || trimmed.includes("?=")) {
    return fallback;
  }

  const cleaned = trimmed.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_");
  if (!cleaned.toLowerCase().endsWith(".xlsx")) {
    return `${cleaned.replace(/\.xlsx_.*$/i, "")}.xlsx`;
  }
  return cleaned;
};

const downloadExcelFromEndpoint = async (
  endpointPath: string,
  period: string,
  fallbackPrefix: string,
  configPayload?: any
): Promise<{ blob: Blob; filename: string }> => {
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${endpointPath}/${encodeURIComponent(period)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: configPayload ? JSON.stringify(configPayload) : "{}",
    });
  } catch {
    throw new Error("Impossible de joindre le serveur API pour générer l'export Excel.");
  }

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Échec de la génération de l'export Excel"));
  }

  const arrayBuffer = await response.arrayBuffer();
  const blob = new Blob([arrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  const disposition = response.headers.get("Content-Disposition") || "";
  let candidate: string | null = null;

  const utf8StarMatch = disposition.match(/filename\*\s*=\s*UTF-8''([^;\r\n]+)/i);
  if (utf8StarMatch?.[1]) {
    try {
      candidate = decodeURIComponent(utf8StarMatch[1].trim());
    } catch {
      candidate = utf8StarMatch[1].trim();
    }
  } else {
    const plainMatch = disposition.match(/filename\s*=\s*"?([^";\r\n]+)"?/i);
    if (plainMatch?.[1]) {
      candidate = plainMatch[1].trim();
    }
  }

  const filename = sanitizeXlsxFilename(candidate, period, fallbackPrefix);
  return { blob, filename };
};

export const exportPeriodExcel = async (
  period: string,
  configPayload?: any
): Promise<{ blob: Blob; filename: string }> => {
  return downloadExcelFromEndpoint("/excel/export", period, "ContratQualite_Complet_", configPayload);
};

export const exportPeriodKynExcel = async (
  period: string,
  configPayload?: any
): Promise<{ blob: Blob; filename: string }> => {
  return downloadExcelFromEndpoint("/excel/export-kyn", period, "ContratQualite_Partenaires_KYN_", configPayload);
};

const uploadGeneric = async (endpoint: string, file: File, period: string): Promise<ReportResponse[]> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("period", period);

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/excel/upload/${endpoint}`, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error("Impossible de joindre le serveur API (vérifiez que le backend est démarré sur le port 6355).");
  }

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Échec de l'injection du fichier"));
  }
  return response.json();
};

// =====================================
// RACC ENDPOINTS
// =====================================
export const uploadRangFile = (file: File, period: string) => uploadGeneric("rang", file, period);
export const uploadSatcliFile = (file: File, period: string) => uploadGeneric("satcli", file, period);
export const uploadPlainteFile = (file: File, period: string) => uploadGeneric("plainte", file, period);
export const uploadPtoFile = (file: File, period: string) => uploadGeneric("pto", file, period);
export const uploadCadrageFile = (file: File, period: string) => uploadGeneric("cadrage", file, period);
export const uploadGemNokFile = (file: File, period: string) => uploadGeneric("gemnok", file, period);

// =====================================
// SAV ENDPOINTS
// =====================================
export const uploadAuditFile = (file: File, period: string) => uploadGeneric("audit", file, period);
export const uploadReeFile = (file: File, period: string) => uploadGeneric("ree", file, period);
export const uploadSavFile = (file: File, period: string) => uploadGeneric("sav", file, period);

// =====================================
// BONUS CALCULATOR & SAVED PARAMETERS
// =====================================
export interface SavedBonusConfigDTO {
  customized: boolean;
  updatedAt?: string | null;
  targets?: Record<
    string,
    {
      pointMin?: number;
      pointMax?: number;
      bonusMin?: number | null;
      bonusMax?: number | null;
      point_min?: number;
      point_max?: number;
      bonus_min?: number | null;
      bonus_max?: number | null;
    }
  >;
}

export const fetchSavedBonusConfig = async (): Promise<SavedBonusConfigDTO> => {
  const response = await fetch(`${getApiBaseUrl()}/bonus/config`, { cache: "no-store" });
  if (!response.ok) return { customized: false };
  return response.json();
};

export const saveBonusConfig = async (configPayload: any): Promise<SavedBonusConfigDTO> => {
  const response = await fetch(`${getApiBaseUrl()}/bonus/config`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(configPayload),
  });
  if (!response.ok) throw new Error(await extractErrorMessage(response, "Erreur lors de la sauvegarde des paramètres"));
  return response.json();
};

export const resetSavedBonusConfig = async (): Promise<SavedBonusConfigDTO> => {
  const response = await fetch(`${getApiBaseUrl()}/bonus/config`, { method: "DELETE" });
  if (!response.ok) throw new Error(await extractErrorMessage(response, "Erreur de réinitialisation des paramètres"));
  return response.json();
};

export const calculateBonus = async (period: string, partner: string, configPayload: any) => {
  const response = await fetch(`${getApiBaseUrl()}/bonus/calculate/${encodeURIComponent(period)}/${encodeURIComponent(partner)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(configPayload),
  });
  if (!response.ok) throw new Error(await extractErrorMessage(response, "Erreur de calcul bonus"));
  return response.json();
};

export const calculateAllBonuses = async (period: string, configPayload: any) => {
  const response = await fetch(`${getApiBaseUrl()}/bonus/calculate-all/${encodeURIComponent(period)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(configPayload),
  });
  if (!response.ok) throw new Error(await extractErrorMessage(response, "Erreur de calcul des bonus globaux"));
  return response.json();
};

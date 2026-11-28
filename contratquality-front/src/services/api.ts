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

export const exportPeriodExcel = async (
  period: string,
  configPayload?: any
): Promise<{ blob: Blob; filename: string }> => {
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/excel/export/${encodeURIComponent(period)}`, {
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

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") || "";
  let filename = `ContratQualite_Complet_${period}.xlsx`;
  const match = disposition.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
  if (match) {
    filename = decodeURIComponent(match[1] || match[2] || filename);
  }
  return { blob, filename };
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
// BONUS CALCULATOR
// =====================================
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

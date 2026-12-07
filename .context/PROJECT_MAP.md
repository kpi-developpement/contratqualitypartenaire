# Project: contratqualitypartenaire
_llm_extractor v3.0 · 2026-12-07 13:39 · 15 files · ~8,923 tokens_

> **How to read:** comments and import/using/package lines are stripped; files marked `[sig]` show signatures only: `{ … }` / `...` = body omitted; `[omitted]` = exists in the project but left out (token budget); `***` = redacted secret.

## Overview
**Stack:** Next.js 16, React 19, Three.js, R3F, Tailwind, TypeScript, Framer Motion
**Files:** java 26, tsx 13, md 4, ts 4, yaml 3, dockerfile 2, js 2, json 2, xml 2, css 1, properties 1
**Manifests:**
- `contratquality-front/package.json` — scripts: dev=`next dev -p 3118` | build=`next build` | start=`next start -p 3118` | lint=`next lint` · deps: @react-three/drei@10.7.8, @react-three/fiber@9.7.0, @types/three@0.186.0, clsx@2.1.1, framer-motion@13.3.0, lucide-react@1.46.0, next@16.3.5, react@19.2.8, react-dom@19.2.8, tailwind-merge@3.7.0, three@0.186.0 · devDeps: @tailwindcss/postcss, @types/node, @types/react, @types/react-dom, eslint, eslint-config-next, tailwindcss, typescript

### API endpoints
- **BonusController**: GET /api/v1/bonus/config (getSavedBonusConfig) · PUT /api/v1/bonus/config (saveBonusConfig) · DELETE /api/v1/bonus/config (resetBonusConfig) · POST /api/v1/bonus/calculate/{period}/{partenaire} (calculateBonus) · POST /api/v1/bonus/calculate-all/{period} (calculateAllBonus)
- **ExcelController**: GET /api/v1/excel/periods (getAvailablePeriods) · GET /api/v1/excel/period-meta/{period} (getPeriodMeta) · GET /api/v1/excel/partner-kyns/{period} (getPartnerKynsSummary) · POST /api/v1/excel/technicians/{period}/{partenaire} (getPartnerTechnicians) · GET /api/v1/excel/technicians/{period}/{partenaire} (getPartnerTechniciansDefault) · GET /api/v1/excel/report/{period} (getReport) · POST /api/v1/excel/export/{period} (exportPeriodExcel) · GET /api/v1/excel/export/{period} (exportPeriodExcelDefault) · POST /api/v1/excel/export-kyn/{period} (exportPeriodPartnerKynExcel) · GET /api/v1/excel/export-kyn/{period} (exportPeriodPartnerKynExcelDefault) · DELETE /api/v1/excel/report/{period} (deleteReport) · POST /api/v1/excel/upload/rang (uploadRangFile) · POST /api/v1/excel/upload/satcli (uploadSatcliFile) · POST /api/v1/excel/upload/plainte (uploadPlainteFile) · POST /api/v1/excel/upload/pto (uploadPtoFile) · POST /api/v1/excel/upload/cadrage (uploadCadrageFile) · POST /api/v1/excel/upload/gemnok (uploadGemNokFile) · POST /api/v1/excel/upload/audit (uploadAuditFile) · POST /api/v1/excel/upload/ree (uploadReeFile) · POST /api/v1/excel/upload/sav (uploadSavFile)

### Front routes
- pages: `/`

### Data models
BonusParameterSettings, MonthlyReport, TechnicianMonthlyReport

## Structure
```
contratqualitypartenaire/
  .github/workflows/ (1 files omitted)
  contratquality-front/
    src/
      app/
        layout.tsx [sig]
        page.tsx [sig]
        globals.css [omitted]
      components/ (11 files omitted)
      lib/ (1 files omitted)
      services/
        api.ts [sig]
      types/
        index.ts
    README.md
    … +8 files omitted
  patenaire/
    patenaire/
      src/
        main/
          java/com/cq/patenaire/
            PatenaireApplication.java
          resources/ (1 files omitted)
        test/java/com/cq/patenaire/ (1 files omitted)
      pom.xml [omitted]
    src/
      main/
        java/com/cq/patenaire/
          controller/
            BonusController.java [sig]
            ExcelController.java [sig]
          dto/ (7 files omitted)
          entity/
            BonusParameterSettings.java
            KpiReportData.java
            MonthlyReport.java [sig]
            TechnicianMonthlyReport.java [sig]
          repository/ (3 files omitted)
          service/
            BonusCalculationService.java [sig]
            KyntusApiService.java [sig]
            ExcelExportService.java [omitted]
            ExcelProcessingService.java [omitted]
            PartnerKynExcelExportService.java [omitted]
          PatenaireApplication.java
        resources/ (1 files omitted)
      test/java/com/cq/patenaire/service/ (2 files omitted)
    Dockerfile [omitted]
    pom.xml [omitted]
  AGENTS.md [omitted]
  docker-compose.yml [omitted]
```

## Files

### contratquality-front/README.md
````md
This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
````

### contratquality-front/src/app/layout.tsx · signatures only
```tsx
import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "ContratQualité Partenaire | Pilotage KPI & Bonus FTTH",
  description:
    "Plateforme de pilotage qualité, injection des sources RACC & SAV, simulation des bonus partenaires et export Excel consolidé.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) { … }
```

### contratquality-front/src/app/page.tsx · signatures only
```tsx
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import FileUpload from "@/components/FileUpload";
import IndicatorsTable from "@/components/IndicatorsTable";
import PartnerOverview from "@/components/PartnerOverview";
import PartnerTechniciansSection from "@/components/PartnerTechniciansSection";
import ExportModal from "@/components/ExportModal";
import InteractiveBackground from "@/components/InteractiveBackground";
import FadeIn from "@/components/animations/FadeIn";
import { ReportResponse } from "@/types";
import {
  BarChart3,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Star,
  Frown,
  Network,
  Crop,
  Zap,
  Wrench,
  ClipboardCheck,
  Timer,
  Trash2,
  Loader2,
  ArrowLeft,
  DatabaseZap,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Globe2,
  Calendar,
  Building2,
  Download,
  Save,
  Undo2,
  SlidersHorizontal,
} from "lucide-react";
import {
  fetchReport,
  deleteReport,
  uploadRangFile,
  uploadSatcliFile,
  uploadPlainteFile,
  uploadPtoFile,
  uploadCadrageFile,
  uploadGemNokFile,
  uploadSavFile,
  uploadAuditFile,
  uploadReeFile,
  calculateAllBonuses,
  fetchSavedBonusConfig,
  saveBonusConfig,
  fetchPartnerKynsSummary,
  PartnerKynsSummary,
} from "@/services/api";
import { cn } from "@/lib/utils";

export type TargetItem = { min: string; max: string; bMin: string; bMax: string };

export const DEFAULT_TARGETS: Record<string, TargetItem> = {
  "PLP-A": { min: "94", max: "99", bMin: "-2", bMax: "3" },
  "PLP-B": { min: "92", max: "98", bMin: "-2", bMax: "3" },
  "PLP-C": { min: "91", max: "98", bMin: "-2", bMax: "3" },
  "Hotline-A": { min: "86", max: "93", bMin: "-2", bMax: "3" },
  "Hotline-B": { min: "79", max: "90", bMin: "-2", bMax: "3" },
  "Hotline-C": { min: "78", max: "85", bMin: "-2", bMax: "3" },
  "Construction-A": { min: "79", max: "87", bMin: "-2", bMax: "3" },
  "Construction-B": { min: "76", max: "86", bMin: "-2", bMax: "3" },
  "Construction-C": { min: "70", max: "80", bMin: "-2", bMax: "3" },
  "RANG2-A": { min: "70", max: "74", bMin: "-2", bMax: "3" },
  "RANG2-B": { min: "66", max: "77", bMin: "-2", bMax: "3" },
  "RANG2-C": { min: "60", max: "65", bMin: "-2", bMax: "3" },

  SATCLI_OK: { min: "88", max: "95", bMin: "-2", bMax: "3" },
  SATCLI_NOK: { min: "39", max: "59", bMin: "-2", bMax: "2" },
  PLAINTE: { min: "2", max: "0.5", bMin: "-2", bMax: "2" },
  GEM_NOK: { min: "80", max: "89", bMin: "-1", bMax: "1" },
  TNH: { min: "1.5", max: "0.5", bMin: "-2", bMax: "1" },
  CADRAGE: { min: "2", max: "1", bMin: "-2", bMax: "1" },
  INCOHERENCE_PTO: { min: "0.5", max: "0", bMin: "-2", bMax: "1" },

  SAV_PERF: { min: "81", max: "88", bMin: "-2", bMax: "2" },
  SAV_SECURISATION: { min: "3", max: "0", bMin: "-2", bMax: "2" },
  AUDIT: { min: "2", max: "0", bMin: "-1", bMax: "1" },
  SAV_SATCLI: { min: "10", max: "0", bMin: "-2", bMax: "2" },
  SAV_CCR: { min: "2", max: "1", bMin: "-3", bMax: "3" },
  REE: { min: "7", max: "2", bMin: "-2", bMax: "2" },
  SAV_TNH: { min: "5", max: "2", bMin: "-2", bMax: "1" },
};

const LOCAL_STORAGE_TARGETS_KEY = "cq_saved_bonus_targets_v1";

const cloneTargets = (src: Record<string, TargetItem>): Record<string, TargetItem> =>
  Object.fromEntries(Object.entries(src).map(([k, v]) => [k, { ...v }]));

const shiftYearMonth = (ym: string, deltaMonths: number): string => { … };

const valuesDiffer = (a: string | undefined, b: string | undefined): boolean => { … };

const buildBonusPayload = (targetsMap: Record<string, TargetItem>) => ( … );

export default function Home() { … }
```

### contratquality-front/src/services/api.ts · signatures only
```ts
import { ReportResponse } from "@/types";

const getApiBaseUrl = (): string => { … };

const extractErrorMessage = async (response: Response, fallback: string): Promise<string> => { … };

export const fetchReport = async (period: string): Promise<ReportResponse[]> => { … };

export const deleteReport = async (period: string) => { … };

export const fetchAvailablePeriods = async (): Promise<string[]> => { … };

export interface PeriodExportMeta {
  period: string;
  partnerCount: number;
  kynCount: number;
  hasData: boolean;
}

export const fetchPeriodExportMeta = async (period: string): Promise<PeriodExportMeta | null> => { … };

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
): Promise<Record<string, PartnerKynsSummary>> => { … };

export const fetchPartnerTechnicians = async (
  period: string,
  partner: string,
  configPayload?: any
): Promise<TechnicianSummaryItem[]> => { … };

const sanitizeXlsxFilename = (
  rawName: string | null | undefined,
  period: string,
  prefix = "ContratQualite_Complet_"
): string => { … };

const downloadExcelFromEndpoint = async (
  endpointPath: string,
  period: string,
  fallbackPrefix: string,
  configPayload?: any
): Promise<{ … }> => { … };

export const exportPeriodExcel = async (
  period: string,
  configPayload?: any
): Promise<{ … }> => { … };

export const exportPeriodKynExcel = async (
  period: string,
  configPayload?: any
): Promise<{ … }> => { … };

const uploadGeneric = async (endpoint: string, file: File, period: string): Promise<ReportResponse[]> => { … };

export const uploadRangFile = (file: File, period: string) => uploadGeneric("rang", file, period);
export const uploadSatcliFile = (file: File, period: string) => uploadGeneric("satcli", file, period);
export const uploadPlainteFile = (file: File, period: string) => uploadGeneric("plainte", file, period);
export const uploadPtoFile = (file: File, period: string) => uploadGeneric("pto", file, period);
export const uploadCadrageFile = (file: File, period: string) => uploadGeneric("cadrage", file, period);
export const uploadGemNokFile = (file: File, period: string) => uploadGeneric("gemnok", file, period);

export const uploadAuditFile = (file: File, period: string) => uploadGeneric("audit", file, period);
export const uploadReeFile = (file: File, period: string) => uploadGeneric("ree", file, period);
export const uploadSavFile = (file: File, period: string) => uploadGeneric("sav", file, period);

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

export const fetchSavedBonusConfig = async (): Promise<SavedBonusConfigDTO> => { … };

export const saveBonusConfig = async (configPayload: any): Promise<SavedBonusConfigDTO> => { … };

export const resetSavedBonusConfig = async (): Promise<SavedBonusConfigDTO> => { … };

export const calculateBonus = async (period: string, partner: string, configPayload: any) => { … };

export const calculateAllBonuses = async (period: string, configPayload: any) => { … };
```

### contratquality-front/src/types/index.ts
```ts
export interface IndicatorResult {
  num: number;
  denum: number;
  resultat: number;
}

export interface ReportResponse {
  id?: string;
  period?: string;
  partenaire?: string;

  perf_rang_1?: Record<string, Record<string, IndicatorResult>>;
  perf_rang_2?: Record<string, IndicatorResult>;
  tnh?: IndicatorResult;
  satcli_ok?: IndicatorResult;
  satcli_nok?: IndicatorResult;
  taux_plainte?: IndicatorResult;
  incoherence_pto?: IndicatorResult;
  cadrage?: IndicatorResult;
  gem_nok?: IndicatorResult;
  audit?: IndicatorResult;
  ree?: IndicatorResult;

  sav_satcli?: IndicatorResult;
  sav_securisation?: IndicatorResult;
  sav_tnh?: IndicatorResult;
  sav_ccr?: IndicatorResult;
  sav_perf?: IndicatorResult;

  perfRang1?: Record<string, Record<string, IndicatorResult>>;
  perfRang2?: Record<string, IndicatorResult>;
  satcliOk?: IndicatorResult;
  satcliNok?: IndicatorResult;
  tauxPlainte?: IndicatorResult;
  incoherencePto?: IndicatorResult;
  gemNok?: IndicatorResult;

  savSatcli?: IndicatorResult;
  savSecurisation?: IndicatorResult;
  savTnh?: IndicatorResult;
  savCcr?: IndicatorResult;
  savPerf?: IndicatorResult;
}
```

### patenaire/patenaire/src/main/java/com/cq/patenaire/PatenaireApplication.java
```java
@SpringBootApplication
public class PatenaireApplication {

	public static void main(String[] args) {
		SpringApplication.run(PatenaireApplication.class, args);
	}

}
```

### patenaire/src/main/java/com/cq/patenaire/PatenaireApplication.java
```java
@SpringBootApplication
public class PatenaireApplication {

	public static void main(String[] args) {
		SpringApplication.run(PatenaireApplication.class, args);
	}

}
```

### patenaire/src/main/java/com/cq/patenaire/controller/BonusController.java · signatures only
```java
@Slf4j
@RestController
@RequestMapping("/api/v1/bonus")
@CrossOrigin(origins = "*")
public class BonusController {

    private final BonusCalculationService bonusCalculationService;

    @Autowired
    public BonusController(BonusCalculationService bonusCalculationService) { … }

    @GetMapping("/config")
    public ResponseEntity<?> getSavedBonusConfig() { … }

    @PutMapping("/config")
    public ResponseEntity<?> saveBonusConfig(@RequestBody BonusConfigRequest configRequest) { … }

    @DeleteMapping("/config")
    public ResponseEntity<?> resetBonusConfig() { … }

    @PostMapping("/calculate/{period}/{partenaire}")
    public ResponseEntity<?> calculateBonus(
            @PathVariable String period,
            @PathVariable String partenaire,
            @RequestBody BonusConfigRequest configRequest) { … }

    @PostMapping("/calculate-all/{period}")
    public ResponseEntity<?> calculateAllBonus(
            @PathVariable String period,
            @RequestBody BonusConfigRequest configRequest) { … }
}
```

### patenaire/src/main/java/com/cq/patenaire/controller/ExcelController.java · signatures only
```java
@Slf4j
@RestController
@RequestMapping("/api/v1/excel")
@CrossOrigin(origins = "*", exposedHeaders = {"Content-Disposition"})
public class ExcelController {

    private final ExcelProcessingService excelProcessingService;
    private final ExcelExportService excelExportService;
    private final PartnerKynExcelExportService partnerKynExcelExportService;

    public ExcelController(ExcelProcessingService excelProcessingService, ExcelExportService excelExportService) { … }

    @Autowired
    public ExcelController(
            ExcelProcessingService excelProcessingService,
            ExcelExportService excelExportService,
            PartnerKynExcelExportService partnerKynExcelExportService
    ) { … }

    @GetMapping("/periods")
    public ResponseEntity<List<String>> getAvailablePeriods() { … }

    @GetMapping("/period-meta/{period}")
    public ResponseEntity<Map<String, Object>> getPeriodMeta(@PathVariable String period) { … }

    @GetMapping("/partner-kyns/{period}")
    public ResponseEntity<?> getPartnerKynsSummary(@PathVariable String period) { … }

    @PostMapping("/technicians/{period}/{partenaire}")
    public ResponseEntity<?> getPartnerTechnicians(
            @PathVariable String period,
            @PathVariable String partenaire,
            @RequestBody(required = false) BonusConfigRequest configRequest
    ) { … }

    @GetMapping("/technicians/{period}/{partenaire}")
    public ResponseEntity<?> getPartnerTechniciansDefault(
            @PathVariable String period,
            @PathVariable String partenaire
    ) { … }

    @GetMapping("/report/{period}")
    public ResponseEntity<List<MonthlyReport>> getReport(@PathVariable String period) { … }

    @PostMapping("/export/{period}")
    public ResponseEntity<?> exportPeriodExcel(
            @PathVariable String period,
            @RequestBody(required = false) BonusConfigRequest configRequest
    ) { … }

    @GetMapping("/export/{period}")
    public ResponseEntity<?> exportPeriodExcelDefault(@PathVariable String period) { … }

    @PostMapping("/export-kyn/{period}")
    public ResponseEntity<?> exportPeriodPartnerKynExcel(
            @PathVariable String period,
            @RequestBody(required = false) BonusConfigRequest configRequest
    ) { … }

    @GetMapping("/export-kyn/{period}")
    public ResponseEntity<?> exportPeriodPartnerKynExcelDefault(@PathVariable String period) { … }

    private ResponseEntity<?> buildExportResponse(String period, BonusConfigRequest configRequest, boolean partnerKynMode) { … }

    @DeleteMapping("/report/{period}")
    public ResponseEntity<?> deleteReport(@PathVariable String period) { … }

    @PostMapping("/upload/rang")
    public ResponseEntity<?> uploadRangFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { … }

    @PostMapping("/upload/satcli")
    public ResponseEntity<?> uploadSatcliFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { … }

    @PostMapping("/upload/plainte")
    public ResponseEntity<?> uploadPlainteFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { … }

    @PostMapping("/upload/pto")
    public ResponseEntity<?> uploadPtoFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { … }

    @PostMapping("/upload/cadrage")
    public ResponseEntity<?> uploadCadrageFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { … }

    @PostMapping("/upload/gemnok")
    public ResponseEntity<?> uploadGemNokFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { … }

    @PostMapping("/upload/audit")
    public ResponseEntity<?> uploadAuditFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { … }

    @PostMapping("/upload/ree")
    public ResponseEntity<?> uploadReeFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { … }

    @PostMapping("/upload/sav")
    public ResponseEntity<?> uploadSavFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { … }

    private ResponseEntity<?> handleUpload(MultipartFile file, String period, String type) { … }
}
```

### patenaire/src/main/java/com/cq/patenaire/entity/BonusParameterSettings.java
```java
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "bonus_parameter_settings")
public class BonusParameterSettings {

    @Id
    @JsonProperty("id")
    private String id = "DEFAULT";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    @JsonProperty("targets")
    private Map<String, BonusTargetConfig> targets = new HashMap<>();

    @JsonProperty("updatedAt")
    private String updatedAt;
}
```

### patenaire/src/main/java/com/cq/patenaire/entity/KpiReportData.java
```java
public interface KpiReportData {

    Map<String, Map<String, IndicatorResult>> getPerfRang1();
    void setPerfRang1(Map<String, Map<String, IndicatorResult>> perfRang1);

    Map<String, IndicatorResult> getPerfRang2();
    void setPerfRang2(Map<String, IndicatorResult> perfRang2);

    IndicatorResult getTnh();
    void setTnh(IndicatorResult tnh);

    IndicatorResult getSatcliOk();
    void setSatcliOk(IndicatorResult satcliOk);

    IndicatorResult getSatcliNok();
    void setSatcliNok(IndicatorResult satcliNok);

    IndicatorResult getTauxPlainte();
    void setTauxPlainte(IndicatorResult tauxPlainte);

    IndicatorResult getIncoherencePto();
    void setIncoherencePto(IndicatorResult incoherencePto);

    IndicatorResult getCadrage();
    void setCadrage(IndicatorResult cadrage);

    IndicatorResult getGemNok();
    void setGemNok(IndicatorResult gemNok);

    IndicatorResult getAudit();
    void setAudit(IndicatorResult audit);

    IndicatorResult getRee();
    void setRee(IndicatorResult ree);

    IndicatorResult getSavSatcli();
    void setSavSatcli(IndicatorResult savSatcli);

    IndicatorResult getSavSecurisation();
    void setSavSecurisation(IndicatorResult savSecurisation);

    IndicatorResult getSavTnh();
    void setSavTnh(IndicatorResult savTnh);

    IndicatorResult getSavCcr();
    void setSavCcr(IndicatorResult savCcr);

    IndicatorResult getSavPerf();
    void setSavPerf(IndicatorResult savPerf);

    void initDefaults();
}
```

### patenaire/src/main/java/com/cq/patenaire/entity/MonthlyReport.java · signatures only
```java
@Data
@Entity
@Table(name = "monthly_reports")
public class MonthlyReport implements KpiReportData {

    @Id
    private String id;

    private String period;
    private String partenaire;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, Map<String, IndicatorResult>> perfRang1 = new HashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, IndicatorResult> perfRang2 = new HashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult tnh;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult satcliOk;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult satcliNok;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult tauxPlainte;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult incoherencePto;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult cadrage;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult gemNok;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult audit;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult ree;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savSatcli;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savSecurisation;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savTnh;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savCcr;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savPerf;

    public MonthlyReport() { … }

    public MonthlyReport(String period, String partenaire) { … }

    public void initDefaults() { … }
}
```

### patenaire/src/main/java/com/cq/patenaire/entity/TechnicianMonthlyReport.java · signatures only
```java
@Data
@Entity
@Table(
        name = "technician_monthly_reports",
        indexes = {
                @Index(name = "idx_tech_monthly_period", columnList = "period"),
                @Index(name = "idx_tech_monthly_period_partner", columnList = "period, partenaire")
        }
)
public class TechnicianMonthlyReport implements KpiReportData {

    @Id
    private String id;

    private String period;
    private String partenaire;
    private String kyn;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, Map<String, IndicatorResult>> perfRang1 = new HashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, IndicatorResult> perfRang2 = new HashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult tnh;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult satcliOk;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult satcliNok;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult tauxPlainte;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult incoherencePto;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult cadrage;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult gemNok;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult audit;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult ree;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savSatcli;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savSecurisation;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savTnh;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savCcr;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savPerf;

    public TechnicianMonthlyReport() { … }

    public TechnicianMonthlyReport(String period, String partenaire, String kyn) { … }

    @Override
    public void initDefaults() { … }
}
```

### patenaire/src/main/java/com/cq/patenaire/service/BonusCalculationService.java · signatures only
```java
@Slf4j
@Service
public class BonusCalculationService {

    private static final String SETTINGS_ID = "DEFAULT";

    private final MonthlyReportRepository repository;
    private final BonusParameterSettingsRepository settingsRepository;

    public BonusCalculationService(MonthlyReportRepository repository) { … }

    @Autowired
    public BonusCalculationService(
            MonthlyReportRepository repository,
            BonusParameterSettingsRepository settingsRepository
    ) { … }

    public SavedBonusConfigResponse getSavedConfig() { … }

    public SavedBonusConfigResponse saveConfig(BonusConfigRequest config) { … }

    public SavedBonusConfigResponse resetSavedConfig() { … }

    public Map<String, BonusResultItem> calculateBonus(String periodId, BonusConfigRequest config) { … }

    public Map<String, Map<String, BonusResultItem>> calculateBonusForAll(String period, BonusConfigRequest config) { … }

    public Map<String, BonusResultItem> calculateBonusForReport(KpiReportData report, BonusConfigRequest config) { … }

    private Map<String, BonusResultItem> calculateBonusInternal(KpiReportData report, BonusConfigRequest config) { … }

    private double calculateTotalDenumR1(KpiReportData report) { … }

    private double calculateTotalDenumR2(KpiReportData report) { … }

    private IndicatorResult getIndicatorStat(KpiReportData report, String indicatorId) { … }
}
```

### patenaire/src/main/java/com/cq/patenaire/service/KyntusApiService.java · signatures only
```java
@Slf4j
@Service
public class KyntusApiService {

    private static final String API_URL = "https://kyntus.fr/loadListeTICCQ.php";
    private static final long CACHE_TTL_MS = 10 * 60 * 1000L;

    public record KynTechProfile(
            String kyn,
            String entreprise,
            String nomComplet,
            String etat
    ) {}

    private final ObjectMapper objectMapper = new ObjectMapper();
    private volatile Map<String, String> cachedPartners = Collections.emptyMap();
    private volatile Map<String, KynTechProfile> cachedProfiles = Collections.emptyMap();
    private volatile Map<String, List<KynTechProfile>> cachedByPartner = Collections.emptyMap();
    private volatile long lastFetchTimestamp = 0L;

    public Map<String, String> getAllPartners() { … }

    public Map<String, KynTechProfile> getAllTechProfiles() { … }

    public Map<String, List<KynTechProfile>> getTechProfilesByPartner() { … }

    private void ensureCacheLoaded() { … }

    private String extractFullName(Map<String, Object> item) { … }

    private String getFieldIgnoreCase(Map<String, Object> item, String... candidateKeys) { … }
}
```
## Not included
- omitted (budget): 45 files — see `[omitted]` in Structure

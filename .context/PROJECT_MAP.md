# Project: contratqualitypartenaire
_llm_extractor v3.0 · 2026-11-28 12:34 · 25 files · ~8,330 tokens_

> **How to read:** comments and import/using/package lines are stripped; files marked `[sig]` show signatures only: `{ … }` / `...` = body omitted; `[omitted]` = exists in the project but left out (token budget); `***` = redacted secret.

## Overview
**Stack:** Next.js 16, React 19, Three.js, R3F, Tailwind, TypeScript, Framer Motion
**Files:** java 16, tsx 10, md 4, ts 4, yaml 3, dockerfile 2, js 2, json 2, xml 2, css 1, properties 1
**Manifests:**
- `contratquality-front/package.json` — scripts: dev=`next dev -p 3118` | build=`next build` | start=`next start -p 3118` | lint=`next lint` · deps: @react-three/drei@10.7.8, @react-three/fiber@9.7.0, @types/three@0.186.0, clsx@2.1.1, framer-motion@13.3.0, lucide-react@1.46.0, next@16.3.5, react@19.2.8, react-dom@19.2.8, tailwind-merge@3.7.0, three@0.186.0 · devDeps: @tailwindcss/postcss, @types/node, @types/react, @types/react-dom, eslint, eslint-config-next, tailwindcss, typescript

### API endpoints
- **BonusController**: POST /api/v1/bonus/calculate/{period}/{partenaire} (calculateBonus) · POST /api/v1/bonus/calculate-all/{period} (calculateAllBonus)
- **ExcelController**: GET /api/v1/excel/report/{period} (getReport) · DELETE /api/v1/excel/report/{period} (deleteReport) · POST /api/v1/excel/upload/rang (uploadRangFile) · POST /api/v1/excel/upload/satcli (uploadSatcliFile) · POST /api/v1/excel/upload/plainte (uploadPlainteFile) · POST /api/v1/excel/upload/pto (uploadPtoFile) · POST /api/v1/excel/upload/cadrage (uploadCadrageFile) · POST /api/v1/excel/upload/gemnok (uploadGemNokFile) · POST /api/v1/excel/upload/audit (uploadAuditFile) · POST /api/v1/excel/upload/ree (uploadReeFile) · POST /api/v1/excel/upload/sav (uploadSavFile)

### Front routes
- pages: `/`

### Data models
MonthlyReport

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
      components/ (8 files omitted)
      lib/
        utils.ts
      services/
        api.ts [sig]
      types/
        index.ts
    README.md
    eslint.config.mjs
    next.config.ts
    postcss.config.mjs
    … +5 files omitted
  patenaire/
    patenaire/
      src/
        main/
          java/com/cq/patenaire/
            PatenaireApplication.java
          resources/
            application.properties
        test/java/com/cq/patenaire/ (1 files omitted)
      pom.xml [omitted]
    src/
      main/
        java/com/cq/patenaire/
          controller/
            BonusController.java [sig]
            ExcelController.java [sig]
          dto/
            BonusConfigRequest.java
            BonusResultItem.java
            BonusTargetConfig.java
            IndicatorResult.java [sig]
            ReportResponse.java
          entity/
            MonthlyReport.java [sig]
          repository/
            MonthlyReportRepository.java
          service/
            BonusCalculationService.java [sig]
            ExcelProcessingService.java [sig]
            KyntusApiService.java [sig]
          PatenaireApplication.java
        resources/
          application.yml
      test/java/com/cq/patenaire/service/ (1 files omitted)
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

### contratquality-front/eslint.config.mjs
```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
```

### contratquality-front/next.config.ts
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
```

### contratquality-front/postcss.config.mjs
```js
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
```

### contratquality-front/src/app/layout.tsx · signatures only
```tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ContratQualité Partenaire | Pilotage KPI & Bonus FTTH",
  description: "Plateforme de pilotage qualité, injection des sources RACC & SAV et simulation des bonus partenaires.",
};

export default function RootLayout({ children }: LayoutProps<"/">) { … }
```

### contratquality-front/src/app/page.tsx · signatures only
```tsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import FileUpload from "@/components/FileUpload";
import IndicatorsTable from "@/components/IndicatorsTable";
import PartnerOverview from "@/components/PartnerOverview";
import InteractiveBackground from "@/components/InteractiveBackground";
import FadeIn from "@/components/animations/FadeIn";
import SlideUp from "@/components/animations/SlideUp";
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
  Check,
  X,
  Globe2,
  Calendar,
  Sparkles,
  Building2,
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
} from "@/services/api";
import { cn } from "@/lib/utils";

export const DEFAULT_TARGETS: Record<string, { min: string; max: string; bMin: string; bMax: string }> = {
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

export default function Home() { … }
```

### contratquality-front/src/lib/utils.ts
```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

### contratquality-front/src/services/api.ts · signatures only
```ts
import { ReportResponse } from "@/types";

const getApiBaseUrl = (): string => { … };

const extractErrorMessage = async (response: Response, fallback: string): Promise<string> => { … };

export const fetchReport = async (period: string): Promise<ReportResponse[]> => { … };

export const deleteReport = async (period: string) => { … };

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

### patenaire/patenaire/src/main/resources/application.properties
```properties
spring.application.name=patenaire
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
@CrossOrigin(origins = "*")
public class ExcelController {

    private final ExcelProcessingService excelProcessingService;

    @Autowired
    public ExcelController(ExcelProcessingService excelProcessingService) { … }

    @GetMapping("/report/{period}")
    public ResponseEntity<List<MonthlyReport>> getReport(@PathVariable String period) { … }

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

### patenaire/src/main/java/com/cq/patenaire/dto/BonusConfigRequest.java
```java
@Data
public class BonusConfigRequest {

    @JsonProperty("bonusMin")
    private double bonusMin;

    @JsonProperty("bonusMax")
    private double bonusMax;

    @JsonProperty("facteurG29")
    private double facteurG29;

    @JsonProperty("facteurG44")
    private double facteurG44;

    @JsonProperty("facteurG45")
    private double facteurG45;

    @JsonProperty("facteurG46")
    private double facteurG46;

    private Map<String, BonusTargetConfig> targets;
}
```

### patenaire/src/main/java/com/cq/patenaire/dto/BonusResultItem.java
```java
@Data
@AllArgsConstructor
public class BonusResultItem {

    @JsonProperty("indicatorId")
    private String indicatorId;

    @JsonProperty("resultat")
    private double resultat;

    @JsonProperty("pdm")
    private double pdm;

    @JsonProperty("bonusCalcule")
    private double bonusCalcule;
}
```

### patenaire/src/main/java/com/cq/patenaire/dto/BonusTargetConfig.java
```java
@Data
public class BonusTargetConfig {

    @JsonProperty("pointMin")
    private double pointMin;

    @JsonProperty("pointMax")
    private double pointMax;

    @JsonProperty("bonusMin")
    private Double bonusMin;

    @JsonProperty("bonusMax")
    private Double bonusMax;
}
```

### patenaire/src/main/java/com/cq/patenaire/dto/IndicatorResult.java · signatures only
```java
@Data
@NoArgsConstructor
@AllArgsConstructor
public class IndicatorResult implements Serializable {
    private int num;
    private int denum;
    private double resultat;

    public void calculateResult() { … }
}
```

### patenaire/src/main/java/com/cq/patenaire/dto/ReportResponse.java
```java
@Data
public class ReportResponse {

    private Map<String, Map<String, IndicatorResult>> perfRang1;
    private Map<String, IndicatorResult> perfRang2;
    private IndicatorResult tnh;

    private IndicatorResult satcliOk;
    private IndicatorResult satcliNok;
}
```

### patenaire/src/main/java/com/cq/patenaire/entity/MonthlyReport.java · signatures only
```java
@Data
@Entity
@Table(name = "monthly_reports")
public class MonthlyReport {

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

### patenaire/src/main/java/com/cq/patenaire/repository/MonthlyReportRepository.java
```java
@Repository
public interface MonthlyReportRepository extends JpaRepository<MonthlyReport, String> {
    List<MonthlyReport> findByPeriod(String period);
}
```

### patenaire/src/main/java/com/cq/patenaire/service/BonusCalculationService.java · signatures only
```java
@Slf4j
@Service
public class BonusCalculationService {

    private final MonthlyReportRepository repository;

    public BonusCalculationService(MonthlyReportRepository repository) { … }

    public Map<String, BonusResultItem> calculateBonus(String periodId, BonusConfigRequest config) { … }

    public Map<String, Map<String, BonusResultItem>> calculateBonusForAll(String period, BonusConfigRequest config) { … }

    private Map<String, BonusResultItem> calculateBonusInternal(MonthlyReport report, BonusConfigRequest config) { … }

    private double calculateTotalDenumR1(MonthlyReport report) { … }

    private double calculateTotalDenumR2(MonthlyReport report) { … }

    private IndicatorResult getIndicatorStat(MonthlyReport report, String indicatorId) { … }
}
```

### patenaire/src/main/java/com/cq/patenaire/service/ExcelProcessingService.java · signatures only
```java
@Slf4j
@Service
public class ExcelProcessingService {

    static {
        ZipSecureFile.setMinInflateRatio(0.0);
        IOUtils.setByteArrayMaxOverride(Integer.MAX_VALUE);
    }

    private static final Pattern ZONE_EXPLICIT_PATTERN = Pattern.compile("(?i)\\bZONE[\\s_:-]*([ABC])\\b");
    private static final Pattern ZONE_LETTER_PATTERN = Pattern.compile("(?i)\\b([ABC])\\b");
    private static final Set<String> INVALID_TECH_VALUES = Set.of(
            "", "#n/a", "n/a", "na", "null", "none", "undefined", "#ref!", "#value!", "#name?", "-"
    );

    private final MonthlyReportRepository repository;
    private final KyntusApiService kyntusApiService;

    public ExcelProcessingService(MonthlyReportRepository repository, KyntusApiService kyntusApiService) { … }

    public List<MonthlyReport> getReportsByPeriod(String period) { … }

    @Transactional
    public void deleteReportsByPeriod(String period) { … }

    private Map<String, MonthlyReport> loadAllReportsForPeriod(String period) { … }

    private List<MonthlyReport> saveAndReturn(Map<String, MonthlyReport> reports) { … }

    private String extractPartner(RecordRow row, Map<String, String> allPartners) { … }

    private static boolean isValidTechValue(String s) { … }

    public List<MonthlyReport> processRangFile(MultipartFile file, String period) throws Exception { … }

    public List<MonthlyReport> processSatcliFile(MultipartFile file, String period) throws Exception { … }

    public List<MonthlyReport> processPlainteFile(MultipartFile file, String period) throws Exception { … }

    public List<MonthlyReport> processPtoFile(MultipartFile file, String period) throws Exception { … }

    public List<MonthlyReport> processCadrageFile(MultipartFile file, String period) throws Exception { … }

    public List<MonthlyReport> processGemNokFile(MultipartFile file, String period) throws Exception { … }

    public List<MonthlyReport> processSavFile(MultipartFile file, String period) throws Exception { … }

    public List<MonthlyReport> processAuditFile(MultipartFile file, String period) throws Exception { … }

    public List<MonthlyReport> processReeFile(MultipartFile file, String period) throws Exception { … }

    private List<MonthlyReport> processPercentileFile(MultipartFile file, String period, String type) throws Exception { … }

    private void updatePtoCadrage(String valRaw, MonthlyReport report, String type) { … }

    private void updateGemNok(String tvcRaw, String flgGemRaw, String statutCrRaw, MonthlyReport report) { … }

    private void updateSavRow(RecordRow row, MonthlyReport report) { … }

    private void extractAndComputeRowRang(String zoneStatutRaw, String rangRdvRaw, String statutCrRaw, String motfKoRaw, MonthlyReport report) { … }

    private String extractZoneFromStatut(String zoneStatutRaw) { … }

    private void extractAndComputeRowSatcli(String statutCrRaw, String valrNotGlblRaw, MonthlyReport report) { … }

    private double calculate90thPercentile(List<Double> values) { … }

    private void calculateFinalResults(MonthlyReport report) { … }

    private interface RecordProcessor {
        void process(RecordRow row);
    }

    private void processGenericFile(MultipartFile file, boolean allMatchingSheets, String expectedCompactCol, RecordProcessor processor) throws Exception { … }

    private void processXlsxStreaming(File file, boolean allMatchingSheets, String expectedCompactCol, RecordProcessor processor) throws Exception { … }

    private static class StopSheetEarlyException extends RuntimeException {
        @Serial
        private static final long serialVersionUID = 1L;
    }

    private boolean parseSingleXlsxSheet(
            InputStream sheetStream,
            StylesTable styles,
            ReadOnlySharedStringsTable strings,
            DataFormatter formatter,
            String expectedCompactCol,
            boolean acceptEvenWithoutExpectedCol,
            RecordProcessor processor
    ) throws Exception { … }

    private void processLegacyXls(File file, boolean allMatchingSheets, String expectedCompactCol, RecordProcessor processor) throws Exception { … }

    private void processCsvTolerant(Path csvPath, String expectedCompactCol, RecordProcessor processor) throws Exception { … }

    private Charset detectCharset(Path path) throws IOException { … }

    private char detectCsvDelimiter(Path path, Charset charset) throws IOException { … }

    private List<String> readNextCsvRow(Reader reader, char delimiter) throws IOException { … }

    private static final class HeaderIndex {
        private final Map<String, List<Integer>> cleanMap = new LinkedHashMap<>();
        private final Map<String, List<Integer>> compactMap = new LinkedHashMap<>();
        private final List<Integer> techCandidateCols = new ArrayList<>();

        HeaderIndex(List<String> rawHeaders) { … }

        boolean hasCompactOrContains(String compactTargetsPipeSeparated) { … }
    }

    private static final class RecordRow {
        private final HeaderIndex headerIndex;
        private final List<String> values;

        RecordRow(HeaderIndex headerIndex, List<String> values) { … }

        boolean isBlank() { … }

        String getExact(String... names) { … }

        String getContains(String... fragments) { … }

        List<String> getTechCandidates() { … }

        private String firstNonEmpty(List<Integer> indices) { … }
    }

    private static String cleanHeaderName(String header) { … }

    private static String compactKey(String header) { … }

    private static boolean isBlankStr(String s) { … }

    private static Double parseOptionalDouble(String raw) { … }

    private static int parseColIndex(String cellRef, int fallbackNextCol) { … }

    private static String getCellValueAsString(Cell cell) { … }
}
```

### patenaire/src/main/java/com/cq/patenaire/service/KyntusApiService.java · signatures only
```java
@Slf4j
@Service
public class KyntusApiService {

    private static final String API_URL = "https://kyntus.fr/loadListeTICCQ.php";
    private static final long CACHE_TTL_MS = 10 * 60 * 1000L;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private volatile Map<String, String> cachedPartners = Collections.emptyMap();
    private volatile long lastFetchTimestamp = 0L;

    public Map<String, String> getAllPartners() { … }
}
```

### patenaire/src/main/resources/application.yml
```yaml
server:
  port: ${SERVER_PORT:6355}
  tomcat:
    max-swallow-size: -1
    max-http-form-post-size: 500MB

spring:
  application:
    name: contratquality-partenaire

  datasource:
    url: ${SPRING_DATASOURCE_URL:jdbc:postgresql://localhost:5432/cqpartenaire_db}
    username: ${SPRING_DATASOURCE_USERNAME:postgres}
    password: ${SPRING_DATASOURCE_PASSWORD:password}
    driver-class-name: org.postgresql.Driver

  jpa:
    hibernate:
      ddl-auto: update
    show-sql: false
    properties:
      hibernate:
        format_sql: false
        dialect: org.hibernate.dialect.PostgreSQLDialect
        jdbc.batch_size: 400
        order_inserts: true
        order_updates: true
        jdbc.batch_versioned_data: true

  servlet:
    multipart:
      enabled: true
      max-file-size: 500MB
      max-request-size: 500MB

  jackson:
    property-naming-strategy: SNAKE_CASE

kyntus:
  php-api:
    base-url: ${KYNTUS_PHP_API_BASE_URL:https://bytel.kyntus.fr}
    sync-key: ${KYNTUS_PHP_API_SYNC_KEY:KYNTUS_SUPER_SECRET_SYNC_KEY_2026_!@#}
```
## Not included
- omitted (budget): 22 files — see `[omitted]` in Structure

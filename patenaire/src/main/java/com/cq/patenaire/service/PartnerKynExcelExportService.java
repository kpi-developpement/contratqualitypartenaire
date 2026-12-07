package com.cq.patenaire.service;

import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.dto.BonusResultItem;
import com.cq.patenaire.dto.IndicatorResult;
import com.cq.patenaire.dto.TechnicianSummaryDto;
import com.cq.patenaire.entity.KpiReportData;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.entity.TechnicianMonthlyReport;
import com.cq.patenaire.repository.MonthlyReportRepository;
import com.cq.patenaire.repository.TechnicianMonthlyReportRepository;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Generates the dedicated 2-sheet ("RACC" and "SAV") Partner + KYN hierarchical
 * Excel matrix export, and provides per-partner KYN directory & performance APIs.
 */
@Slf4j
@Service
public class PartnerKynExcelExportService {

    private final MonthlyReportRepository monthlyReportRepository;
    private final TechnicianMonthlyReportRepository techReportRepository;
    private final BonusCalculationService bonusCalculationService;
    private final ExcelExportService excelExportService;
    private final KyntusApiService kyntusApiService;

    public PartnerKynExcelExportService(
            MonthlyReportRepository monthlyReportRepository,
            TechnicianMonthlyReportRepository techReportRepository,
            BonusCalculationService bonusCalculationService,
            ExcelExportService excelExportService
    ) {
        this(monthlyReportRepository, techReportRepository, bonusCalculationService, excelExportService, null);
    }

    @Autowired
    public PartnerKynExcelExportService(
            MonthlyReportRepository monthlyReportRepository,
            TechnicianMonthlyReportRepository techReportRepository,
            BonusCalculationService bonusCalculationService,
            ExcelExportService excelExportService,
            KyntusApiService kyntusApiService
    ) {
        this.monthlyReportRepository = monthlyReportRepository;
        this.techReportRepository = techReportRepository;
        this.bonusCalculationService = bonusCalculationService;
        this.excelExportService = excelExportService;
        this.kyntusApiService = kyntusApiService;
    }

    private record IndicatorCol(
            String id,
            String groupTitle,
            String groupFamily,
            boolean isRaw
    ) {}

    // Sheet 1: RACC (19 indicators — 7 Quality KPIs first for immediate visibility, then 9 Rang 1 + 3 Rang 2)
    private static final List<IndicatorCol> RACC_COLUMNS = List.of(
            new IndicatorCol("SATCLI_OK", "SATCLI OK", "QUALITY", false),
            new IndicatorCol("SATCLI_NOK", "SATCLI NOK", "QUALITY", false),
            new IndicatorCol("PLAINTE", "Taux de Plainte", "QUALITY", false),
            new IndicatorCol("GEM_NOK", "GEM → TVC", "QUALITY", false),
            new IndicatorCol("TNH", "TNH RACC", "QUALITY", false),
            new IndicatorCol("CADRAGE", "Cadrage Photo", "QUALITY", false),
            new IndicatorCol("INCOHERENCE_PTO", "Incohérence PTO", "QUALITY", false),
            new IndicatorCol("PLP-A", "PLP • Zone A", "RANG1", false),
            new IndicatorCol("PLP-B", "PLP • Zone B", "RANG1", false),
            new IndicatorCol("PLP-C", "PLP • Zone C", "RANG1", false),
            new IndicatorCol("Hotline-A", "Hotline • Zone A", "RANG1", false),
            new IndicatorCol("Hotline-B", "Hotline • Zone B", "RANG1", false),
            new IndicatorCol("Hotline-C", "Hotline • Zone C", "RANG1", false),
            new IndicatorCol("Construction-A", "Const. • Zone A", "RANG1", false),
            new IndicatorCol("Construction-B", "Const. • Zone B", "RANG1", false),
            new IndicatorCol("Construction-C", "Const. • Zone C", "RANG1", false),
            new IndicatorCol("RANG2-A", "Rang 2 • Zone A", "RANG2", false),
            new IndicatorCol("RANG2-B", "Rang 2 • Zone B", "RANG2", false),
            new IndicatorCol("RANG2-C", "Rang 2 • Zone C", "RANG2", false)
    );

    // Sheet 2: SAV (7 indicators)
    private static final List<IndicatorCol> SAV_COLUMNS = List.of(
            new IndicatorCol("SAV_PERF", "SAV CR OK", "SAV", false),
            new IndicatorCol("SAV_SECURISATION", "Sécurisation RDV", "SAV", false),
            new IndicatorCol("AUDIT", "Audit (90e cent.)", "SAV", true),
            new IndicatorCol("SAV_SATCLI", "SATCLI SAV", "SAV", false),
            new IndicatorCol("SAV_CCR", "Conformité CR", "SAV", false),
            new IndicatorCol("REE", "REE (90e cent.)", "SAV", true),
            new IndicatorCol("SAV_TNH", "TNH SAV", "SAV", false)
    );

    public Map<String, Object> getPeriodExportMeta(String period) {
        List<MonthlyReport> reports = monthlyReportRepository.findByPeriod(period);
        long partnerCount = reports.stream()
                .map(r -> r.getPartenaire() == null || r.getPartenaire().isBlank() ? "GLOBAL" : r.getPartenaire())
                .filter(p -> !"GLOBAL".equalsIgnoreCase(p))
                .distinct()
                .count();
        long kynCount = techReportRepository != null ? techReportRepository.countByPeriod(period) : 0L;

        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("period", period);
        meta.put("partnerCount", partnerCount);
        meta.put("kynCount", kynCount);
        meta.put("hasData", !reports.isEmpty());
        return meta;
    }

    /**
     * Returns a lightweight per-partner KYN directory map for the overview table/cards,
     * merging period DB technician records with the live Kyntus technician directory so
     * every partner's KYNs are visible immediately.
     */
    public Map<String, Map<String, Object>> getPartnerKynsSummary(String period) {
        List<MonthlyReport> reports = monthlyReportRepository.findByPeriod(period);
        List<TechnicianMonthlyReport> techReports = techReportRepository != null
                ? techReportRepository.findByPeriod(period)
                : Collections.emptyList();

        Map<String, KyntusApiService.KynTechProfile> allProfiles = kyntusApiService != null
                ? kyntusApiService.getAllTechProfiles()
                : Collections.emptyMap();
        Map<String, List<KyntusApiService.KynTechProfile>> profilesByPartner = kyntusApiService != null
                ? kyntusApiService.getTechProfilesByPartner()
                : Collections.emptyMap();

        // Collect all partner names present in this period
        Set<String> partnerNames = new LinkedHashSet<>();
        for (MonthlyReport r : reports) {
            String p = (r.getPartenaire() == null || r.getPartenaire().isBlank()) ? "GLOBAL" : r.getPartenaire();
            if (!"GLOBAL".equalsIgnoreCase(p)) partnerNames.add(p);
        }

        // Index period DB tech reports by partner -> kyn
        Map<String, Map<String, TechnicianMonthlyReport>> dbTechByPartner = new HashMap<>();
        for (TechnicianMonthlyReport t : techReports) {
            String p = (t.getPartenaire() == null || t.getPartenaire().isBlank()) ? "INCONNU" : t.getPartenaire();
            partnerNames.add(p);
            if (t.getKyn() != null && !t.getKyn().isBlank()) {
                dbTechByPartner.computeIfAbsent(p, k -> new LinkedHashMap<>()).put(t.getKyn().toUpperCase(), t);
            }
        }

        Map<String, Map<String, Object>> result = new LinkedHashMap<>();
        for (String partner : partnerNames) {
            Map<String, Map<String, Object>> kynEntries = new LinkedHashMap<>();
            Map<String, TechnicianMonthlyReport> dbMap = dbTechByPartner.getOrDefault(partner, Collections.emptyMap());

            // 1. Add KYNs active in this period's uploaded files first
            for (Map.Entry<String, TechnicianMonthlyReport> e : dbMap.entrySet()) {
                String kyn = e.getKey();
                TechnicianMonthlyReport tr = e.getValue();
                boolean hasActivity = hasAnyDataForColumns(tr, RACC_COLUMNS) || hasAnyDataForColumns(tr, SAV_COLUMNS);
                KyntusApiService.KynTechProfile prof = allProfiles.get(kyn);
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("kyn", kyn);
                item.put("nom", prof != null ? prof.nomComplet() : "");
                item.put("etat", prof != null ? prof.etat() : "Actif");
                item.put("hasActivity", hasActivity);
                kynEntries.put(kyn, item);
            }

            // 2. Merge registered KYNs from Kyntus API directory for this partner
            List<KyntusApiService.KynTechProfile> dirList = profilesByPartner.getOrDefault(partner, Collections.emptyList());
            for (KyntusApiService.KynTechProfile prof : dirList) {
                kynEntries.computeIfAbsent(prof.kyn().toUpperCase(), k -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("kyn", k);
                    item.put("nom", prof.nomComplet());
                    item.put("etat", prof.etat());
                    item.put("hasActivity", false);
                    return item;
                });
            }

            List<Map<String, Object>> sortedList = new ArrayList<>(kynEntries.values());
            sortedList.sort((a, b) -> {
                boolean aAct = Boolean.TRUE.equals(a.get("hasActivity"));
                boolean bAct = Boolean.TRUE.equals(b.get("hasActivity"));
                if (aAct != bAct) return aAct ? -1 : 1;
                boolean aStat = "Actif".equalsIgnoreCase(String.valueOf(a.get("etat")));
                boolean bStat = "Actif".equalsIgnoreCase(String.valueOf(b.get("etat")));
                if (aStat != bStat) return aStat ? -1 : 1;
                return String.valueOf(a.get("kyn")).compareToIgnoreCase(String.valueOf(b.get("kyn")));
            });

            long monthActiveCount = sortedList.stream().filter(x -> Boolean.TRUE.equals(x.get("hasActivity"))).count();
            long actifStatusCount = sortedList.stream().filter(x -> "Actif".equalsIgnoreCase(String.valueOf(x.get("etat")))).count();

            Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("count", sortedList.size());
            summary.put("activeMonthCount", monthActiveCount);
            summary.put("actifCount", actifStatusCount);
            summary.put("kyns", sortedList);
            result.put(partner, summary);
        }
        return result;
    }

    /**
     * Returns detailed technician (KYN) metrics, names, status, volumes, and bonuses
     * for a specific partner (or "GLOBAL" for all partners) in the given period.
     */
    public List<TechnicianSummaryDto> getPartnerTechnicians(
            String period,
            String partenaire,
            BonusConfigRequest configRequest
    ) {
        boolean isGlobalScope = "GLOBAL".equalsIgnoreCase(partenaire);
        BonusConfigRequest effectiveConfig = excelExportService.ensureConfig(configRequest);

        List<TechnicianMonthlyReport> periodTechs = techReportRepository != null
                ? techReportRepository.findByPeriod(period)
                : Collections.emptyList();

        Map<String, KyntusApiService.KynTechProfile> allProfiles = kyntusApiService != null
                ? kyntusApiService.getAllTechProfiles()
                : Collections.emptyMap();
        Map<String, List<KyntusApiService.KynTechProfile>> profilesByPartner = kyntusApiService != null
                ? kyntusApiService.getTechProfilesByPartner()
                : Collections.emptyMap();

        Map<String, TechnicianSummaryDto> byKyn = new LinkedHashMap<>();

        // 1. Populate all KYNs with uploaded period metrics
        for (TechnicianMonthlyReport t : periodTechs) {
            String p = (t.getPartenaire() == null || t.getPartenaire().isBlank()) ? "INCONNU" : t.getPartenaire();
            if (!isGlobalScope && !p.equalsIgnoreCase(partenaire)) continue;

            String kyn = (t.getKyn() == null || t.getKyn().isBlank()) ? "SANS_KYN" : t.getKyn().toUpperCase();
            KyntusApiService.KynTechProfile prof = allProfiles.get(kyn);

            Map<String, BonusResultItem> bonuses = bonusCalculationService.calculateBonusForReport(t, effectiveConfig);
            double bonusRacc = 0.0;
            double bonusSav = 0.0;
            for (IndicatorCol col : RACC_COLUMNS) {
                BonusResultItem bi = bonuses.get(col.id());
                if (bi != null) bonusRacc += bi.getBonusCalcule();
            }
            for (IndicatorCol col : SAV_COLUMNS) {
                BonusResultItem bi = bonuses.get(col.id());
                if (bi != null) bonusSav += bi.getBonusCalcule();
            }

            int rdvVol = t.getTnh() != null ? t.getTnh().getDenum() : 0;
            int savVol = t.getSavPerf() != null ? t.getSavPerf().getDenum() : 0;
            boolean hasActivity = hasAnyDataForColumns(t, RACC_COLUMNS) || hasAnyDataForColumns(t, SAV_COLUMNS);

            byKyn.put(kyn, new TechnicianSummaryDto(
                    kyn,
                    p,
                    prof != null ? prof.nomComplet() : "",
                    prof != null ? prof.etat() : "Non renseigné",
                    rdvVol,
                    savVol,
                    bonusRacc,
                    bonusSav,
                    bonusRacc + bonusSav,
                    hasActivity,
                    bonuses,
                    t
            ));
        }

        // 2. For a specific partner, also include any registered KYN from Kyntus directory not yet in DB for this period
        if (!isGlobalScope) {
            List<KyntusApiService.KynTechProfile> dirList = profilesByPartner.getOrDefault(partenaire, Collections.emptyList());
            for (KyntusApiService.KynTechProfile prof : dirList) {
                String kyn = prof.kyn().toUpperCase();
                byKyn.computeIfAbsent(kyn, k -> new TechnicianSummaryDto(
                        k,
                        partenaire,
                        prof.nomComplet(),
                        prof.etat(),
                        0,
                        0,
                        0.0,
                        0.0,
                        0.0,
                        false,
                        Collections.emptyMap(),
                        null
                ));
            }
        }

        List<TechnicianSummaryDto> list = new ArrayList<>(byKyn.values());
        list.sort((a, b) -> {
            if (a.isHasActivity() != b.isHasActivity()) return a.isHasActivity() ? -1 : 1;
            boolean aActif = "Actif".equalsIgnoreCase(a.getEtat());
            boolean bActif = "Actif".equalsIgnoreCase(b.getEtat());
            if (aActif != bActif) return aActif ? -1 : 1;
            int volCmp = Integer.compare(b.getRdvVolume() + b.getSavVolume(), a.getRdvVolume() + a.getSavVolume());
            if (volCmp != 0) return volCmp;
            return a.getKyn().compareToIgnoreCase(b.getKyn());
        });

        return list;
    }

    public byte[] generatePartnerKynWorkbook(String period, BonusConfigRequest configRequest) throws IOException {
        List<MonthlyReport> partnerReports = monthlyReportRepository.findByPeriod(period);
        if (partnerReports == null || partnerReports.isEmpty()) {
            throw new IllegalArgumentException("Aucune donnée trouvée pour la période " + period + ".");
        }

        List<TechnicianMonthlyReport> techReports = techReportRepository != null
                ? techReportRepository.findByPeriod(period)
                : Collections.emptyList();

        BonusConfigRequest effectiveConfig = excelExportService.ensureConfig(configRequest);

        MonthlyReport globalReport = null;
        List<MonthlyReport> sortedPartners = new ArrayList<>();
        for (MonthlyReport r : partnerReports) {
            String p = (r.getPartenaire() == null || r.getPartenaire().isBlank()) ? "GLOBAL" : r.getPartenaire();
            r.setPartenaire(p);
            if ("GLOBAL".equalsIgnoreCase(p)) {
                globalReport = r;
            } else {
                sortedPartners.add(r);
            }
        }
        sortedPartners.sort((a, b) -> {
            boolean aUnk = isUnknown(a.getPartenaire());
            boolean bUnk = isUnknown(b.getPartenaire());
            if (aUnk && !bUnk) return 1;
            if (!aUnk && bUnk) return -1;
            return a.getPartenaire().compareToIgnoreCase(b.getPartenaire());
        });

        Map<String, List<TechnicianMonthlyReport>> techByPartner = new HashMap<>();
        for (TechnicianMonthlyReport t : techReports) {
            String p = (t.getPartenaire() == null || t.getPartenaire().isBlank()) ? "INCONNU" : t.getPartenaire();
            techByPartner.computeIfAbsent(p, k -> new ArrayList<>()).add(t);
        }
        for (List<TechnicianMonthlyReport> list : techByPartner.values()) {
            list.sort((a, b) -> {
                String ka = a.getKyn() != null ? a.getKyn() : "";
                String kb = b.getKyn() != null ? b.getKyn() : "";
                if ("SANS_KYN".equals(ka) && !"SANS_KYN".equals(kb)) return 1;
                if (!"SANS_KYN".equals(ka) && "SANS_KYN".equals(kb)) return -1;
                return ka.compareToIgnoreCase(kb);
            });
        }

        // Precompute bonuses for GLOBAL, Partners, and KYNs
        Map<String, BonusResultItem> globalBonuses = globalReport != null
                ? bonusCalculationService.calculateBonusForReport(globalReport, effectiveConfig)
                : Collections.emptyMap();

        Map<String, Map<String, BonusResultItem>> partnerBonuses = new HashMap<>();
        for (MonthlyReport p : sortedPartners) {
            partnerBonuses.put(p.getPartenaire(), bonusCalculationService.calculateBonusForReport(p, effectiveConfig));
        }

        Map<String, Map<String, BonusResultItem>> kynBonuses = new HashMap<>();
        for (TechnicianMonthlyReport t : techReports) {
            kynBonuses.put(t.getId(), bonusCalculationService.calculateBonusForReport(t, effectiveConfig));
        }

        String generatedAt = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));

        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            KynPalette palette = new KynPalette(workbook);

            buildMatrixSheet(
                    workbook, palette, "RACC", false, period, generatedAt,
                    RACC_COLUMNS, globalReport, globalBonuses, sortedPartners, partnerBonuses, techByPartner, kynBonuses
            );

            buildMatrixSheet(
                    workbook, palette, "SAV", true, period, generatedAt,
                    SAV_COLUMNS, globalReport, globalBonuses, sortedPartners, partnerBonuses, techByPartner, kynBonuses
            );

            workbook.write(out);
            return out.toByteArray();
        }
    }

    private void buildMatrixSheet(
            XSSFWorkbook wb,
            KynPalette p,
            String sheetName,
            boolean isSavSheet,
            String period,
            String generatedAt,
            List<IndicatorCol> columns,
            MonthlyReport globalReport,
            Map<String, BonusResultItem> globalBonuses,
            List<MonthlyReport> sortedPartners,
            Map<String, Map<String, BonusResultItem>> partnerBonuses,
            Map<String, List<TechnicianMonthlyReport>> techByPartner,
            Map<String, Map<String, BonusResultItem>> kynBonuses
    ) {
        XSSFSheet sheet = wb.createSheet(sheetName);
        sheet.setTabColor(isSavSheet ? p.tabSav : p.tabRacc);
        sheet.setDisplayGridlines(true);
        sheet.setRowSumsBelow(false); // Put [+] / [-] collapse buttons right on the Partner header row!
        sheet.setFitToPage(true);
        PrintSetup ps = sheet.getPrintSetup();
        ps.setLandscape(true);
        ps.setFitWidth((short) 1);
        ps.setFitHeight((short) 0);

        int totalCols = 2 + (columns.size() * 4);

        // Count active partners & KYNs for this sheet
        int activePartnersCount = 0;
        int activeKynsCount = 0;
        List<MonthlyReport> activePartners = new ArrayList<>();
        Map<String, List<TechnicianMonthlyReport>> activeKynsByPartner = new HashMap<>();

        for (MonthlyReport partner : sortedPartners) {
            List<TechnicianMonthlyReport> rawKyns = techByPartner.getOrDefault(partner.getPartenaire(), Collections.emptyList());
            List<TechnicianMonthlyReport> activeKyns = new ArrayList<>();
            for (TechnicianMonthlyReport t : rawKyns) {
                if (hasAnyDataForColumns(t, columns)) {
                    activeKyns.add(t);
                }
            }
            if (hasAnyDataForColumns(partner, columns) || !activeKyns.isEmpty()) {
                activePartners.add(partner);
                activeKynsByPartner.put(partner.getPartenaire(), activeKyns);
                activePartnersCount++;
                activeKynsCount += activeKyns.size();
            }
        }

        // Row 0: Executive Title Banner
        Row rTitle = sheet.createRow(0);
        rTitle.setHeightInPoints(32);
        String poleLabel = isSavSheet ? "PÔLE SAV (7 INDICATEURS)" : "PÔLE RACC (19 INDICATEURS)";
        mergeAndStyle(
                sheet, rTitle, 0, totalCols - 1,
                "CONTRAT QUALITÉ — MATRICE PARTENAIRES & KYN • " + poleLabel + " • " + period,
                isSavSheet ? p.titleSav : p.titleRacc
        );

        // Row 1: Subtitle & Interactive Guidance Strip
        Row rSub = sheet.createRow(1);
        rSub.setHeightInPoints(21);
        String kynNote = activeKynsCount > 0
                ? activePartnersCount + " partenaires • " + activeKynsCount + " techniciens (KYN) • Utilisez [+] / [-] à gauche pour replier/déplier les KYN"
                : activePartnersCount + " partenaires • Aucun détail KYN enregistré pour cette période (réimportez les fichiers sources pour afficher les lignes KYN)";
        mergeAndStyle(
                sheet, rSub, 0, totalCols - 1,
                "Généré le " + generatedAt + " • " + kynNote,
                p.subtitleBanner
        );

        // Row 2: Indicator Group Header Row
        Row rGroup = sheet.createRow(2);
        rGroup.setHeightInPoints(26);

        // Row 3: Sub-Header Row (Filterable)
        Row rSubHdr = sheet.createRow(3);
        rSubHdr.setHeightInPoints(22);

        // Col 0: Entité | Col 1: B. TOT.
        Cell cEntGrp = rGroup.createCell(0);
        cEntGrp.setCellValue("ENTITÉ (PARTENAIRE / KYN)");
        cEntGrp.setCellStyle(p.grpEntity);
        Cell cEntHdr = rSubHdr.createCell(0);
        cEntHdr.setCellValue("Entité");
        cEntHdr.setCellStyle(p.subEntity);

        Cell cTotGrp = rGroup.createCell(1);
        cTotGrp.setCellValue("SYNTHÈSE");
        cTotGrp.setCellStyle(p.grpTotalDiv);
        Cell cTotHdr = rSubHdr.createCell(1);
        cTotHdr.setCellValue("B. TOT.");
        cTotHdr.setCellStyle(p.subTotalDiv);

        // Indicator blocks (4 columns each: NUM | DENUM | RÉSULTAT | BONUS)
        int col = 2;
        for (int idx = 0; idx < columns.size(); idx++) {
            IndicatorCol ind = columns.get(idx);
            XSSFCellStyle gStyle = pickGroupHeaderStyle(p, ind, idx, isSavSheet);
            XSSFCellStyle gStyleDiv = pickGroupHeaderDivStyle(p, ind, idx, isSavSheet);
            XSSFCellStyle sStyle = pickSubHeaderStyle(p, ind, idx, isSavSheet);
            XSSFCellStyle sStyleDiv = pickSubHeaderDivStyle(p, ind, idx, isSavSheet);

            // Merge 4 columns for indicator title; last cell gets medium right divider
            for (int k = 0; k < 4; k++) {
                Cell gc = rGroup.createCell(col + k);
                if (k == 0) gc.setCellValue(ind.groupTitle());
                gc.setCellStyle(k == 3 ? gStyleDiv : gStyle);
            }
            sheet.addMergedRegion(new CellRangeAddress(2, 2, col, col + 3));

            String[] labels = ind.isRaw()
                    ? new String[]{"90e c.", "N", "RÉSUL.", "BONUS"}
                    : new String[]{"NUM", "DENUM", "RÉSUL.", "BONUS"};
            for (int k = 0; k < 4; k++) {
                Cell sc = rSubHdr.createCell(col + k);
                sc.setCellValue(labels[k]);
                sc.setCellStyle(k == 3 ? sStyleDiv : sStyle);
            }
            col += 4;
        }

        // Row 4: TOTAL (GLOBAL) Row
        int rowIdx = 4;
        if (globalReport != null) {
            writeEntityRow(
                    sheet, rowIdx++, "TOTAL", RowKind.TOTAL, false, isSavSheet,
                    globalReport, globalBonuses, columns, p
            );
        }

        // Partner blocks + collapsible KYN child rows
        for (MonthlyReport partner : activePartners) {
            String partnerName = partner.getPartenaire();
            boolean unknown = isUnknown(partnerName);
            RowKind partnerKind = unknown ? RowKind.PARTNER_UNKNOWN : RowKind.PARTNER;

            writeEntityRow(
                    sheet, rowIdx++, partnerName, partnerKind, false, isSavSheet,
                    partner, partnerBonuses.getOrDefault(partnerName, Collections.emptyMap()), columns, p
            );

            List<TechnicianMonthlyReport> kyns = activeKynsByPartner.getOrDefault(partnerName, Collections.emptyList());
            if (!kyns.isEmpty()) {
                int firstKynRow = rowIdx;
                for (int i = 0; i < kyns.size(); i++) {
                    TechnicianMonthlyReport tech = kyns.get(i);
                    boolean zebra = (i % 2 == 1);
                    String label = (tech.getKyn() == null || tech.getKyn().isBlank()) ? "SANS_KYN" : tech.getKyn();
                    writeEntityRow(
                            sheet, rowIdx++, label, RowKind.KYN, zebra, isSavSheet,
                            tech, kynBonuses.getOrDefault(tech.getId(), Collections.emptyMap()), columns, p
                    );
                }
                int lastKynRow = rowIdx - 1;
                sheet.groupRow(firstKynRow, lastKynRow);
            }
        }

        // AutoFilter on Row 3 (Entité, B. TOT., NUM, DENUM, RÉSUL., BONUS...)
        sheet.setAutoFilter(new CellRangeAddress(3, Math.max(3, rowIdx - 1), 0, totalCols - 1));

        // Freeze Entité + B. TOT. columns AND top 4 header rows
        sheet.createFreezePane(2, 4);

        // Column widths
        sheet.setColumnWidth(0, 28 * 256); // Entité
        sheet.setColumnWidth(1, 12 * 256); // B. TOT.
        int cw = 2;
        for (int i = 0; i < columns.size(); i++) {
            sheet.setColumnWidth(cw, 9 * 256);      // NUM
            sheet.setColumnWidth(cw + 1, 10 * 256); // DENUM
            sheet.setColumnWidth(cw + 2, 11 * 256); // RÉSUL.
            sheet.setColumnWidth(cw + 3, 11 * 256); // BONUS
            cw += 4;
        }
    }

    private enum RowKind {
        TOTAL,
        PARTNER,
        PARTNER_UNKNOWN,
        KYN
    }

    private void writeEntityRow(
            XSSFSheet sheet,
            int rowIdx,
            String entityLabel,
            RowKind kind,
            boolean zebra,
            boolean isSavSheet,
            KpiReportData data,
            Map<String, BonusResultItem> bonuses,
            List<IndicatorCol> columns,
            KynPalette p
    ) {
        Row row = sheet.createRow(rowIdx);
        switch (kind) {
            case TOTAL -> row.setHeightInPoints(25);
            case PARTNER, PARTNER_UNKNOWN -> row.setHeightInPoints(22.5f);
            case KYN -> row.setHeightInPoints(19.5f);
        }

        // Compute Sheet Bonus Total (sum of indicator bonuses on THIS sheet)
        double sheetTotalBonus = 0.0;
        for (IndicatorCol ind : columns) {
            BonusResultItem bi = bonuses.get(ind.id());
            if (bi != null) {
                sheetTotalBonus += bi.getBonusCalcule();
            }
        }

        // Col 0: Entité
        Cell cEnt = row.createCell(0);
        cEnt.setCellValue(entityLabel);
        cEnt.setCellStyle(switch (kind) {
            case TOTAL -> p.totalEntity;
            case PARTNER -> isSavSheet ? p.partnerSavEntity : p.partnerRaccEntity;
            case PARTNER_UNKNOWN -> p.unknownEntity;
            case KYN -> zebra ? p.kynEntityZebra : p.kynEntityPlain;
        });

        // Col 1: B. TOT. (with medium right divider)
        Cell cTot = row.createCell(1);
        cTot.setCellValue(sheetTotalBonus);
        cTot.setCellStyle(pickBonusStyle(p, kind, zebra, isSavSheet, sheetTotalBonus, true));

        // Indicator blocks (4 cols each)
        int c = 2;
        for (IndicatorCol ind : columns) {
            IndicatorResult stat = getIndicatorStat(data, ind.id());
            int num = stat != null ? stat.getNum() : 0;
            int denum = stat != null ? stat.getDenum() : 0;
            double res = stat != null ? stat.getResultat() : 0.0;

            BonusResultItem bi = bonuses.get(ind.id());
            double bonusVal = bi != null ? bi.getBonusCalcule() : 0.0;

            if (denum <= 0) {
                // Keep empty cells cleanly styled with row background & borders so real metrics pop out
                XSSFCellStyle emptySt = pickEmptyStyle(p, kind, zebra, isSavSheet, false);
                XSSFCellStyle emptyDivSt = pickEmptyStyle(p, kind, zebra, isSavSheet, true);
                createBlankCell(row, c, emptySt);
                createBlankCell(row, c + 1, emptySt);
                createBlankCell(row, c + 2, emptySt);
                createBlankCell(row, c + 3, emptyDivSt);
            } else {
                // NUM (or "90e" label for Audit/REE percentile indicators)
                Cell cNum = row.createCell(c);
                if (ind.isRaw()) {
                    cNum.setCellValue("90e");
                    cNum.setCellStyle(pickMutedCenterStyle(p, kind, zebra, isSavSheet));
                } else {
                    cNum.setCellValue(num);
                    cNum.setCellStyle(pickIntStyle(p, kind, zebra, isSavSheet));
                }

                // DENUM
                Cell cDen = row.createCell(c + 1);
                cDen.setCellValue(denum);
                cDen.setCellStyle(pickIntStyle(p, kind, zebra, isSavSheet));

                // RÉSULTAT
                Cell cRes = row.createCell(c + 2);
                cRes.setCellValue(res);
                cRes.setCellStyle(ind.isRaw()
                        ? pickDecStyle(p, kind, zebra, isSavSheet)
                        : pickPctStyle(p, kind, zebra, isSavSheet));

                // BONUS (with medium right divider)
                Cell cBon = row.createCell(c + 3);
                cBon.setCellValue(bonusVal);
                cBon.setCellStyle(pickBonusStyle(p, kind, zebra, isSavSheet, bonusVal, true));
            }
            c += 4;
        }
    }

    private boolean hasAnyDataForColumns(KpiReportData data, List<IndicatorCol> columns) {
        if (data == null) return false;
        for (IndicatorCol col : columns) {
            IndicatorResult stat = getIndicatorStat(data, col.id());
            if (stat != null && stat.getDenum() > 0) return true;
        }
        return false;
    }

    private IndicatorResult getIndicatorStat(KpiReportData report, String indicatorId) {
        if (report == null) return null;
        if (indicatorId.startsWith("RANG2-")) {
            String zone = indicatorId.split("-")[1];
            return report.getPerfRang2() != null ? report.getPerfRang2().get(zone) : null;
        }
        if (indicatorId.startsWith("PLP-") || indicatorId.startsWith("Construction-") || indicatorId.startsWith("Hotline-")) {
            String[] parts = indicatorId.split("-");
            if (report.getPerfRang1() != null && report.getPerfRang1().containsKey(parts[0])) {
                return report.getPerfRang1().get(parts[0]).get(parts[1]);
            }
            return null;
        }
        return switch (indicatorId) {
            case "SATCLI_OK" -> report.getSatcliOk();
            case "SATCLI_NOK" -> report.getSatcliNok();
            case "PLAINTE" -> report.getTauxPlainte();
            case "GEM_NOK" -> report.getGemNok();
            case "TNH" -> report.getTnh();
            case "CADRAGE" -> report.getCadrage();
            case "INCOHERENCE_PTO" -> report.getIncoherencePto();
            case "AUDIT" -> report.getAudit();
            case "REE" -> report.getRee();
            case "SAV_SATCLI" -> report.getSavSatcli();
            case "SAV_SECURISATION" -> report.getSavSecurisation();
            case "SAV_TNH" -> report.getSavTnh();
            case "SAV_CCR" -> report.getSavCcr();
            case "SAV_PERF" -> report.getSavPerf();
            default -> null;
        };
    }

    private void createBlankCell(Row row, int col, XSSFCellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellStyle(style);
    }

    private void mergeAndStyle(XSSFSheet sheet, Row row, int firstCol, int lastCol, String text, XSSFCellStyle style) {
        for (int c = firstCol; c <= lastCol; c++) {
            Cell cell = row.getCell(c);
            if (cell == null) cell = row.createCell(c);
            if (c == firstCol) cell.setCellValue(text);
            cell.setCellStyle(style);
        }
        if (lastCol > firstCol) {
            sheet.addMergedRegion(new CellRangeAddress(row.getRowNum(), row.getRowNum(), firstCol, lastCol));
        }
    }

    private boolean isUnknown(String p) {
        return "INCONNU".equalsIgnoreCase(p);
    }

    private XSSFCellStyle pickGroupHeaderStyle(KynPalette p, IndicatorCol ind, int idx, boolean isSav) {
        if (isSav) return (idx % 2 == 0) ? p.grpTeal : p.grpNavy;
        return switch (ind.groupFamily()) {
            case "QUALITY" -> (idx % 2 == 0) ? p.grpCobalt : p.grpNavy;
            case "RANG1" -> (idx % 2 == 0) ? p.grpOcean : p.grpSlate;
            default -> (idx % 2 == 0) ? p.grpTeal : p.grpNavy;
        };
    }

    private XSSFCellStyle pickGroupHeaderDivStyle(KynPalette p, IndicatorCol ind, int idx, boolean isSav) {
        if (isSav) return (idx % 2 == 0) ? p.grpTealDiv : p.grpNavyDiv;
        return switch (ind.groupFamily()) {
            case "QUALITY" -> (idx % 2 == 0) ? p.grpCobaltDiv : p.grpNavyDiv;
            case "RANG1" -> (idx % 2 == 0) ? p.grpOceanDiv : p.grpSlateDiv;
            default -> (idx % 2 == 0) ? p.grpTealDiv : p.grpNavyDiv;
        };
    }

    private XSSFCellStyle pickSubHeaderStyle(KynPalette p, IndicatorCol ind, int idx, boolean isSav) {
        if (isSav) return (idx % 2 == 0) ? p.subTeal : p.subSlate;
        return switch (ind.groupFamily()) {
            case "QUALITY" -> (idx % 2 == 0) ? p.subCobalt : p.subSlate;
            case "RANG1" -> (idx % 2 == 0) ? p.subOcean : p.subSlate;
            default -> (idx % 2 == 0) ? p.subTeal : p.subSlate;
        };
    }

    private XSSFCellStyle pickSubHeaderDivStyle(KynPalette p, IndicatorCol ind, int idx, boolean isSav) {
        if (isSav) return (idx % 2 == 0) ? p.subTealDiv : p.subSlateDiv;
        return switch (ind.groupFamily()) {
            case "QUALITY" -> (idx % 2 == 0) ? p.subCobaltDiv : p.subSlateDiv;
            case "RANG1" -> (idx % 2 == 0) ? p.subOceanDiv : p.subSlateDiv;
            default -> (idx % 2 == 0) ? p.subTealDiv : p.subSlateDiv;
        };
    }

    private XSSFCellStyle pickIntStyle(KynPalette p, RowKind kind, boolean zebra, boolean isSav) {
        return switch (kind) {
            case TOTAL -> p.totalInt;
            case PARTNER -> isSav ? p.partnerSavInt : p.partnerRaccInt;
            case PARTNER_UNKNOWN -> p.unknownInt;
            case KYN -> zebra ? p.kynIntZebra : p.kynIntPlain;
        };
    }

    private XSSFCellStyle pickPctStyle(KynPalette p, RowKind kind, boolean zebra, boolean isSav) {
        return switch (kind) {
            case TOTAL -> p.totalPct;
            case PARTNER -> isSav ? p.partnerSavPct : p.partnerRaccPct;
            case PARTNER_UNKNOWN -> p.unknownPct;
            case KYN -> zebra ? p.kynPctZebra : p.kynPctPlain;
        };
    }

    private XSSFCellStyle pickDecStyle(KynPalette p, RowKind kind, boolean zebra, boolean isSav) {
        return switch (kind) {
            case TOTAL -> p.totalDec;
            case PARTNER -> isSav ? p.partnerSavDec : p.partnerRaccDec;
            case PARTNER_UNKNOWN -> p.unknownDec;
            case KYN -> zebra ? p.kynDecZebra : p.kynDecPlain;
        };
    }

    private XSSFCellStyle pickMutedCenterStyle(KynPalette p, RowKind kind, boolean zebra, boolean isSav) {
        return switch (kind) {
            case TOTAL -> p.totalCenter;
            case PARTNER -> isSav ? p.partnerSavCenter : p.partnerRaccCenter;
            case PARTNER_UNKNOWN -> p.unknownCenter;
            case KYN -> zebra ? p.kynMutedZebra : p.kynMutedPlain;
        };
    }

    private XSSFCellStyle pickEmptyStyle(KynPalette p, RowKind kind, boolean zebra, boolean isSav, boolean divider) {
        return switch (kind) {
            case TOTAL -> divider ? p.totalEmptyDiv : p.totalEmpty;
            case PARTNER -> isSav
                    ? (divider ? p.partnerSavEmptyDiv : p.partnerSavEmpty)
                    : (divider ? p.partnerRaccEmptyDiv : p.partnerRaccEmpty);
            case PARTNER_UNKNOWN -> divider ? p.unknownEmptyDiv : p.unknownEmpty;
            case KYN -> zebra
                    ? (divider ? p.kynEmptyZebraDiv : p.kynEmptyZebra)
                    : (divider ? p.kynEmptyPlainDiv : p.kynEmptyPlain);
        };
    }

    private XSSFCellStyle pickBonusStyle(
            KynPalette p, RowKind kind, boolean zebra, boolean isSav, double val, boolean divider
    ) {
        boolean pos = val > 0.000001;
        boolean neg = val < -0.000001;

        if (kind == RowKind.TOTAL) {
            if (pos) return p.totalBonusPosDiv;
            if (neg) return p.totalMalusNegDiv;
            return p.totalSignedZeroDiv;
        }
        if (kind == RowKind.PARTNER || kind == RowKind.PARTNER_UNKNOWN) {
            if (pos) return p.partnerBonusPosDiv;
            if (neg) return p.partnerMalusNegDiv;
            return kind == RowKind.PARTNER_UNKNOWN
                    ? p.unknownSignedZeroDiv
                    : (isSav ? p.partnerSavSignedZeroDiv : p.partnerRaccSignedZeroDiv);
        }
        // KYN
        if (pos) return p.kynBonusPosDiv;
        if (neg) return p.kynMalusNegDiv;
        return zebra ? p.kynSignedZeroZebraDiv : p.kynSignedZeroPlainDiv;
    }

    // =========================================================================
    // EXECUTIVE PALETTE FOR PARTNER + KYN HIERARCHICAL MATRIX
    // =========================================================================
    private static final class KynPalette {
        final XSSFColor tabRacc = rgb(29, 78, 216);
        final XSSFColor tabSav = rgb(15, 118, 110);

        final XSSFCellStyle titleRacc, titleSav, subtitleBanner;
        final XSSFCellStyle grpEntity, grpTotalDiv, subEntity, subTotalDiv;

        final XSSFCellStyle grpCobalt, grpCobaltDiv, grpNavy, grpNavyDiv;
        final XSSFCellStyle grpOcean, grpOceanDiv, grpSlate, grpSlateDiv;
        final XSSFCellStyle grpTeal, grpTealDiv;

        final XSSFCellStyle subCobalt, subCobaltDiv, subOcean, subOceanDiv;
        final XSSFCellStyle subTeal, subTealDiv, subSlate, subSlateDiv;

        // TOTAL row (dark executive anchor)
        final XSSFCellStyle totalEntity, totalInt, totalPct, totalDec, totalCenter;
        final XSSFCellStyle totalEmpty, totalEmptyDiv;
        final XSSFCellStyle totalBonusPosDiv, totalMalusNegDiv, totalSignedZeroDiv;

        // PARTNER rows (RACC blue tint, SAV teal tint, UNKNOWN amber tint)
        final XSSFCellStyle partnerRaccEntity, partnerRaccInt, partnerRaccPct, partnerRaccDec, partnerRaccCenter;
        final XSSFCellStyle partnerRaccEmpty, partnerRaccEmptyDiv, partnerRaccSignedZeroDiv;

        final XSSFCellStyle partnerSavEntity, partnerSavInt, partnerSavPct, partnerSavDec, partnerSavCenter;
        final XSSFCellStyle partnerSavEmpty, partnerSavEmptyDiv, partnerSavSignedZeroDiv;

        final XSSFCellStyle unknownEntity, unknownInt, unknownPct, unknownDec, unknownCenter;
        final XSSFCellStyle unknownEmpty, unknownEmptyDiv, unknownSignedZeroDiv;

        final XSSFCellStyle partnerBonusPosDiv, partnerMalusNegDiv;

        // KYN rows (clean white / zebra, indented)
        final XSSFCellStyle kynEntityPlain, kynEntityZebra;
        final XSSFCellStyle kynIntPlain, kynIntZebra;
        final XSSFCellStyle kynPctPlain, kynPctZebra;
        final XSSFCellStyle kynDecPlain, kynDecZebra;
        final XSSFCellStyle kynMutedPlain, kynMutedZebra;
        final XSSFCellStyle kynEmptyPlain, kynEmptyPlainDiv, kynEmptyZebra, kynEmptyZebraDiv;
        final XSSFCellStyle kynBonusPosDiv, kynMalusNegDiv, kynSignedZeroPlainDiv, kynSignedZeroZebraDiv;

        KynPalette(XSSFWorkbook wb) {
            DataFormat fmt = wb.createDataFormat();
            short fmtInt = fmt.getFormat("#,##0");
            short fmtPct = fmt.getFormat("0.00%");
            short fmtDec = fmt.getFormat("0.00");
            short fmtSignedPct = fmt.getFormat("+0.00%;-0.00%;0.00%");

            // Core executive palette
            XSSFColor cMidnight = rgb(15, 23, 42);
            XSSFColor cTotalBg = rgb(30, 41, 59);
            XSSFColor cCobalt = rgb(30, 64, 175);
            XSSFColor cOcean = rgb(3, 105, 161);
            XSSFColor cTeal = rgb(15, 118, 110);
            XSSFColor cSlateDark = rgb(51, 65, 85);

            XSSFColor cSubSlate = rgb(226, 232, 240);
            XSSFColor cSubCobalt = rgb(219, 234, 254);
            XSSFColor cSubOcean = rgb(224, 242, 254);
            XSSFColor cSubTeal = rgb(204, 251, 241);
            XSSFColor cSubBanner = rgb(241, 245, 249);

            XSSFColor cPartnerRaccBg = rgb(226, 236, 255);
            XSSFColor cPartnerSavBg = rgb(214, 245, 240);
            XSSFColor cUnknownBg = rgb(254, 243, 199);

            XSSFColor cWhite = rgb(255, 255, 255);
            XSSFColor cZebra = rgb(248, 250, 252);

            XSSFColor cBonusBg = rgb(220, 252, 231);
            XSSFColor cMalusBg = rgb(255, 228, 230);
            XSSFColor cTotalBonusBg = rgb(6, 95, 70);
            XSSFColor cTotalMalusBg = rgb(159, 18, 57);

            XSSFColor cBorderThin = rgb(203, 213, 225);
            XSSFColor cBorderDark = rgb(51, 65, 85);
            XSSFColor cBorderPartnerTop = rgb(100, 116, 139);

            XSSFColor cTextWhite = rgb(255, 255, 255);
            XSSFColor cTextDark = rgb(15, 23, 42);
            XSSFColor cTextKyn = rgb(51, 65, 85);
            XSSFColor cTextSub = rgb(71, 85, 105);
            XSSFColor cTextMuted = rgb(148, 163, 184);
            XSSFColor cTextNavy = rgb(30, 58, 138);
            XSSFColor cTextTealDark = rgb(17, 94, 89);
            XSSFColor cTextAmberDark = rgb(146, 64, 14);
            XSSFColor cTextBonus = rgb(4, 120, 87);
            XSSFColor cTextMalus = rgb(190, 18, 60);
            XSSFColor cTextBonusLight = rgb(167, 243, 208);
            XSSFColor cTextMalusLight = rgb(254, 205, 211);

            // Fonts
            XSSFFont fTitle = font(wb, 13, true, cTextWhite);
            XSSFFont fSub = font(wb, 9, false, cTextSub);
            fSub.setItalic(true);
            XSSFFont fGrp = font(wb, 10, true, cTextWhite);
            XSSFFont fSubHdr = font(wb, 9, true, cTextDark);

            XSSFFont fTotal = font(wb, 10, true, cTextWhite);
            XSSFFont fTotalBonus = font(wb, 10, true, cTextBonusLight);
            XSSFFont fTotalMalus = font(wb, 10, true, cTextMalusLight);

            XSSFFont fPartnerRacc = font(wb, 10, true, cTextNavy);
            XSSFFont fPartnerSav = font(wb, 10, true, cTextTealDark);
            XSSFFont fUnknown = font(wb, 10, true, cTextAmberDark);

            XSSFFont fKyn = font(wb, 9, false, cTextKyn);
            XSSFFont fKynBold = font(wb, 9, true, cTextDark);
            XSSFFont fMuted = font(wb, 9, false, cTextMuted);
            XSSFFont fBonus = font(wb, 9, true, cTextBonus);
            XSSFFont fMalus = font(wb, 9, true, cTextMalus);
            XSSFFont fPartnerBonus = font(wb, 10, true, cTextBonus);
            XSSFFont fPartnerMalus = font(wb, 10, true, cTextMalus);

            // Banners
            titleRacc = style(wb, cMidnight, fTitle, HorizontalAlignment.LEFT, null, cBorderThin, false, false);
            titleRacc.setIndention((short) 1);
            titleSav = style(wb, cTeal, fTitle, HorizontalAlignment.LEFT, null, cBorderThin, false, false);
            titleSav.setIndention((short) 1);
            subtitleBanner = style(wb, cSubBanner, fSub, HorizontalAlignment.LEFT, null, cBorderThin, false, false);
            subtitleBanner.setIndention((short) 1);

            // Group & Sub Headers
            grpEntity = style(wb, cMidnight, fGrp, HorizontalAlignment.LEFT, null, cBorderThin, false, false);
            grpEntity.setIndention((short) 1);
            grpTotalDiv = style(wb, cMidnight, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, true, false);
            subEntity = style(wb, cSubSlate, fSubHdr, HorizontalAlignment.LEFT, null, cBorderThin, false, false);
            subEntity.setIndention((short) 1);
            subTotalDiv = style(wb, cSubSlate, fSubHdr, HorizontalAlignment.CENTER, null, cBorderThin, true, false);

            grpCobalt = style(wb, cCobalt, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            grpCobaltDiv = style(wb, cCobalt, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, true, false);
            grpNavy = style(wb, cMidnight, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            grpNavyDiv = style(wb, cMidnight, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, true, false);
            grpOcean = style(wb, cOcean, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            grpOceanDiv = style(wb, cOcean, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, true, false);
            grpSlate = style(wb, cSlateDark, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            grpSlateDiv = style(wb, cSlateDark, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, true, false);
            grpTeal = style(wb, cTeal, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            grpTealDiv = style(wb, cTeal, fGrp, HorizontalAlignment.CENTER, null, cBorderThin, true, false);

            subCobalt = style(wb, cSubCobalt, fSubHdr, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            subCobaltDiv = style(wb, cSubCobalt, fSubHdr, HorizontalAlignment.CENTER, null, cBorderThin, true, false);
            subOcean = style(wb, cSubOcean, fSubHdr, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            subOceanDiv = style(wb, cSubOcean, fSubHdr, HorizontalAlignment.CENTER, null, cBorderThin, true, false);
            subTeal = style(wb, cSubTeal, fSubHdr, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            subTealDiv = style(wb, cSubTeal, fSubHdr, HorizontalAlignment.CENTER, null, cBorderThin, true, false);
            subSlate = style(wb, cSubSlate, fSubHdr, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            subSlateDiv = style(wb, cSubSlate, fSubHdr, HorizontalAlignment.CENTER, null, cBorderThin, true, false);

            // TOTAL row styles
            totalEntity = style(wb, cTotalBg, fTotal, HorizontalAlignment.LEFT, null, cBorderDark, false, true);
            totalEntity.setIndention((short) 1);
            totalInt = style(wb, cTotalBg, fTotal, HorizontalAlignment.RIGHT, fmtInt, cBorderDark, false, true);
            totalPct = style(wb, cTotalBg, fTotal, HorizontalAlignment.RIGHT, fmtPct, cBorderDark, false, true);
            totalDec = style(wb, cTotalBg, fTotal, HorizontalAlignment.RIGHT, fmtDec, cBorderDark, false, true);
            totalCenter = style(wb, cTotalBg, fTotal, HorizontalAlignment.CENTER, null, cBorderDark, false, true);
            totalEmpty = style(wb, cTotalBg, fTotal, HorizontalAlignment.CENTER, null, cBorderDark, false, true);
            totalEmptyDiv = style(wb, cTotalBg, fTotal, HorizontalAlignment.CENTER, null, cBorderDark, true, true);
            totalBonusPosDiv = style(wb, cTotalBonusBg, fTotalBonus, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderDark, true, true);
            totalMalusNegDiv = style(wb, cTotalMalusBg, fTotalMalus, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderDark, true, true);
            totalSignedZeroDiv = style(wb, cTotalBg, fTotal, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderDark, true, true);

            // PARTNER RACC styles
            partnerRaccEntity = partnerStyle(wb, cPartnerRaccBg, fPartnerRacc, HorizontalAlignment.LEFT, null, cBorderThin, cBorderPartnerTop, false);
            partnerRaccInt = partnerStyle(wb, cPartnerRaccBg, fPartnerRacc, HorizontalAlignment.RIGHT, fmtInt, cBorderThin, cBorderPartnerTop, false);
            partnerRaccPct = partnerStyle(wb, cPartnerRaccBg, fPartnerRacc, HorizontalAlignment.RIGHT, fmtPct, cBorderThin, cBorderPartnerTop, false);
            partnerRaccDec = partnerStyle(wb, cPartnerRaccBg, fPartnerRacc, HorizontalAlignment.RIGHT, fmtDec, cBorderThin, cBorderPartnerTop, false);
            partnerRaccCenter = partnerStyle(wb, cPartnerRaccBg, fPartnerRacc, HorizontalAlignment.CENTER, null, cBorderThin, cBorderPartnerTop, false);
            partnerRaccEmpty = partnerStyle(wb, cPartnerRaccBg, fPartnerRacc, HorizontalAlignment.CENTER, null, cBorderThin, cBorderPartnerTop, false);
            partnerRaccEmptyDiv = partnerStyle(wb, cPartnerRaccBg, fPartnerRacc, HorizontalAlignment.CENTER, null, cBorderThin, cBorderPartnerTop, true);
            partnerRaccSignedZeroDiv = partnerStyle(wb, cPartnerRaccBg, fPartnerRacc, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderThin, cBorderPartnerTop, true);

            // PARTNER SAV styles
            partnerSavEntity = partnerStyle(wb, cPartnerSavBg, fPartnerSav, HorizontalAlignment.LEFT, null, cBorderThin, cBorderPartnerTop, false);
            partnerSavInt = partnerStyle(wb, cPartnerSavBg, fPartnerSav, HorizontalAlignment.RIGHT, fmtInt, cBorderThin, cBorderPartnerTop, false);
            partnerSavPct = partnerStyle(wb, cPartnerSavBg, fPartnerSav, HorizontalAlignment.RIGHT, fmtPct, cBorderThin, cBorderPartnerTop, false);
            partnerSavDec = partnerStyle(wb, cPartnerSavBg, fPartnerSav, HorizontalAlignment.RIGHT, fmtDec, cBorderThin, cBorderPartnerTop, false);
            partnerSavCenter = partnerStyle(wb, cPartnerSavBg, fPartnerSav, HorizontalAlignment.CENTER, null, cBorderThin, cBorderPartnerTop, false);
            partnerSavEmpty = partnerStyle(wb, cPartnerSavBg, fPartnerSav, HorizontalAlignment.CENTER, null, cBorderThin, cBorderPartnerTop, false);
            partnerSavEmptyDiv = partnerStyle(wb, cPartnerSavBg, fPartnerSav, HorizontalAlignment.CENTER, null, cBorderThin, cBorderPartnerTop, true);
            partnerSavSignedZeroDiv = partnerStyle(wb, cPartnerSavBg, fPartnerSav, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderThin, cBorderPartnerTop, true);

            // PARTNER UNKNOWN styles
            unknownEntity = partnerStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.LEFT, null, cBorderThin, cBorderPartnerTop, false);
            unknownInt = partnerStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.RIGHT, fmtInt, cBorderThin, cBorderPartnerTop, false);
            unknownPct = partnerStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.RIGHT, fmtPct, cBorderThin, cBorderPartnerTop, false);
            unknownDec = partnerStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.RIGHT, fmtDec, cBorderThin, cBorderPartnerTop, false);
            unknownCenter = partnerStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.CENTER, null, cBorderThin, cBorderPartnerTop, false);
            unknownEmpty = partnerStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.CENTER, null, cBorderThin, cBorderPartnerTop, false);
            unknownEmptyDiv = partnerStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.CENTER, null, cBorderThin, cBorderPartnerTop, true);
            unknownSignedZeroDiv = partnerStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderThin, cBorderPartnerTop, true);

            // PARTNER Bonus / Malus highlights
            partnerBonusPosDiv = partnerStyle(wb, cBonusBg, fPartnerBonus, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderThin, cBorderPartnerTop, true);
            partnerMalusNegDiv = partnerStyle(wb, cMalusBg, fPartnerMalus, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderThin, cBorderPartnerTop, true);

            // KYN rows (indented child rows)
            kynEntityPlain = style(wb, cWhite, fKyn, HorizontalAlignment.LEFT, null, cBorderThin, false, false);
            kynEntityPlain.setIndention((short) 2);
            kynEntityZebra = style(wb, cZebra, fKyn, HorizontalAlignment.LEFT, null, cBorderThin, false, false);
            kynEntityZebra.setIndention((short) 2);

            kynIntPlain = style(wb, cWhite, fKyn, HorizontalAlignment.RIGHT, fmtInt, cBorderThin, false, false);
            kynIntZebra = style(wb, cZebra, fKyn, HorizontalAlignment.RIGHT, fmtInt, cBorderThin, false, false);
            kynPctPlain = style(wb, cWhite, fKynBold, HorizontalAlignment.RIGHT, fmtPct, cBorderThin, false, false);
            kynPctZebra = style(wb, cZebra, fKynBold, HorizontalAlignment.RIGHT, fmtPct, cBorderThin, false, false);
            kynDecPlain = style(wb, cWhite, fKynBold, HorizontalAlignment.RIGHT, fmtDec, cBorderThin, false, false);
            kynDecZebra = style(wb, cZebra, fKynBold, HorizontalAlignment.RIGHT, fmtDec, cBorderThin, false, false);
            kynMutedPlain = style(wb, cWhite, fMuted, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            kynMutedZebra = style(wb, cZebra, fMuted, HorizontalAlignment.CENTER, null, cBorderThin, false, false);

            kynEmptyPlain = style(wb, cWhite, fMuted, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            kynEmptyPlainDiv = style(wb, cWhite, fMuted, HorizontalAlignment.CENTER, null, cBorderThin, true, false);
            kynEmptyZebra = style(wb, cZebra, fMuted, HorizontalAlignment.CENTER, null, cBorderThin, false, false);
            kynEmptyZebraDiv = style(wb, cZebra, fMuted, HorizontalAlignment.CENTER, null, cBorderThin, true, false);

            kynBonusPosDiv = style(wb, cBonusBg, fBonus, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderThin, true, false);
            kynMalusNegDiv = style(wb, cMalusBg, fMalus, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderThin, true, false);
            kynSignedZeroPlainDiv = style(wb, cWhite, fMuted, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderThin, true, false);
            kynSignedZeroZebraDiv = style(wb, cZebra, fMuted, HorizontalAlignment.RIGHT, fmtSignedPct, cBorderThin, true, false);
        }

        private static XSSFColor rgb(int r, int g, int b) {
            return new XSSFColor(new byte[]{(byte) r, (byte) g, (byte) b}, null);
        }

        private static XSSFFont font(XSSFWorkbook wb, int sizePt, boolean bold, XSSFColor color) {
            XSSFFont f = wb.createFont();
            f.setFontName("Calibri");
            f.setFontHeightInPoints((short) sizePt);
            f.setBold(bold);
            f.setColor(color);
            return f;
        }

        private static XSSFCellStyle style(
                XSSFWorkbook wb,
                XSSFColor bg,
                XSSFFont font,
                HorizontalAlignment align,
                Short dataFormat,
                XSSFColor borderColor,
                boolean rightDivider,
                boolean thickBottom
        ) {
            XSSFCellStyle st = wb.createCellStyle();
            st.setFillForegroundColor(bg);
            st.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            st.setFont(font);
            st.setAlignment(align);
            st.setVerticalAlignment(VerticalAlignment.CENTER);
            if (dataFormat != null) st.setDataFormat(dataFormat);

            st.setBorderTop(BorderStyle.THIN);
            st.setBorderBottom(thickBottom ? BorderStyle.MEDIUM : BorderStyle.THIN);
            st.setBorderLeft(BorderStyle.THIN);
            st.setBorderRight(rightDivider ? BorderStyle.MEDIUM : BorderStyle.THIN);
            st.setTopBorderColor(borderColor);
            st.setBottomBorderColor(thickBottom ? rgb(15, 23, 42) : borderColor);
            st.setLeftBorderColor(borderColor);
            st.setRightBorderColor(rightDivider ? rgb(51, 65, 85) : borderColor);
            return st;
        }

        private static XSSFCellStyle partnerStyle(
                XSSFWorkbook wb,
                XSSFColor bg,
                XSSFFont font,
                HorizontalAlignment align,
                Short dataFormat,
                XSSFColor borderThin,
                XSSFColor borderTop,
                boolean rightDivider
        ) {
            XSSFCellStyle st = style(wb, bg, font, align, dataFormat, borderThin, rightDivider, false);
            st.setBorderTop(BorderStyle.MEDIUM);
            st.setTopBorderColor(borderTop);
            return st;
        }
    }
}

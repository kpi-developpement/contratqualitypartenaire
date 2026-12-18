package com.cq.patenaire.service;

import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.dto.BonusResultItem;
import com.cq.patenaire.dto.BonusTargetConfig;
import com.cq.patenaire.dto.IndicatorResult;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.repository.MonthlyReportRepository;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.*;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Generates a richly formatted, multi-sheet executive Excel (.xlsx) workbook
 * containing all indicators (Num, Dénum, Résultat, Bonus, Malus) for all partners
 * over a selected period.
 */
@Slf4j
@Service
public class ExcelExportService {

    private final MonthlyReportRepository repository;
    private final BonusCalculationService bonusCalculationService;

    public ExcelExportService(MonthlyReportRepository repository, BonusCalculationService bonusCalculationService) {
        this.repository = repository;
        this.bonusCalculationService = bonusCalculationService;
    }

    public List<String> getAvailablePeriods() {
        return repository.findDistinctPeriods();
    }

    private record IndicatorDef(
            String id,
            String shortTitle,
            String fullLabel,
            String category,
            String zone,
            String formula,
            boolean isRaw,
            boolean isR1R2
    ) {}

    private static final List<IndicatorDef> RACC_R1_R2_INDICATORS = List.of(
            new IndicatorDef("PLP-A", "PLP • Zone A", "Perf 1er RDV PLP", "RACC - Rang 1", "Zone A", "Carré × PDM", false, true),
            new IndicatorDef("PLP-B", "PLP • Zone B", "Perf 1er RDV PLP", "RACC - Rang 1", "Zone B", "Carré × PDM", false, true),
            new IndicatorDef("PLP-C", "PLP • Zone C", "Perf 1er RDV PLP", "RACC - Rang 1", "Zone C", "Carré × PDM", false, true),
            new IndicatorDef("Hotline-A", "Hotline • Zone A", "Perf 1er RDV HOTLINE", "RACC - Rang 1", "Zone A", "Carré × PDM", false, true),
            new IndicatorDef("Hotline-B", "Hotline • Zone B", "Perf 1er RDV HOTLINE", "RACC - Rang 1", "Zone B", "Carré × PDM", false, true),
            new IndicatorDef("Hotline-C", "Hotline • Zone C", "Perf 1er RDV HOTLINE", "RACC - Rang 1", "Zone C", "Carré × PDM", false, true),
            new IndicatorDef("Construction-A", "Const. • Zone A", "Perf 1er RDV Construction", "RACC - Rang 1", "Zone A", "Carré × PDM", false, true),
            new IndicatorDef("Construction-B", "Const. • Zone B", "Perf 1er RDV Construction", "RACC - Rang 1", "Zone B", "Carré × PDM", false, true),
            new IndicatorDef("Construction-C", "Const. • Zone C", "Perf 1er RDV Construction", "RACC - Rang 1", "Zone C", "Carré × PDM", false, true),
            new IndicatorDef("RANG2-A", "Rang 2 • Zone A", "Perf Rang 2 et plus", "RACC - Rang 2", "Zone A", "Carré × PDM", false, true),
            new IndicatorDef("RANG2-B", "Rang 2 • Zone B", "Perf Rang 2 et plus", "RACC - Rang 2", "Zone B", "Carré × PDM", false, true),
            new IndicatorDef("RANG2-C", "Rang 2 • Zone C", "Perf Rang 2 et plus", "RACC - Rang 2", "Zone C", "Carré × PDM", false, true)
    );

    private static final List<IndicatorDef> RACC_AUTRES_INDICATORS = List.of(
            new IndicatorDef("SATCLI_OK", "SATCLI (RDV OK)", "Satcli sur RDV OK", "RACC - Autres", "Global", "Carré (Norm.)", false, false),
            new IndicatorDef("SATCLI_NOK", "SATCLI (RDV NOK)", "Satcli sur RDV NOK", "RACC - Autres", "Global", "Carré (Norm.)", false, false),
            new IndicatorDef("PLAINTE", "Taux de Plainte", "Taux de plainte", "RACC - Autres", "Global", "Carré (Inv.)", false, false),
            new IndicatorDef("GEM_NOK", "Transf. GEM → TVC", "Transformation GEM en TVC", "RACC - Autres", "Global", "Carré (Norm.)", false, false),
            new IndicatorDef("TNH", "TNH RACC", "Taux RDV non honoré", "RACC - Autres", "Global", "Carré (Inv.)", false, false),
            new IndicatorDef("CADRAGE", "Cadrage Photo", "Conformité Cadrage", "RACC - Autres", "Global", "Carré (Inv.)", false, false),
            new IndicatorDef("INCOHERENCE_PTO", "Incohérence PTO", "Incohérence PTO", "RACC - Autres", "Global", "Linéaire (Inv.)", false, false)
    );

    private static final List<IndicatorDef> SAV_INDICATORS = List.of(
            new IndicatorDef("SAV_PERF", "SAV CR OK", "Taux de CR OK", "SAV", "Global", "Linéaire (Norm.)", false, false),
            new IndicatorDef("SAV_SECURISATION", "Sécurisation RDV", "Sécurisation de RDV", "SAV", "Global", "Linéaire (Inv.)", false, false),
            new IndicatorDef("AUDIT", "Audit (90e cent.)", "Délai traitement audit (90e cent.)", "SAV", "Global", "Linéaire (Inv.)", true, false),
            new IndicatorDef("SAV_SATCLI", "SATCLI SAV", "Clients très insatisfaits", "SAV", "Global", "Linéaire (Inv.)", false, false),
            new IndicatorDef("SAV_CCR", "Conformité CR", "Conformité CR SAV", "SAV", "Global", "Linéaire (Inv.)", false, false),
            new IndicatorDef("REE", "REE (90e cent.)", "Délai remises en état (90e cent.)", "SAV", "Global", "Linéaire (Inv.)", true, false),
            new IndicatorDef("SAV_TNH", "TNH SAV", "Taux RDV non honoré SAV", "SAV", "Global", "Linéaire (Inv.)", false, false)
    );

    private static final List<IndicatorDef> ALL_INDICATORS;
    static {
        List<IndicatorDef> all = new ArrayList<>();
        all.addAll(RACC_R1_R2_INDICATORS);
        all.addAll(RACC_AUTRES_INDICATORS);
        all.addAll(SAV_INDICATORS);
        ALL_INDICATORS = Collections.unmodifiableList(all);
    }

    private record PartnerRow(
            String partner,
            MonthlyReport report,
            Map<String, BonusResultItem> bonuses,
            double raccBonusPos,
            double raccMalusNeg,
            double raccNet,
            double savBonusPos,
            double savMalusNeg,
            double savNet,
            double totalBonusPos,
            double totalMalusNeg,
            double totalNet,
            int rdvVolume,
            int savVolume
    ) {}

    public byte[] generatePeriodExport(String period, BonusConfigRequest configRequest) throws IOException {
        return generatePeriodExport(period, configRequest, null);
    }

    /**
     * Export de la période ; si {@code partnerOnly} est renseigné (nom exact du partenaire),
     * le classeur ne contient que ce partenaire (utilisé par l'API d'intégration).
     */
    public byte[] generatePeriodExport(String period, BonusConfigRequest configRequest, String partnerOnly) throws IOException {
        List<MonthlyReport> reports = repository.findByPeriod(period);
        if (reports == null || reports.isEmpty()) {
            throw new IllegalArgumentException("Aucune donnée trouvée pour la période " + period + ".");
        }

        BonusConfigRequest effectiveConfig = ensureConfig(configRequest);
        Map<String, Map<String, BonusResultItem>> allBonuses =
                bonusCalculationService.calculateBonusForAll(period, effectiveConfig);

        List<PartnerRow> orderedRows = buildOrderedPartnerRows(reports, allBonuses);
        boolean partnerScope = partnerOnly != null && !partnerOnly.isBlank();
        if (partnerScope) {
            orderedRows = orderedRows.stream().filter(r -> r.partner().equalsIgnoreCase(partnerOnly)).toList();
            if (orderedRows.isEmpty()) {
                throw new IllegalArgumentException("Aucune donnée pour le partenaire " + partnerOnly + " sur la période " + period + ".");
            }
        }
        String generatedAt = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));

        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            StylePalette styles = new StylePalette(workbook);

            buildSummarySheet(workbook, styles, period, generatedAt, orderedRows, partnerScope);
            buildGroupedIndicatorSheet(
                    workbook, styles, "RACC - Rang 1 & 2",
                    "INDICATEURS RACC — RANG 1 & RANG 2 (NUM, DÉNUM, RÉSULTAT, BONUS, MALUS)",
                    period, generatedAt, orderedRows, RACC_R1_R2_INDICATORS, false
            );
            buildGroupedIndicatorSheet(
                    workbook, styles, "RACC - Autres KPI",
                    "INDICATEURS RACC — AUTRES KPI QUALITÉ (NUM, DÉNUM, RÉSULTAT, BONUS, MALUS)",
                    period, generatedAt, orderedRows, RACC_AUTRES_INDICATORS, false
            );
            buildGroupedIndicatorSheet(
                    workbook, styles, "SAV - Indicateurs",
                    "INDICATEURS SAV — PERFORMANCE & QUALITÉ (NUM, DÉNUM, RÉSULTAT, BONUS, MALUS)",
                    period, generatedAt, orderedRows, SAV_INDICATORS, true
            );
            buildDetailedNormalizedSheet(workbook, styles, period, generatedAt, orderedRows, effectiveConfig);
            buildParametersSheet(workbook, styles, period, generatedAt, effectiveConfig);

            workbook.write(out);
            return out.toByteArray();
        }
    }

    // =========================================================================
    // SHEET 1: SYNTHÈSE PARTENAIRES
    // =========================================================================
    private void buildSummarySheet(
            XSSFWorkbook wb, StylePalette s, String period, String generatedAt, List<PartnerRow> rows, boolean partnerScope
    ) {
        XSSFSheet sheet = wb.createSheet("Synthèse Partenaires");
        configureSheetBasics(sheet, true);

        int totalCols = 14;
        createTitleBanner(sheet, s, "CONTRAT QUALITÉ PARTENAIRE — SYNTHÈSE GLOBALE (" + period + ")",
                partnerScope
                        ? "Export du partenaire " + rows.get(0).partner() + " • Généré le " + generatedAt
                        : "Export consolidé de tous les partenaires • Généré le " + generatedAt + " • " +
                        rows.stream().filter(r -> !isGlobal(r.partner()) && !isUnknown(r.partner())).count() + " partenaires actifs",
                totalCols);

        // Group header row (Row 2)
        Row grpRow = sheet.createRow(2);
        grpRow.setHeightInPoints(24);
        mergeAndStyle(sheet, grpRow, 0, 3, "IDENTIFICATION & VOLUMES", s.groupHeaderDark);
        mergeAndStyle(sheet, grpRow, 4, 6, "PÔLE RACC (19 KPI)", s.groupHeaderBlue);
        mergeAndStyle(sheet, grpRow, 7, 9, "PÔLE SAV (7 KPI)", s.groupHeaderIndigo);
        mergeAndStyle(sheet, grpRow, 10, 13, "BILAN GLOBAL CONSOLIDÉ", s.groupHeaderEmerald);

        // Column headers (Row 3)
        String[] headers = {
                "Rang", "Partenaire", "Vol. RDV RACC", "Vol. SAV",
                "Bonus RACC (+)", "Malus RACC (-)", "Net RACC",
                "Bonus SAV (+)", "Malus SAV (-)", "Net SAV",
                "Total Bonus (+)", "Total Malus (-)", "Solde Net Global", "Statut"
        };
        Row hdrRow = sheet.createRow(3);
        hdrRow.setHeightInPoints(22);
        for (int c = 0; c < headers.length; c++) {
            Cell cell = hdrRow.createCell(c);
            cell.setCellValue(headers[c]);
            if (c <= 3) cell.setCellStyle(s.subHeaderSlate);
            else if (c <= 6) cell.setCellStyle(s.subHeaderBlue);
            else if (c <= 9) cell.setCellStyle(s.subHeaderIndigo);
            else cell.setCellStyle(s.subHeaderEmerald);
        }

        int rowIdx = 4;
        int rank = 1;
        for (PartnerRow pr : rows) {
            Row r = sheet.createRow(rowIdx);
            r.setHeightInPoints(22);

            boolean global = isGlobal(pr.partner());
            boolean unknown = isUnknown(pr.partner());
            boolean zebra = (rowIdx % 2 == 1);

            // Rang
            Cell cRank = r.createCell(0);
            if (global) {
                cRank.setCellValue("GLOBAL");
                cRank.setCellStyle(s.globalCenter);
            } else if (unknown) {
                cRank.setCellValue("—");
                cRank.setCellStyle(s.unknownCenter);
            } else {
                cRank.setCellValue(rank++);
                cRank.setCellStyle(zebra ? s.centerZebra : s.centerPlain);
            }

            // Partenaire
            Cell cName = r.createCell(1);
            cName.setCellValue(global ? "VUE GLOBALE CONSOLIDÉE" : pr.partner());
            cName.setCellStyle(global ? s.globalText : unknown ? s.unknownText : (zebra ? s.textBoldZebra : s.textBoldPlain));

            // Volumes
            setIntCell(r, 2, pr.rdvVolume(), global ? s.globalInt : unknown ? s.unknownInt : (zebra ? s.intZebra : s.intPlain));
            setIntCell(r, 3, pr.savVolume(), global ? s.globalInt : unknown ? s.unknownInt : (zebra ? s.intZebra : s.intPlain));

            // RACC
            setBonusCell(r, 4, pr.raccBonusPos(), true, global, unknown, zebra, s);
            setBonusCell(r, 5, pr.raccMalusNeg(), false, global, unknown, zebra, s);
            setNetCell(r, 6, pr.raccNet(), global, unknown, zebra, s);

            // SAV
            setBonusCell(r, 7, pr.savBonusPos(), true, global, unknown, zebra, s);
            setBonusCell(r, 8, pr.savMalusNeg(), false, global, unknown, zebra, s);
            setNetCell(r, 9, pr.savNet(), global, unknown, zebra, s);

            // GLOBAL
            setBonusCell(r, 10, pr.totalBonusPos(), true, global, unknown, zebra, s);
            setBonusCell(r, 11, pr.totalMalusNeg(), false, global, unknown, zebra, s);
            setNetCell(r, 12, pr.totalNet(), global, unknown, zebra, s);

            // Statut
            Cell cStat = r.createCell(13);
            if (pr.totalNet() > 0.00001) {
                cStat.setCellValue("BONUS");
                cStat.setCellStyle(s.badgeBonus);
            } else if (pr.totalNet() < -0.00001) {
                cStat.setCellValue("MALUS");
                cStat.setCellStyle(s.badgeMalus);
            } else {
                cStat.setCellValue("NEUTRE");
                cStat.setCellStyle(s.badgeNeutral);
            }

            rowIdx++;
        }

        sheet.setAutoFilter(new CellRangeAddress(3, Math.max(3, rowIdx - 1), 0, totalCols - 1));
        sheet.createFreezePane(2, 4);

        int[] widths = {10, 28, 16, 13, 16, 16, 14, 15, 15, 14, 16, 16, 17, 13};
        for (int i = 0; i < widths.length; i++) {
            sheet.setColumnWidth(i, widths[i] * 256);
        }
    }

    // =========================================================================
    // SHEETS 2, 3, 4: GROUPED INDICATOR MATRICES
    // =========================================================================
    private void buildGroupedIndicatorSheet(
            XSSFWorkbook wb,
            StylePalette s,
            String sheetName,
            String title,
            String period,
            String generatedAt,
            List<PartnerRow> rows,
            List<IndicatorDef> indicators,
            boolean savTheme
    ) {
        XSSFSheet sheet = wb.createSheet(sheetName);
        configureSheetBasics(sheet, true);

        // Layout: Col 0 = Partenaire | Each indicator = 5 cols (Num, Dénum, Résultat, Bonus, Malus) | Last 3 cols = Synthèse (Bonus +, Malus -, Net)
        int totalCols = 1 + (indicators.size() * 5) + 3;
        createTitleBanner(sheet, s, title + " — " + period,
                "Lecture horizontale par bloc d'indicateur (colonne Partenaire figée) • Généré le " + generatedAt,
                totalCols);

        Row grpRow = sheet.createRow(2);
        grpRow.setHeightInPoints(25);
        Row hdrRow = sheet.createRow(3);
        hdrRow.setHeightInPoints(21);

        // Col 0: Partenaire
        Cell cPartGrp = grpRow.createCell(0);
        cPartGrp.setCellValue("PARTENAIRE");
        cPartGrp.setCellStyle(s.groupHeaderDark);
        Cell cPartHdr = hdrRow.createCell(0);
        cPartHdr.setCellValue("Entreprise");
        cPartHdr.setCellStyle(s.subHeaderSlate);

        int col = 1;
        for (int idx = 0; idx < indicators.size(); idx++) {
            IndicatorDef ind = indicators.get(idx);
            boolean alt = (idx % 2 == 1);
            XSSFCellStyle gStyle = savTheme
                    ? (alt ? s.groupHeaderDark : s.groupHeaderIndigo)
                    : (alt ? s.groupHeaderDark : s.groupHeaderBlue);
            XSSFCellStyle subStyle = savTheme
                    ? (alt ? s.subHeaderSlate : s.subHeaderIndigo)
                    : (alt ? s.subHeaderSlate : s.subHeaderBlue);

            mergeAndStyle(sheet, grpRow, col, col + 4, ind.shortTitle(), gStyle);

            String[] subHeaders = ind.isRaw()
                    ? new String[]{"90e c.", "N", "Résultat", "Bonus", "Malus"}
                    : new String[]{"Num", "Dénum", "Résultat", "Bonus", "Malus"};
            for (int k = 0; k < 5; k++) {
                Cell sc = hdrRow.createCell(col + k);
                sc.setCellValue(subHeaders[k]);
                sc.setCellStyle(subStyle);
            }
            col += 5;
        }

        // Summary block at the right end
        mergeAndStyle(sheet, grpRow, col, col + 2, "SYNTHÈSE ONGLET", s.groupHeaderEmerald);
        String[] sumSubs = {"Total Bonus (+)", "Total Malus (-)", "Solde Net"};
        for (int k = 0; k < 3; k++) {
            Cell sc = hdrRow.createCell(col + k);
            sc.setCellValue(sumSubs[k]);
            sc.setCellStyle(s.subHeaderEmerald);
        }

        // Data rows
        int rowIdx = 4;
        for (PartnerRow pr : rows) {
            Row r = sheet.createRow(rowIdx);
            r.setHeightInPoints(21);
            boolean global = isGlobal(pr.partner());
            boolean unknown = isUnknown(pr.partner());
            boolean zebra = (rowIdx % 2 == 1);

            Cell cPartner = r.createCell(0);
            cPartner.setCellValue(global ? "GLOBAL (CONSOLIDÉ)" : pr.partner());
            cPartner.setCellStyle(global ? s.globalText : unknown ? s.unknownText : (zebra ? s.textBoldZebra : s.textBoldPlain));

            double sheetBonusPos = 0.0;
            double sheetMalusNeg = 0.0;

            int c = 1;
            for (IndicatorDef ind : indicators) {
                IndicatorResult stat = getIndicatorStat(pr.report(), ind.id());
                int num = stat != null ? stat.getNum() : 0;
                int denum = stat != null ? stat.getDenum() : 0;
                double resultat = stat != null ? stat.getResultat() : 0.0;

                BonusResultItem bItem = pr.bonuses().get(ind.id());
                double bVal = bItem != null ? bItem.getBonusCalcule() : 0.0;
                double bonusPos = bVal > 0.000001 ? bVal : 0.0;
                double malusNeg = bVal < -0.000001 ? bVal : 0.0;

                sheetBonusPos += bonusPos;
                sheetMalusNeg += malusNeg;

                XSSFCellStyle intSt = global ? s.globalInt : unknown ? s.unknownInt : (zebra ? s.intZebra : s.intPlain);
                XSSFCellStyle mutedSt = global ? s.globalMuted : unknown ? s.unknownMuted : (zebra ? s.mutedZebra : s.mutedPlain);

                if (denum <= 0) {
                    setDashCell(r, c, mutedSt);
                    setDashCell(r, c + 1, mutedSt);
                    setDashCell(r, c + 2, mutedSt);
                    setDashCell(r, c + 3, mutedSt);
                    setDashCell(r, c + 4, mutedSt);
                } else {
                    if (ind.isRaw()) {
                        Cell cNum = r.createCell(c);
                        cNum.setCellValue("90e");
                        cNum.setCellStyle(mutedSt);
                    } else {
                        setIntCell(r, c, num, intSt);
                    }
                    setIntCell(r, c + 1, denum, intSt);

                    Cell cRes = r.createCell(c + 2);
                    cRes.setCellValue(resultat);
                    if (ind.isRaw()) {
                        cRes.setCellStyle(global ? s.globalDec : unknown ? s.unknownDec : (zebra ? s.decZebra : s.decPlain));
                    } else {
                        cRes.setCellStyle(global ? s.globalPct : unknown ? s.unknownPct : (zebra ? s.pctZebra : s.pctPlain));
                    }

                    setBonusCell(r, c + 3, bonusPos, true, global, unknown, zebra, s);
                    setBonusCell(r, c + 4, malusNeg, false, global, unknown, zebra, s);
                }
                c += 5;
            }

            setBonusCell(r, c, sheetBonusPos, true, global, unknown, zebra, s);
            setBonusCell(r, c + 1, sheetMalusNeg, false, global, unknown, zebra, s);
            setNetCell(r, c + 2, sheetBonusPos + sheetMalusNeg, global, unknown, zebra, s);

            rowIdx++;
        }

        // AutoFilter & Freeze Partner column + top 4 rows
        sheet.setAutoFilter(new CellRangeAddress(3, Math.max(3, rowIdx - 1), 0, totalCols - 1));
        sheet.createFreezePane(1, 4);

        // Column widths
        sheet.setColumnWidth(0, 27 * 256);
        int cw = 1;
        for (int i = 0; i < indicators.size(); i++) {
            sheet.setColumnWidth(cw, 9 * 256);      // Num
            sheet.setColumnWidth(cw + 1, 10 * 256); // Dénum
            sheet.setColumnWidth(cw + 2, 11 * 256); // Résultat
            sheet.setColumnWidth(cw + 3, 11 * 256); // Bonus
            sheet.setColumnWidth(cw + 4, 11 * 256); // Malus
            cw += 5;
        }
        sheet.setColumnWidth(cw, 15 * 256);
        sheet.setColumnWidth(cw + 1, 15 * 256);
        sheet.setColumnWidth(cw + 2, 14 * 256);
    }

    // =========================================================================
    // SHEET 5: BASE DÉTAILLÉE (NORMALIZED — FILTER & PIVOT READY)
    // =========================================================================
    private void buildDetailedNormalizedSheet(
            XSSFWorkbook wb,
            StylePalette s,
            String period,
            String generatedAt,
            List<PartnerRow> rows,
            BonusConfigRequest config
    ) {
        XSSFSheet sheet = wb.createSheet("Base Détaillée");
        configureSheetBasics(sheet, true);

        int totalCols = 16;
        createTitleBanner(sheet, s, "BASE DÉTAILLÉE — TOUS PARTENAIRES × TOUS INDICATEURS (" + period + ")",
                "Format tabulaire filtrable et prêt pour Tableaux Croisés Dynamiques (TCD) • Généré le " + generatedAt,
                totalCols);

        String[] headers = {
                "Période", "Partenaire", "Catégorie", "Code", "Indicateur", "Zone",
                "Num", "Dénum", "Résultat", "PDM",
                "Cible Min (G)", "Cible Max (H)",
                "Bonus (+)", "Malus (-)", "Net Bonus/Malus", "Statut"
        };
        Row hdrRow = sheet.createRow(2);
        hdrRow.setHeightInPoints(24);
        for (int c = 0; c < headers.length; c++) {
            Cell cell = hdrRow.createCell(c);
            cell.setCellValue(headers[c]);
            cell.setCellStyle(s.groupHeaderDark);
        }

        int rowIdx = 3;
        for (PartnerRow pr : rows) {
            boolean global = isGlobal(pr.partner());
            boolean unknown = isUnknown(pr.partner());

            for (IndicatorDef ind : ALL_INDICATORS) {
                Row r = sheet.createRow(rowIdx);
                r.setHeightInPoints(20);
                boolean zebra = (rowIdx % 2 == 1);

                IndicatorResult stat = getIndicatorStat(pr.report(), ind.id());
                int num = stat != null ? stat.getNum() : 0;
                int denum = stat != null ? stat.getDenum() : 0;
                double resultat = stat != null ? stat.getResultat() : 0.0;

                BonusResultItem bItem = pr.bonuses().get(ind.id());
                double pdm = bItem != null ? bItem.getPdm() : 0.0;
                double bVal = bItem != null ? bItem.getBonusCalcule() : 0.0;
                double bonusPos = bVal > 0.000001 ? bVal : 0.0;
                double malusNeg = bVal < -0.000001 ? bVal : 0.0;

                BonusTargetConfig tgt = config.getTargets() != null ? config.getTargets().get(ind.id()) : null;

                XSSFCellStyle txtSt = global ? s.globalText : unknown ? s.unknownText : (zebra ? s.textZebra : s.textPlain);
                XSSFCellStyle txtBoldSt = global ? s.globalText : unknown ? s.unknownText : (zebra ? s.textBoldZebra : s.textBoldPlain);
                XSSFCellStyle ctrSt = global ? s.globalCenter : unknown ? s.unknownCenter : (zebra ? s.centerZebra : s.centerPlain);
                XSSFCellStyle intSt = global ? s.globalInt : unknown ? s.unknownInt : (zebra ? s.intZebra : s.intPlain);
                XSSFCellStyle mutedSt = global ? s.globalMuted : unknown ? s.unknownMuted : (zebra ? s.mutedZebra : s.mutedPlain);

                Cell c0 = r.createCell(0);
                c0.setCellValue(period);
                c0.setCellStyle(ctrSt);

                Cell c1 = r.createCell(1);
                c1.setCellValue(pr.partner());
                c1.setCellStyle(txtBoldSt);

                Cell c2 = r.createCell(2);
                c2.setCellValue(ind.category());
                c2.setCellStyle(txtSt);

                Cell c3 = r.createCell(3);
                c3.setCellValue(ind.id());
                c3.setCellStyle(ctrSt);

                Cell c4 = r.createCell(4);
                c4.setCellValue(ind.fullLabel());
                c4.setCellStyle(txtSt);

                Cell c5 = r.createCell(5);
                c5.setCellValue(ind.zone());
                c5.setCellStyle(ctrSt);

                if (denum <= 0) {
                    setDashCell(r, 6, mutedSt);
                    setDashCell(r, 7, mutedSt);
                    setDashCell(r, 8, mutedSt);
                    setDashCell(r, 9, mutedSt);
                } else {
                    if (ind.isRaw()) {
                        Cell cNum = r.createCell(6);
                        cNum.setCellValue("90e cent.");
                        cNum.setCellStyle(mutedSt);
                    } else {
                        setIntCell(r, 6, num, intSt);
                    }
                    setIntCell(r, 7, denum, intSt);

                    Cell cRes = r.createCell(8);
                    cRes.setCellValue(resultat);
                    cRes.setCellStyle(ind.isRaw()
                            ? (global ? s.globalDec : unknown ? s.unknownDec : (zebra ? s.decZebra : s.decPlain))
                            : (global ? s.globalPct : unknown ? s.unknownPct : (zebra ? s.pctZebra : s.pctPlain)));

                    if (ind.isR1R2()) {
                        Cell cPdm = r.createCell(9);
                        cPdm.setCellValue(pdm);
                        cPdm.setCellStyle(global ? s.globalPct : unknown ? s.unknownPct : (zebra ? s.pctZebra : s.pctPlain));
                    } else {
                        setDashCell(r, 9, mutedSt);
                    }
                }

                // Targets
                if (tgt != null) {
                    double div = ind.isRaw() ? 1.0 : 100.0;
                    Cell cMin = r.createCell(10);
                    cMin.setCellValue(tgt.getPointMin() / div);
                    cMin.setCellStyle(ind.isRaw()
                            ? (zebra ? s.decZebra : s.decPlain)
                            : (zebra ? s.pctZebra : s.pctPlain));

                    Cell cMax = r.createCell(11);
                    cMax.setCellValue(tgt.getPointMax() / div);
                    cMax.setCellStyle(ind.isRaw()
                            ? (zebra ? s.decZebra : s.decPlain)
                            : (zebra ? s.pctZebra : s.pctPlain));
                } else {
                    setDashCell(r, 10, mutedSt);
                    setDashCell(r, 11, mutedSt);
                }

                // Bonus / Malus / Net
                if (denum <= 0) {
                    setDashCell(r, 12, mutedSt);
                    setDashCell(r, 13, mutedSt);
                    setDashCell(r, 14, mutedSt);
                    Cell cSt = r.createCell(15);
                    cSt.setCellValue("NON RENSEIGNÉ");
                    cSt.setCellStyle(s.badgeNeutral);
                } else {
                    setBonusCell(r, 12, bonusPos, true, global, unknown, zebra, s);
                    setBonusCell(r, 13, malusNeg, false, global, unknown, zebra, s);
                    setNetCell(r, 14, bVal, global, unknown, zebra, s);

                    Cell cSt = r.createCell(15);
                    if (bVal > 0.000001) {
                        cSt.setCellValue("BONUS");
                        cSt.setCellStyle(s.badgeBonus);
                    } else if (bVal < -0.000001) {
                        cSt.setCellValue("MALUS");
                        cSt.setCellStyle(s.badgeMalus);
                    } else {
                        cSt.setCellValue("NEUTRE");
                        cSt.setCellStyle(s.badgeNeutral);
                    }
                }

                rowIdx++;
            }
        }

        sheet.setAutoFilter(new CellRangeAddress(2, Math.max(2, rowIdx - 1), 0, totalCols - 1));
        sheet.createFreezePane(2, 3);

        int[] widths = {11, 24, 16, 17, 29, 10, 11, 11, 12, 10, 13, 13, 13, 13, 15, 16};
        for (int i = 0; i < widths.length; i++) {
            sheet.setColumnWidth(i, widths[i] * 256);
        }
    }

    // =========================================================================
    // SHEET 6: PARAMÈTRES & SEUILS CONTRACTUELS
    // =========================================================================
    private void buildParametersSheet(
            XSSFWorkbook wb, StylePalette s, String period, String generatedAt, BonusConfigRequest config
    ) {
        XSSFSheet sheet = wb.createSheet("Paramètres & Seuils");
        configureSheetBasics(sheet, false);

        int totalCols = 8;
        createTitleBanner(sheet, s, "PARAMÈTRES & SEUILS CONTRACTUELS UTILISÉS (" + period + ")",
                "Barème appliqué pour le calcul des Bonus et Malus dans cet export • Généré le " + generatedAt,
                totalCols);

        String[] headers = {
                "Catégorie", "Code Indicateur", "Libellé", "Zone",
                "Loi de Calcul", "Seuil Min (G)", "Seuil Max (H)", "Plage Bonus/Malus"
        };
        Row hdrRow = sheet.createRow(2);
        hdrRow.setHeightInPoints(24);
        for (int c = 0; c < headers.length; c++) {
            Cell cell = hdrRow.createCell(c);
            cell.setCellValue(headers[c]);
            cell.setCellStyle(s.groupHeaderDark);
        }

        int rowIdx = 3;
        for (IndicatorDef ind : ALL_INDICATORS) {
            Row r = sheet.createRow(rowIdx);
            r.setHeightInPoints(20);
            boolean zebra = (rowIdx % 2 == 1);

            BonusTargetConfig tgt = config.getTargets() != null ? config.getTargets().get(ind.id()) : null;
            XSSFCellStyle txtSt = zebra ? s.textZebra : s.textPlain;
            XSSFCellStyle ctrSt = zebra ? s.centerZebra : s.centerPlain;

            Cell c0 = r.createCell(0); c0.setCellValue(ind.category()); c0.setCellStyle(txtSt);
            Cell c1 = r.createCell(1); c1.setCellValue(ind.id()); c1.setCellStyle(ctrSt);
            Cell c2 = r.createCell(2); c2.setCellValue(ind.fullLabel()); c2.setCellStyle(zebra ? s.textBoldZebra : s.textBoldPlain);
            Cell c3 = r.createCell(3); c3.setCellValue(ind.zone()); c3.setCellStyle(ctrSt);
            Cell c4 = r.createCell(4); c4.setCellValue(ind.formula()); c4.setCellStyle(ctrSt);

            if (tgt != null) {
                double div = ind.isRaw() ? 1.0 : 100.0;
                Cell c5 = r.createCell(5);
                c5.setCellValue(tgt.getPointMin() / div);
                c5.setCellStyle(ind.isRaw() ? (zebra ? s.decZebra : s.decPlain) : (zebra ? s.pctZebra : s.pctPlain));

                Cell c6 = r.createCell(6);
                c6.setCellValue(tgt.getPointMax() / div);
                c6.setCellStyle(ind.isRaw() ? (zebra ? s.decZebra : s.decPlain) : (zebra ? s.pctZebra : s.pctPlain));

                double bMin = tgt.getBonusMin() != null ? tgt.getBonusMin() : config.getBonusMin();
                double bMax = tgt.getBonusMax() != null ? tgt.getBonusMax() : config.getBonusMax();
                Cell c7 = r.createCell(7);
                c7.setCellValue(String.format(Locale.FRANCE, "%.1f%% à +%.1f%%", bMin, bMax));
                c7.setCellStyle(ctrSt);
            }
            rowIdx++;
        }

        sheet.createFreezePane(0, 3);
        int[] widths = {17, 18, 32, 11, 18, 15, 15, 20};
        for (int i = 0; i < widths.length; i++) {
            sheet.setColumnWidth(i, widths[i] * 256);
        }
    }

    // =========================================================================
    // HELPERS
    // =========================================================================
    private List<PartnerRow> buildOrderedPartnerRows(
            List<MonthlyReport> reports,
            Map<String, Map<String, BonusResultItem>> allBonuses
    ) {
        List<PartnerRow> list = new ArrayList<>();
        for (MonthlyReport rep : reports) {
            String partner = (rep.getPartenaire() == null || rep.getPartenaire().isBlank()) ? "GLOBAL" : rep.getPartenaire();
            Map<String, BonusResultItem> bMap = allBonuses.getOrDefault(partner, Collections.emptyMap());

            double raccPos = 0, raccNeg = 0, savPos = 0, savNeg = 0;
            for (IndicatorDef ind : ALL_INDICATORS) {
                BonusResultItem item = bMap.get(ind.id());
                double b = item != null ? item.getBonusCalcule() : 0.0;
                boolean isSav = ind.category().equals("SAV");
                if (isSav) {
                    if (b > 0) savPos += b;
                    else if (b < 0) savNeg += b;
                } else {
                    if (b > 0) raccPos += b;
                    else if (b < 0) raccNeg += b;
                }
            }

            int rdvVol = rep.getTnh() != null ? rep.getTnh().getDenum() : 0;
            int savVol = rep.getSavPerf() != null ? rep.getSavPerf().getDenum() : 0;

            list.add(new PartnerRow(
                    partner, rep, bMap,
                    raccPos, raccNeg, raccPos + raccNeg,
                    savPos, savNeg, savPos + savNeg,
                    raccPos + savPos, raccNeg + savNeg, (raccPos + raccNeg) + (savPos + savNeg),
                    rdvVol, savVol
            ));
        }

        // Order: GLOBAL first -> Known partners sorted by Net Global DESC (tie-breaker RDV volume DESC) -> INCONNU last
        list.sort((a, b) -> {
            if (isGlobal(a.partner()) && !isGlobal(b.partner())) return -1;
            if (!isGlobal(a.partner()) && isGlobal(b.partner())) return 1;
            if (isUnknown(a.partner()) && !isUnknown(b.partner())) return 1;
            if (!isUnknown(a.partner()) && isUnknown(b.partner())) return -1;
            int cmp = Double.compare(b.totalNet(), a.totalNet());
            if (cmp != 0) return cmp;
            int volCmp = Integer.compare(b.rdvVolume(), a.rdvVolume());
            if (volCmp != 0) return volCmp;
            return a.partner().compareToIgnoreCase(b.partner());
        });

        return list;
    }

    private IndicatorResult getIndicatorStat(MonthlyReport report, String indicatorId) {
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

    public BonusConfigRequest ensureConfig(BonusConfigRequest req) {
        if (req != null && req.getTargets() != null && !req.getTargets().isEmpty()) {
            return req;
        }
        BonusConfigRequest def = new BonusConfigRequest();
        def.setBonusMin(-2.0);
        def.setBonusMax(3.0);
        def.setFacteurG29(1.0);
        def.setFacteurG44(1.0);
        def.setFacteurG45(1.0);
        def.setFacteurG46(1.0);
        Map<String, BonusTargetConfig> t = new LinkedHashMap<>();
        putTarget(t, "PLP-A", 94, 99, -2.0, 3.0);
        putTarget(t, "PLP-B", 92, 98, -2.0, 3.0);
        putTarget(t, "PLP-C", 91, 98, -2.0, 3.0);
        putTarget(t, "Hotline-A", 86, 93, -2.0, 3.0);
        putTarget(t, "Hotline-B", 79, 90, -2.0, 3.0);
        putTarget(t, "Hotline-C", 78, 85, -2.0, 3.0);
        putTarget(t, "Construction-A", 79, 87, -2.0, 3.0);
        putTarget(t, "Construction-B", 76, 86, -2.0, 3.0);
        putTarget(t, "Construction-C", 70, 80, -2.0, 3.0);
        putTarget(t, "RANG2-A", 70, 74, -2.0, 3.0);
        putTarget(t, "RANG2-B", 66, 77, -2.0, 3.0);
        putTarget(t, "RANG2-C", 60, 65, -2.0, 3.0);
        putTarget(t, "SATCLI_OK", 88, 95, -2.0, 3.0);
        putTarget(t, "SATCLI_NOK", 39, 59, -2.0, 2.0);
        putTarget(t, "PLAINTE", 2, 0.5, -2.0, 2.0);
        putTarget(t, "GEM_NOK", 80, 89, -1.0, 1.0);
        putTarget(t, "TNH", 1.5, 0.5, -2.0, 1.0);
        putTarget(t, "CADRAGE", 2, 1, -2.0, 1.0);
        putTarget(t, "INCOHERENCE_PTO", 0.5, 0, -2.0, 1.0);
        putTarget(t, "SAV_PERF", 81, 88, -2.0, 2.0);
        putTarget(t, "SAV_SECURISATION", 3, 0, -2.0, 2.0);
        putTarget(t, "AUDIT", 2, 0, -1.0, 1.0);
        putTarget(t, "SAV_SATCLI", 10, 0, -2.0, 2.0);
        putTarget(t, "SAV_CCR", 2, 1, -3.0, 3.0);
        putTarget(t, "REE", 7, 2, -2.0, 2.0);
        putTarget(t, "SAV_TNH", 5, 2, -2.0, 1.0);
        def.setTargets(t);

        var saved = bonusCalculationService.getSavedConfig();
        if (saved != null && saved.isCustomized() && saved.getTargets() != null && !saved.getTargets().isEmpty()) {
            t.putAll(saved.getTargets());
        }
        return def;
    }

    private void putTarget(Map<String, BonusTargetConfig> map, String id, double min, double max, double bMin, double bMax) {
        BonusTargetConfig cfg = new BonusTargetConfig();
        cfg.setPointMin(min);
        cfg.setPointMax(max);
        cfg.setBonusMin(bMin);
        cfg.setBonusMax(bMax);
        map.put(id, cfg);
    }

    private void configureSheetBasics(XSSFSheet sheet, boolean landscape) {
        sheet.setDisplayGridlines(true);
        sheet.setFitToPage(true);
        PrintSetup ps = sheet.getPrintSetup();
        ps.setLandscape(landscape);
        ps.setFitWidth((short) 1);
        ps.setFitHeight((short) 0);
    }

    private void createTitleBanner(XSSFSheet sheet, StylePalette s, String title, String subtitle, int totalCols) {
        Row titleRow = sheet.createRow(0);
        titleRow.setHeightInPoints(30);
        mergeAndStyle(sheet, titleRow, 0, totalCols - 1, title, s.titleBanner);

        Row subRow = sheet.createRow(1);
        subRow.setHeightInPoints(20);
        mergeAndStyle(sheet, subRow, 0, totalCols - 1, subtitle, s.subtitleBanner);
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

    private void setIntCell(Row row, int col, int value, XSSFCellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue(value);
        cell.setCellStyle(style);
    }

    private void setDashCell(Row row, int col, XSSFCellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue("—");
        cell.setCellStyle(style);
    }

    private void setBonusCell(Row row, int col, double val, boolean isBonusCol, boolean global, boolean unknown, boolean zebra, StylePalette s) {
        Cell cell = row.createCell(col);
        if (Math.abs(val) < 0.000001) {
            cell.setCellValue("—");
            cell.setCellStyle(global ? s.globalMuted : unknown ? s.unknownMuted : (zebra ? s.mutedZebra : s.mutedPlain));
        } else {
            cell.setCellValue(val);
            cell.setCellStyle(isBonusCol ? s.bonusPos : s.malusNeg);
        }
    }

    private void setNetCell(Row row, int col, double val, boolean global, boolean unknown, boolean zebra, StylePalette s) {
        Cell cell = row.createCell(col);
        cell.setCellValue(val);
        if (val > 0.000001) {
            cell.setCellStyle(s.bonusPos);
        } else if (val < -0.000001) {
            cell.setCellStyle(s.malusNeg);
        } else {
            cell.setCellStyle(global ? s.globalSignedPct : unknown ? s.unknownSignedPct : (zebra ? s.signedPctZebra : s.signedPctPlain));
        }
    }

    private boolean isGlobal(String p) {
        return "GLOBAL".equalsIgnoreCase(p);
    }

    private boolean isUnknown(String p) {
        return "INCONNU".equalsIgnoreCase(p);
    }

    // =========================================================================
    // REUSABLE STYLE PALETTE (Executive Light / Navy / Emerald / Rose)
    // =========================================================================
    private static final class StylePalette {
        final XSSFCellStyle titleBanner;
        final XSSFCellStyle subtitleBanner;

        final XSSFCellStyle groupHeaderDark;
        final XSSFCellStyle groupHeaderBlue;
        final XSSFCellStyle groupHeaderIndigo;
        final XSSFCellStyle groupHeaderEmerald;

        final XSSFCellStyle subHeaderSlate;
        final XSSFCellStyle subHeaderBlue;
        final XSSFCellStyle subHeaderIndigo;
        final XSSFCellStyle subHeaderEmerald;

        final XSSFCellStyle textPlain, textZebra;
        final XSSFCellStyle textBoldPlain, textBoldZebra;
        final XSSFCellStyle centerPlain, centerZebra;
        final XSSFCellStyle intPlain, intZebra;
        final XSSFCellStyle pctPlain, pctZebra;
        final XSSFCellStyle decPlain, decZebra;
        final XSSFCellStyle signedPctPlain, signedPctZebra;
        final XSSFCellStyle mutedPlain, mutedZebra;

        final XSSFCellStyle globalText, globalCenter, globalInt, globalPct, globalDec, globalSignedPct, globalMuted;
        final XSSFCellStyle unknownText, unknownCenter, unknownInt, unknownPct, unknownDec, unknownSignedPct, unknownMuted;

        final XSSFCellStyle bonusPos;
        final XSSFCellStyle malusNeg;
        final XSSFCellStyle badgeBonus;
        final XSSFCellStyle badgeMalus;
        final XSSFCellStyle badgeNeutral;

        StylePalette(XSSFWorkbook wb) {
            DataFormat fmt = wb.createDataFormat();
            short fmtInt = fmt.getFormat("#,##0");
            short fmtPct = fmt.getFormat("0.00%");
            short fmtDec = fmt.getFormat("0.00");
            short fmtSignedPct = fmt.getFormat("+0.00%;-0.00%;0.00%");

            XSSFColor cNavy = rgb(15, 23, 42);
            XSSFColor cSlateBlue = rgb(30, 58, 138);
            XSSFColor cIndigo = rgb(49, 46, 129);
            XSSFColor cEmeraldDark = rgb(6, 78, 59);

            XSSFColor cSubSlate = rgb(226, 232, 240);
            XSSFColor cSubBlue = rgb(219, 234, 254);
            XSSFColor cSubIndigo = rgb(224, 231, 255);
            XSSFColor cSubEmerald = rgb(209, 250, 229);

            XSSFColor cWhite = rgb(255, 255, 255);
            XSSFColor cZebra = rgb(248, 250, 252);
            XSSFColor cGlobalBg = rgb(239, 246, 255);
            XSSFColor cUnknownBg = rgb(255, 251, 235);
            XSSFColor cBonusBg = rgb(236, 253, 245);
            XSSFColor cMalusBg = rgb(255, 241, 242);
            XSSFColor cNeutralBg = rgb(241, 245, 249);
            XSSFColor cBorder = rgb(203, 213, 225);

            XSSFColor cTextDark = rgb(15, 23, 42);
            XSSFColor cTextMuted = rgb(148, 163, 184);
            XSSFColor cTextSub = rgb(71, 85, 105);
            XSSFColor cTextBonus = rgb(4, 120, 87);
            XSSFColor cTextMalus = rgb(190, 18, 60);
            XSSFColor cTextGlobal = rgb(30, 58, 138);
            XSSFColor cTextUnknown = rgb(146, 64, 14);

            XSSFFont fTitle = font(wb, 13, true, cWhite);
            XSSFFont fSub = font(wb, 9, false, cTextSub);
            fSub.setItalic(true);
            XSSFFont fGrp = font(wb, 10, true, cWhite);
            XSSFFont fSubHdr = font(wb, 9, true, cTextDark);
            XSSFFont fData = font(wb, 10, false, cTextDark);
            XSSFFont fDataBold = font(wb, 10, true, cTextDark);
            XSSFFont fMuted = font(wb, 10, false, cTextMuted);
            XSSFFont fGlobal = font(wb, 10, true, cTextGlobal);
            XSSFFont fUnknown = font(wb, 10, true, cTextUnknown);
            XSSFFont fBonus = font(wb, 10, true, cTextBonus);
            XSSFFont fMalus = font(wb, 10, true, cTextMalus);
            XSSFFont fBadgeNeutral = font(wb, 9, true, cTextSub);

            titleBanner = createStyle(wb, cNavy, fTitle, HorizontalAlignment.LEFT, null, null);
            titleBanner.setIndention((short) 1);

            subtitleBanner = createStyle(wb, cNeutralBg, fSub, HorizontalAlignment.LEFT, null, cBorder);
            subtitleBanner.setIndention((short) 1);

            groupHeaderDark = createStyle(wb, cNavy, fGrp, HorizontalAlignment.CENTER, null, cBorder);
            groupHeaderBlue = createStyle(wb, cSlateBlue, fGrp, HorizontalAlignment.CENTER, null, cBorder);
            groupHeaderIndigo = createStyle(wb, cIndigo, fGrp, HorizontalAlignment.CENTER, null, cBorder);
            groupHeaderEmerald = createStyle(wb, cEmeraldDark, fGrp, HorizontalAlignment.CENTER, null, cBorder);

            subHeaderSlate = createStyle(wb, cSubSlate, fSubHdr, HorizontalAlignment.CENTER, null, cBorder);
            subHeaderBlue = createStyle(wb, cSubBlue, fSubHdr, HorizontalAlignment.CENTER, null, cBorder);
            subHeaderIndigo = createStyle(wb, cSubIndigo, fSubHdr, HorizontalAlignment.CENTER, null, cBorder);
            subHeaderEmerald = createStyle(wb, cSubEmerald, fSubHdr, HorizontalAlignment.CENTER, null, cBorder);

            textPlain = createStyle(wb, cWhite, fData, HorizontalAlignment.LEFT, null, cBorder);
            textZebra = createStyle(wb, cZebra, fData, HorizontalAlignment.LEFT, null, cBorder);
            textBoldPlain = createStyle(wb, cWhite, fDataBold, HorizontalAlignment.LEFT, null, cBorder);
            textBoldZebra = createStyle(wb, cZebra, fDataBold, HorizontalAlignment.LEFT, null, cBorder);

            centerPlain = createStyle(wb, cWhite, fData, HorizontalAlignment.CENTER, null, cBorder);
            centerZebra = createStyle(wb, cZebra, fData, HorizontalAlignment.CENTER, null, cBorder);

            intPlain = createStyle(wb, cWhite, fData, HorizontalAlignment.RIGHT, fmtInt, cBorder);
            intZebra = createStyle(wb, cZebra, fData, HorizontalAlignment.RIGHT, fmtInt, cBorder);

            pctPlain = createStyle(wb, cWhite, fDataBold, HorizontalAlignment.RIGHT, fmtPct, cBorder);
            pctZebra = createStyle(wb, cZebra, fDataBold, HorizontalAlignment.RIGHT, fmtPct, cBorder);

            decPlain = createStyle(wb, cWhite, fDataBold, HorizontalAlignment.RIGHT, fmtDec, cBorder);
            decZebra = createStyle(wb, cZebra, fDataBold, HorizontalAlignment.RIGHT, fmtDec, cBorder);

            signedPctPlain = createStyle(wb, cWhite, fData, HorizontalAlignment.RIGHT, fmtSignedPct, cBorder);
            signedPctZebra = createStyle(wb, cZebra, fData, HorizontalAlignment.RIGHT, fmtSignedPct, cBorder);

            mutedPlain = createStyle(wb, cWhite, fMuted, HorizontalAlignment.CENTER, null, cBorder);
            mutedZebra = createStyle(wb, cZebra, fMuted, HorizontalAlignment.CENTER, null, cBorder);

            globalText = createStyle(wb, cGlobalBg, fGlobal, HorizontalAlignment.LEFT, null, cBorder);
            globalCenter = createStyle(wb, cGlobalBg, fGlobal, HorizontalAlignment.CENTER, null, cBorder);
            globalInt = createStyle(wb, cGlobalBg, fGlobal, HorizontalAlignment.RIGHT, fmtInt, cBorder);
            globalPct = createStyle(wb, cGlobalBg, fGlobal, HorizontalAlignment.RIGHT, fmtPct, cBorder);
            globalDec = createStyle(wb, cGlobalBg, fGlobal, HorizontalAlignment.RIGHT, fmtDec, cBorder);
            globalSignedPct = createStyle(wb, cGlobalBg, fGlobal, HorizontalAlignment.RIGHT, fmtSignedPct, cBorder);
            globalMuted = createStyle(wb, cGlobalBg, fMuted, HorizontalAlignment.CENTER, null, cBorder);

            unknownText = createStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.LEFT, null, cBorder);
            unknownCenter = createStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.CENTER, null, cBorder);
            unknownInt = createStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.RIGHT, fmtInt, cBorder);
            unknownPct = createStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.RIGHT, fmtPct, cBorder);
            unknownDec = createStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.RIGHT, fmtDec, cBorder);
            unknownSignedPct = createStyle(wb, cUnknownBg, fUnknown, HorizontalAlignment.RIGHT, fmtSignedPct, cBorder);
            unknownMuted = createStyle(wb, cUnknownBg, fMuted, HorizontalAlignment.CENTER, null, cBorder);

            bonusPos = createStyle(wb, cBonusBg, fBonus, HorizontalAlignment.RIGHT, fmtSignedPct, cBorder);
            malusNeg = createStyle(wb, cMalusBg, fMalus, HorizontalAlignment.RIGHT, fmtSignedPct, cBorder);

            badgeBonus = createStyle(wb, cBonusBg, fBonus, HorizontalAlignment.CENTER, null, cBorder);
            badgeMalus = createStyle(wb, cMalusBg, fMalus, HorizontalAlignment.CENTER, null, cBorder);
            badgeNeutral = createStyle(wb, cNeutralBg, fBadgeNeutral, HorizontalAlignment.CENTER, null, cBorder);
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

        private static XSSFCellStyle createStyle(
                XSSFWorkbook wb,
                XSSFColor bg,
                XSSFFont font,
                HorizontalAlignment align,
                Short dataFormat,
                XSSFColor borderColor
        ) {
            XSSFCellStyle st = wb.createCellStyle();
            st.setFillForegroundColor(bg);
            st.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            st.setFont(font);
            st.setAlignment(align);
            st.setVerticalAlignment(VerticalAlignment.CENTER);
            if (dataFormat != null) {
                st.setDataFormat(dataFormat);
            }
            if (borderColor != null) {
                st.setBorderTop(BorderStyle.THIN);
                st.setBorderBottom(BorderStyle.THIN);
                st.setBorderLeft(BorderStyle.THIN);
                st.setBorderRight(BorderStyle.THIN);
                st.setTopBorderColor(borderColor);
                st.setBottomBorderColor(borderColor);
                st.setLeftBorderColor(borderColor);
                st.setRightBorderColor(borderColor);
            }
            return st;
        }
    }
}

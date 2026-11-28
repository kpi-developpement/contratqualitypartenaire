package com.cq.patenaire.service;

import com.cq.patenaire.dto.IndicatorResult;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.repository.MonthlyReportRepository;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ExcelExportServiceTest {

    @Test
    void shouldGenerateMultiSheetWorkbookWithAllIndicatorsAndPartners() throws Exception {
        MonthlyReportRepository repo = mock(MonthlyReportRepository.class);
        BonusCalculationService bonusService = new BonusCalculationService(repo);
        ExcelExportService exportService = new ExcelExportService(repo, bonusService);

        MonthlyReport global = new MonthlyReport("2026-10", "GLOBAL");
        global.getPerfRang1().get("PLP").put("A", new IndicatorResult(98, 100, 0.98));
        global.getPerfRang2().put("A", new IndicatorResult(75, 100, 0.75));
        global.setSatcliOk(new IndicatorResult(96, 100, 0.96));
        global.setTnh(new IndicatorResult(3, 100, 0.03)); // Malus
        global.setSavPerf(new IndicatorResult(90, 100, 0.90)); // Bonus
        global.setAudit(new IndicatorResult(0, 20, 1.5));

        MonthlyReport p1 = new MonthlyReport("2026-10", "SOGETREL");
        p1.getPerfRang1().get("PLP").put("A", new IndicatorResult(99, 100, 0.99));
        p1.setSatcliOk(new IndicatorResult(95, 100, 0.95));
        p1.setTnh(new IndicatorResult(1, 200, 0.005));
        p1.setSavPerf(new IndicatorResult(89, 100, 0.89));

        MonthlyReport p2 = new MonthlyReport("2026-10", "CIRCET");
        p2.getPerfRang1().get("PLP").put("A", new IndicatorResult(80, 100, 0.80));
        p2.setSatcliOk(new IndicatorResult(80, 100, 0.80));
        p2.setTnh(new IndicatorResult(10, 100, 0.10));
        p2.setSavPerf(new IndicatorResult(70, 100, 0.70));

        when(repo.findByPeriod("2026-10")).thenReturn(List.of(p2, global, p1));

        byte[] bytes = exportService.generatePeriodExport("2026-10", null);
        assertNotNull(bytes);
        assertTrue(bytes.length > 5000, "Generated workbook should be non-empty");

        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            assertEquals(6, wb.getNumberOfSheets());
            assertEquals("Synthèse Partenaires", wb.getSheetName(0));
            assertEquals("RACC - Rang 1 & 2", wb.getSheetName(1));
            assertEquals("RACC - Autres KPI", wb.getSheetName(2));
            assertEquals("SAV - Indicateurs", wb.getSheetName(3));
            assertEquals("Base Détaillée", wb.getSheetName(4));
            assertEquals("Paramètres & Seuils", wb.getSheetName(5));

            // Verify GLOBAL is pinned first, SOGETREL (bonus) ranked #1, CIRCET (malus) ranked #2
            Sheet summary = wb.getSheetAt(0);
            assertEquals("GLOBAL", summary.getRow(4).getCell(0).getStringCellValue());
            assertEquals("SOGETREL", summary.getRow(5).getCell(1).getStringCellValue());
            assertEquals("BONUS", summary.getRow(5).getCell(13).getStringCellValue());
            assertEquals("CIRCET", summary.getRow(6).getCell(1).getStringCellValue());
            assertEquals("MALUS", summary.getRow(6).getCell(13).getStringCellValue());

            // Verify Base Détaillée has 3 partners × 26 indicators = 78 data rows (+3 header rows)
            Sheet detail = wb.getSheetAt(4);
            assertEquals(3 + (3 * 26) - 1, detail.getLastRowNum());
        }
    }

    @Test
    void shouldThrowWhenPeriodHasNoReports() {
        MonthlyReportRepository repo = mock(MonthlyReportRepository.class);
        BonusCalculationService bonusService = new BonusCalculationService(repo);
        ExcelExportService exportService = new ExcelExportService(repo, bonusService);

        when(repo.findByPeriod("2025-01")).thenReturn(List.of());

        assertThrows(IllegalArgumentException.class, () -> exportService.generatePeriodExport("2025-01", null));
    }
}

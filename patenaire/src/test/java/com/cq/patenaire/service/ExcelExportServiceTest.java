package com.cq.patenaire.service;

import com.cq.patenaire.controller.ExcelController;
import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.dto.BonusTargetConfig;
import com.cq.patenaire.dto.IndicatorResult;
import com.cq.patenaire.entity.BonusParameterSettings;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.repository.BonusParameterSettingsRepository;
import com.cq.patenaire.repository.MonthlyReportRepository;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;

import java.io.ByteArrayInputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ExcelExportServiceTest {

    @Test
    void shouldGenerateMultiSheetWorkbookWithCleanXlsxFilenameAndSavedConfig() throws Exception {
        MonthlyReportRepository repo = mock(MonthlyReportRepository.class);
        BonusParameterSettingsRepository settingsRepo = mock(BonusParameterSettingsRepository.class);
        BonusCalculationService bonusService = new BonusCalculationService(repo, settingsRepo);
        ExcelExportService exportService = new ExcelExportService(repo, bonusService);
        ExcelProcessingService procService = mock(ExcelProcessingService.class);
        ExcelController controller = new ExcelController(procService, exportService);

        MonthlyReport global = new MonthlyReport("2026-10", "GLOBAL");
        global.getPerfRang1().get("PLP").put("A", new IndicatorResult(98, 100, 0.98));
        global.getPerfRang2().put("A", new IndicatorResult(75, 100, 0.75));
        global.setSatcliOk(new IndicatorResult(96, 100, 0.96));
        global.setTnh(new IndicatorResult(3, 100, 0.03));
        global.setSavPerf(new IndicatorResult(90, 100, 0.90));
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

        ResponseEntity<?> response = controller.exportPeriodExcel("2026-10", null);
        assertEquals(200, response.getStatusCode().value());

        String contentDisp = response.getHeaders().getFirst(HttpHeaders.CONTENT_DISPOSITION);
        assertNotNull(contentDisp);
        assertEquals("attachment; filename=\"ContratQualite_Complet_2026-10.xlsx\"", contentDisp);
        assertFalse(contentDisp.contains("=?UTF-8?"), "Must not use RFC-2047 Q-encoding");

        byte[] bytes = (byte[]) response.getBody();
        assertNotNull(bytes);
        assertTrue(bytes.length > 5000);

        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            assertEquals(6, wb.getNumberOfSheets());
            Sheet summary = wb.getSheetAt(0);
            assertEquals("GLOBAL", summary.getRow(4).getCell(0).getStringCellValue());
            assertEquals("SOGETREL", summary.getRow(5).getCell(1).getStringCellValue());
            assertEquals("BONUS", summary.getRow(5).getCell(13).getStringCellValue());
            assertEquals("CIRCET", summary.getRow(6).getCell(1).getStringCellValue());
            assertEquals("MALUS", summary.getRow(6).getCell(13).getStringCellValue());
        }
    }

    @Test
    void shouldPersistAndRetrieveSavedBonusParameters() {
        MonthlyReportRepository repo = mock(MonthlyReportRepository.class);
        BonusParameterSettingsRepository settingsRepo = mock(BonusParameterSettingsRepository.class);
        AtomicReference<BonusParameterSettings> stored = new AtomicReference<>();

        when(settingsRepo.findById("DEFAULT")).thenAnswer(inv -> Optional.ofNullable(stored.get()));
        when(settingsRepo.save(any(BonusParameterSettings.class))).thenAnswer(inv -> {
            BonusParameterSettings s = inv.getArgument(0);
            stored.set(s);
            return s;
        });

        BonusCalculationService service = new BonusCalculationService(repo, settingsRepo);
        assertFalse(service.getSavedConfig().isCustomized());

        BonusConfigRequest req = new BonusConfigRequest();
        Map<String, BonusTargetConfig> map = new HashMap<>();
        BonusTargetConfig cfg = new BonusTargetConfig();
        cfg.setPointMin(90.0);
        cfg.setPointMax(97.5);
        cfg.setBonusMin(-3.0);
        cfg.setBonusMax(4.0);
        map.put("PLP-A", cfg);
        req.setTargets(map);

        var saved = service.saveConfig(req);
        assertTrue(saved.isCustomized());
        assertNotNull(saved.getUpdatedAt());
        assertEquals(97.5, service.getSavedConfig().getTargets().get("PLP-A").getPointMax());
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

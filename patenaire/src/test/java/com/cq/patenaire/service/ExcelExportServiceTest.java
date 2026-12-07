package com.cq.patenaire.service;

import com.cq.patenaire.controller.ExcelController;
import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.dto.BonusTargetConfig;
import com.cq.patenaire.dto.IndicatorResult;
import com.cq.patenaire.entity.BonusParameterSettings;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.entity.TechnicianMonthlyReport;
import com.cq.patenaire.repository.BonusParameterSettingsRepository;
import com.cq.patenaire.repository.MonthlyReportRepository;
import com.cq.patenaire.repository.TechnicianMonthlyReportRepository;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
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
    void shouldGenerateTwoSheetPartnerAndKynMatrixExport() throws Exception {
        MonthlyReportRepository repo = mock(MonthlyReportRepository.class);
        TechnicianMonthlyReportRepository techRepo = mock(TechnicianMonthlyReportRepository.class);
        BonusParameterSettingsRepository settingsRepo = mock(BonusParameterSettingsRepository.class);
        BonusCalculationService bonusService = new BonusCalculationService(repo, settingsRepo);
        ExcelExportService exportService = new ExcelExportService(repo, bonusService);
        PartnerKynExcelExportService kynExportService = new PartnerKynExcelExportService(
                repo, techRepo, bonusService, exportService
        );
        ExcelController controller = new ExcelController(mock(ExcelProcessingService.class), exportService, kynExportService);

        MonthlyReport global = new MonthlyReport("2026-11", "GLOBAL");
        global.setSatcliOk(new IndicatorResult(292, 341, 292.0 / 341.0));
        global.setTnh(new IndicatorResult(1, 1444, 1.0 / 1444.0));
        global.setSavPerf(new IndicatorResult(90, 100, 0.90));

        MonthlyReport partner1 = new MonthlyReport("2026-11", "1ISSUE");
        partner1.setSatcliOk(new IndicatorResult(292, 341, 292.0 / 341.0));
        partner1.setTnh(new IndicatorResult(1, 1444, 1.0 / 1444.0));
        partner1.setSavPerf(new IndicatorResult(90, 100, 0.90));

        TechnicianMonthlyReport kyn1 = new TechnicianMonthlyReport("2026-11", "1ISSUE", "KYN5577");
        kyn1.setSatcliOk(new IndicatorResult(12, 15, 0.80));
        kyn1.setTnh(new IndicatorResult(0, 67, 0.0));
        kyn1.setSavPerf(new IndicatorResult(45, 50, 0.90));

        TechnicianMonthlyReport kyn2 = new TechnicianMonthlyReport("2026-11", "1ISSUE", "KYN6056");
        kyn2.setSatcliOk(new IndicatorResult(23, 25, 0.92));
        kyn2.setTnh(new IndicatorResult(0, 92, 0.0));

        when(repo.findByPeriod("2026-11")).thenReturn(List.of(partner1, global));
        when(techRepo.findByPeriod("2026-11")).thenReturn(List.of(kyn2, kyn1));
        when(techRepo.countByPeriod("2026-11")).thenReturn(2L);

        ResponseEntity<?> response = controller.exportPeriodPartnerKynExcel("2026-11", null);
        assertEquals(200, response.getStatusCode().value());
        assertEquals(
                "attachment; filename=\"ContratQualite_Partenaires_KYN_2026-11.xlsx\"",
                response.getHeaders().getFirst(HttpHeaders.CONTENT_DISPOSITION)
        );

        byte[] bytes = (byte[]) response.getBody();
        assertNotNull(bytes);

        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            assertEquals(2, wb.getNumberOfSheets());
            assertEquals("RACC", wb.getSheetName(0));
            assertEquals("SAV", wb.getSheetName(1));

            Sheet racc = wb.getSheet("RACC");
            assertEquals("Entité", racc.getRow(3).getCell(0).getStringCellValue());
            assertEquals("B. TOT.", racc.getRow(3).getCell(1).getStringCellValue());
            assertEquals("SATCLI OK", racc.getRow(2).getCell(2).getStringCellValue());
            assertEquals("NUM", racc.getRow(3).getCell(2).getStringCellValue());
            assertEquals("DENUM", racc.getRow(3).getCell(3).getStringCellValue());
            assertEquals("RÉSUL.", racc.getRow(3).getCell(4).getStringCellValue());
            assertEquals("BONUS", racc.getRow(3).getCell(5).getStringCellValue());

            // Row 4 = TOTAL, Row 5 = 1ISSUE, Row 6 = KYN5577, Row 7 = KYN6056
            assertEquals("TOTAL", racc.getRow(4).getCell(0).getStringCellValue());
            assertEquals("1ISSUE", racc.getRow(5).getCell(0).getStringCellValue());
            assertEquals("KYN5577", racc.getRow(6).getCell(0).getStringCellValue());
            assertEquals(12.0, racc.getRow(6).getCell(2).getNumericCellValue());
            assertEquals(15.0, racc.getRow(6).getCell(3).getNumericCellValue());
            assertEquals(0.80, racc.getRow(6).getCell(4).getNumericCellValue(), 1e-6);
            assertEquals("KYN6056", racc.getRow(7).getCell(0).getStringCellValue());

            // SAV sheet should ONLY show active SAV KYNs (KYN5577, NOT KYN6056 who had 0 SAV)
            Sheet sav = wb.getSheet("SAV");
            assertEquals("TOTAL", sav.getRow(4).getCell(0).getStringCellValue());
            assertEquals("1ISSUE", sav.getRow(5).getCell(0).getStringCellValue());
            assertEquals("KYN5577", sav.getRow(6).getCell(0).getStringCellValue());
            assertEquals(6, sav.getLastRowNum());
        }
    }

    @Test
    void shouldAggregatePerKynReportsDuringCsvUpload() throws Exception {
        MonthlyReportRepository repo = mock(MonthlyReportRepository.class);
        TechnicianMonthlyReportRepository techRepo = mock(TechnicianMonthlyReportRepository.class);
        KyntusApiService kyntusApi = mock(KyntusApiService.class);

        Map<String, MonthlyReport> partnerStore = new HashMap<>();
        Map<String, TechnicianMonthlyReport> techStore = new HashMap<>();

        when(repo.findByPeriod(anyString())).thenAnswer(inv -> new ArrayList<>(partnerStore.values()));
        when(repo.save(any(MonthlyReport.class))).thenAnswer(inv -> {
            MonthlyReport r = inv.getArgument(0);
            partnerStore.put(r.getId(), r);
            return r;
        });
        when(techRepo.findByPeriod(anyString())).thenAnswer(inv -> new ArrayList<>(techStore.values()));
        when(techRepo.saveAll(any())).thenAnswer(inv -> {
            Iterable<TechnicianMonthlyReport> items = inv.getArgument(0);
            List<TechnicianMonthlyReport> saved = new ArrayList<>();
            for (TechnicianMonthlyReport t : items) {
                techStore.put(t.getId(), t);
                saved.add(t);
            }
            return saved;
        });
        when(kyntusApi.getAllPartners()).thenReturn(Map.of("KYN5577", "1ISSUE", "KYN5208", "1ISSUE"));

        ExcelProcessingService proc = new ExcelProcessingService(repo, techRepo, kyntusApi);
        String rangCsv = "KYN;zone_statut prise;grp_statut_crinstall_mnt;RANG_RDV (copie);motf_ko_cr_inst_first_cr\r\n" +
                "KYN5577;PLP ZONE A;CR_MNT_OK;1;\r\n" +
                "KYN5577;PLP ZONE A;CR_MNT_NOK;1;CR DELAI - Organisation installateur\r\n" +
                "KYN5208;PLP ZONE A;CR_MNT_OK;1;\r\n";

        proc.processRangFile(new MockMultipartFile("file", "rang.csv", "text/csv", rangCsv.getBytes(StandardCharsets.UTF_8)), "2026-11");

        TechnicianMonthlyReport t5577 = techStore.get("2026-11_KYN5577");
        assertNotNull(t5577);
        assertEquals("1ISSUE", t5577.getPartenaire());
        assertEquals(2, t5577.getTnh().getDenum());
        assertEquals(1, t5577.getTnh().getNum());
        assertEquals(1, t5577.getPerfRang1().get("PLP").get("A").getNum());
        assertEquals(2, t5577.getPerfRang1().get("PLP").get("A").getDenum());

        TechnicianMonthlyReport t5208 = techStore.get("2026-11_KYN5208");
        assertNotNull(t5208);
        assertEquals(1, t5208.getTnh().getDenum());
        assertEquals(0, t5208.getTnh().getNum());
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
    void shouldReturnMergedPartnerKynsAndTechniciansList() {
        MonthlyReportRepository repo = mock(MonthlyReportRepository.class);
        TechnicianMonthlyReportRepository techRepo = mock(TechnicianMonthlyReportRepository.class);
        BonusParameterSettingsRepository settingsRepo = mock(BonusParameterSettingsRepository.class);
        KyntusApiService kyntusApi = mock(KyntusApiService.class);

        BonusCalculationService bonusService = new BonusCalculationService(repo, settingsRepo);
        ExcelExportService exportService = new ExcelExportService(repo, bonusService);
        PartnerKynExcelExportService service = new PartnerKynExcelExportService(
                repo, techRepo, bonusService, exportService, kyntusApi
        );

        MonthlyReport p1 = new MonthlyReport("2026-11", "1ISSUE");
        TechnicianMonthlyReport dbKyn1 = new TechnicianMonthlyReport("2026-11", "1ISSUE", "KYN5577");
        dbKyn1.setSatcliOk(new IndicatorResult(14, 15, 14.0 / 15.0));
        dbKyn1.setTnh(new IndicatorResult(0, 67, 0.0));

        var prof1 = new KyntusApiService.KynTechProfile("KYN5577", "1ISSUE", "ABIDAR MOHAMED", "Actif");
        var prof2 = new KyntusApiService.KynTechProfile("KYN5208", "1ISSUE", "ADAM AHMAD ISMAYLE", "Inactif");

        when(repo.findByPeriod("2026-11")).thenReturn(List.of(p1));
        when(techRepo.findByPeriod("2026-11")).thenReturn(List.of(dbKyn1));
        when(kyntusApi.getAllTechProfiles()).thenReturn(Map.of("KYN5577", prof1, "KYN5208", prof2));
        when(kyntusApi.getTechProfilesByPartner()).thenReturn(Map.of("1ISSUE", List.of(prof1, prof2)));

        var summary = service.getPartnerKynsSummary("2026-11");
        assertTrue(summary.containsKey("1ISSUE"));
        assertEquals(2, summary.get("1ISSUE").get("count"));
        assertEquals(1L, summary.get("1ISSUE").get("activeMonthCount"));

        var techs = service.getPartnerTechnicians("2026-11", "1ISSUE", null);
        assertEquals(2, techs.size());
        assertEquals("KYN5577", techs.get(0).getKyn());
        assertEquals("ABIDAR MOHAMED", techs.get(0).getNom());
        assertEquals("Actif", techs.get(0).getEtat());
        assertTrue(techs.get(0).isHasActivity());
        assertEquals("KYN5208", techs.get(1).getKyn());
        assertEquals("Inactif", techs.get(1).getEtat());
        assertFalse(techs.get(1).isHasActivity());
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

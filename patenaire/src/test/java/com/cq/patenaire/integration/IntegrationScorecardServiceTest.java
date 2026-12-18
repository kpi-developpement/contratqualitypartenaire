package com.cq.patenaire.integration;

import com.cq.patenaire.dto.IndicatorResult;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.integration.IntegrationDtos.IndicatorScoreDto;
import com.cq.patenaire.integration.IntegrationDtos.PartnerScorecardDto;
import com.cq.patenaire.integration.IntegrationDtos.PeriodScorecardsDto;
import com.cq.patenaire.repository.MonthlyReportRepository;
import com.cq.patenaire.service.BonusCalculationService;
import com.cq.patenaire.service.ExcelExportService;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.io.ByteArrayInputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

class IntegrationScorecardServiceTest {

    private static final String PERIOD = "2026-11";
    private IntegrationScorecardService service;

    private static MonthlyReport report(String partner, double plpA, int plpDenum, double satcliOk, int savOk, int savDenum) {
        MonthlyReport r = new MonthlyReport(PERIOD, partner);
        Map<String, IndicatorResult> plp = new HashMap<>();
        plp.put("A", new IndicatorResult((int) Math.round(plpA * plpDenum), plpDenum, plpA));
        r.getPerfRang1().put("PLP", plp);
        r.setSatcliOk(new IndicatorResult((int) Math.round(satcliOk * 100), 100, satcliOk));
        r.setTnh(new IndicatorResult(1, plpDenum, 1.0 / plpDenum));
        r.setSavPerf(new IndicatorResult(savOk, savDenum, savDenum > 0 ? (double) savOk / savDenum : 0));
        return r;
    }

    @BeforeEach
    void setUp() {
        MonthlyReportRepository repository = Mockito.mock(MonthlyReportRepository.class);
        when(repository.findByPeriod(PERIOD)).thenReturn(List.of(
                report("GLOBAL", 0.96, 300, 0.92, 170, 200),
                report("Atlas Télécom", 0.995, 100, 0.97, 90, 100),   // au-dessus des objectifs -> bonus
                report("Nord Fibre", 0.90, 200, 0.80, 70, 100),       // sous les objectifs -> malus
                report("INCONNU", 0.95, 10, 0.90, 0, 0)
        ));
        when(repository.findDistinctPeriods()).thenReturn(List.of(PERIOD));
        BonusCalculationService bonus = new BonusCalculationService(repository);
        ExcelExportService export = new ExcelExportService(repository, bonus);
        service = new IntegrationScorecardService(repository, bonus, export, null);
    }

    @Test
    void ranksKnownPartnersByNetAndKeepsGlobalApart() {
        PeriodScorecardsDto dto = service.scorecards(PERIOD, null);
        assertEquals(2, dto.partnerCount());
        assertNotNull(dto.global());
        assertEquals("GLOBAL", dto.global().kind());
        assertEquals(3, dto.partners().size());
        assertEquals("Atlas Télécom", dto.partners().get(0).partenaire());
        assertEquals(1, dto.partners().get(0).rank());
        assertEquals("Nord Fibre", dto.partners().get(1).partenaire());
        assertEquals("INCONNU", dto.partners().get(2).kind());
        assertNull(dto.partners().get(2).rank());
        assertEquals(26, dto.partners().get(0).indicators().size());
    }

    @Test
    void computesBonusMalusAndDisplayValues() {
        PartnerScorecardDto atlas = service.scorecards(PERIOD, null).partners().get(0);
        IndicatorScoreDto satcli = atlas.indicators().stream().filter(i -> i.id().equals("SATCLI_OK")).findFirst().orElseThrow();
        assertEquals(97.0, satcli.value(), 1e-6);
        assertEquals("BONUS", satcli.status());
        assertEquals(3.0, satcli.bonusPct(), 1e-6); // au-dessus de 95 % -> bonus max (3 %)
        assertTrue(satcli.higherIsBetter());

        IndicatorScoreDto plainte = atlas.indicators().stream().filter(i -> i.id().equals("PLAINTE")).findFirst().orElseThrow();
        assertEquals("NO_DATA", plainte.status());
        assertFalse(plainte.higherIsBetter());

        PartnerScorecardDto nord = service.scorecards(PERIOD, null).partners().get(1);
        assertTrue(nord.total().malusPct() < 0);
        assertEquals(nord.racc().netPct() + nord.sav().netPct(), nord.total().netPct(), 1e-3);
    }

    @Test
    void partnerFilterIsAccentAndCaseInsensitiveAndHidesGlobal() {
        PeriodScorecardsDto dto = service.scorecards(PERIOD, "atlas-telecom");
        // Les accents, la casse et la ponctuation sont ignorés : "atlas-telecom" == "Atlas Télécom"
        assertEquals(1, dto.partners().size());
        assertEquals("Atlas Télécom", dto.partners().get(0).partenaire());
        PeriodScorecardsDto exact = service.scorecards(PERIOD, "nord fibre");
        assertEquals(1, exact.partners().size());
        assertNull(exact.global());
    }

    @Test
    void exportsSinglePartnerWorkbook() throws Exception {
        IntegrationScorecardService.ExportFile file = service.export(PERIOD, "NORD FIBRE");
        assertEquals("ContratQualite_Nord_Fibre_2026-11.xlsx", file.filename());
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(file.bytes()))) {
            String subtitle = wb.getSheet("Synthèse Partenaires").getRow(1).getCell(0).getStringCellValue();
            assertTrue(subtitle.startsWith("Export du partenaire Nord Fibre"));
        }
        assertThrows(IllegalArgumentException.class, () -> service.export(PERIOD, "Inexistant"));
    }
}

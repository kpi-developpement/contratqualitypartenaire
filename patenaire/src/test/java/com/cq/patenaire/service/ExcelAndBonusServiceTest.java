package com.cq.patenaire.service;

import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.dto.BonusResultItem;
import com.cq.patenaire.dto.BonusTargetConfig;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.repository.MonthlyReportRepository;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayOutputStream;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

class ExcelAndBonusServiceTest {

    private MonthlyReportRepository repository;
    private KyntusApiService kyntusApiService;
    private ExcelProcessingService excelService;
    private BonusCalculationService bonusService;

    private final Map<String, MonthlyReport> inMemoryDb = new HashMap<>();

    @BeforeEach
    void setUp() {
        inMemoryDb.clear();
        repository = Mockito.mock(MonthlyReportRepository.class);
        kyntusApiService = Mockito.mock(KyntusApiService.class);

        when(repository.findByPeriod(anyString())).thenAnswer(inv -> {
            String p = inv.getArgument(0);
            List<MonthlyReport> list = new ArrayList<>();
            for (MonthlyReport r : inMemoryDb.values()) {
                if (p.equals(r.getPeriod())) list.add(r);
            }
            return list;
        });

        when(repository.findById(anyString())).thenAnswer(inv -> {
            String id = inv.getArgument(0);
            return Optional.ofNullable(inMemoryDb.get(id));
        });

        when(repository.save(any(MonthlyReport.class))).thenAnswer(inv -> {
            MonthlyReport r = inv.getArgument(0);
            inMemoryDb.put(r.getId(), r);
            return r;
        });

        Map<String, String> mockPartners = Map.of(
                "KYN6144", "NALOS SOLUTIONS",
                "KYN5198", "FIBROTECH",
                "KYN5980", "WANAC",
                "KYN6239", "NEXUM & CO",
                "KYN4782", "NETLINK CONNECT"
        );
        when(kyntusApiService.getAllPartners()).thenReturn(mockPartners);

        excelService = new ExcelProcessingService(repository, kyntusApiService);
        bonusService = new BonusCalculationService(repository);
    }

    @Test
    void testAllSixRealWorldFilesAndBonusEngine() throws Exception {
        String period = "2026-09";

        // 1. RANG CSV : single-line "Construction ZONE C", space in "grp_statut_crinstall_mn t",
        // truncated "motf_ko_cr_inst_first_cr", unescaped quote in LAST_CR_ATTR
        String rangCsv = "\uFEFFCohorte rdv racc;KYN;zone_statut prise;grp_statut_crinstall_mn t;RANG_RDV (copie);LAST_CR_ATTR;motf_ko_cr_inst_first_cr;\r\n" +
                ";;;;;;install_mnt;\r\n" +
                "2026-M09;KYN6144;Construction ZONE C;CR_MNT_OK;1;2026-09-07 \"#BY11 Adresse erronée;;\r\n" +
                "2026-M09;KYN6144;PLP ZONE B;CR_MNT_NOK;1;PLP KO;CR DELAI - Organisation installateur;\r\n" +
                "2026-M09;KYN5198;PLP ZONE C;CR_MNT_OK;2;RACC complet OK;;\r\n";

        MockMultipartFile rangFile = new MockMultipartFile(
                "file", "PERF RANG 1 et 2 1.csv", "text/csv", rangCsv.getBytes(StandardCharsets.UTF_8)
        );
        excelService.processRangFile(rangFile, period);

        MonthlyReport global = inMemoryDb.get("2026-09_GLOBAL");
        assertNotNull(global);
        // 3 vraies lignes (la ligne d'artefact "install_mnt" seule est ignorée !)
        assertEquals(3, global.getTnh().getDenum());
        assertEquals(1, global.getTnh().getNum());
        assertEquals(1, global.getPerfRang1().get("Construction").get("C").getDenum());
        assertEquals(1, global.getPerfRang1().get("Construction").get("C").getNum());
        assertEquals(1, global.getPerfRang1().get("PLP").get("B").getDenum());
        assertEquals(0, global.getPerfRang1().get("PLP").get("B").getNum());
        assertEquals(1, global.getPerfRang2().get("C").getDenum());
        assertEquals(1, global.getPerfRang2().get("C").getNum());

        // 2. SATCLI CSV : duplicate headers (Vision Date Inter / Vision date inter, NOTE x2, Date Rdv x2)
        // + space in "grp_statut_crinstall_mn t" + Windows-1252 encoding
        String satcliCsv = "Vision Date Inter;valr not glbl;Date Rdv;DEPARTEMENT;grp_statut_crinstall_mn t;KYN;NOTE;Departement;Date Rdv;Vision date inter;NOTE\r\n" +
                ";5;;;CR_MNT_OK;KYN5198;5;;;;5\r\n" +
                ";3;;;CR_MNT_OK;KYN5198;3;;;;3\r\n" +
                ";4;;;CR_MNT_NOK;KYN6144;4;;;;4\r\n";

        MockMultipartFile satcliFile = new MockMultipartFile(
                "file", "Satisfaction client 1.csv", "text/csv", satcliCsv.getBytes(Charset.forName("windows-1252"))
        );
        excelService.processSatcliFile(satcliFile, period);

        global = inMemoryDb.get("2026-09_GLOBAL");
        assertEquals(2, global.getSatcliOk().getDenum());
        assertEquals(1, global.getSatcliOk().getNum());
        assertEquals(1, global.getSatcliNok().getDenum());
        assertEquals(1, global.getSatcliNok().getNum());

        // 3. PLAINTE XLSX : accented header "volume ticket qualité" + "#N/A" fallback to ID TECH / INCONNU
        byte[] plainteBytes;
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            Sheet sh = wb.createSheet("Taux de plainte");
            Row h = sh.createRow(0);
            h.createCell(0).setCellValue("KYN");
            h.createCell(1).setCellValue("ID TECH");
            h.createCell(2).setCellValue("volume ticket qualité");

            Row r1 = sh.createRow(1);
            r1.createCell(0).setCellValue("KYN4782");
            r1.createCell(1).setCellValue("KYN4782");
            r1.createCell(2).setCellValue(1);

            Row r2 = sh.createRow(2);
            r2.createCell(0).setCellValue("#N/A");
            r2.createCell(1).setCellValue("#N/A");
            r2.createCell(2).setCellValue(2);

            wb.write(bos);
            plainteBytes = bos.toByteArray();
        }
        MockMultipartFile plainteFile = new MockMultipartFile("file", "Taux de plainte 1.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", plainteBytes);
        excelService.processPlainteFile(plainteFile, period);

        global = inMemoryDb.get("2026-09_GLOBAL");
        assertEquals(3, global.getTauxPlainte().getNum());
        assertEquals(3, global.getTauxPlainte().getDenum());

        // 4. PTO XLSX : id_tecnow has "EPS-0019305040" while real KYN is in "Prv Tcnw Id Tech"
        byte[] ptoBytes;
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            Sheet sh = wb.createSheet("Incohérence PTO M09");
            Row h = sh.createRow(0);
            h.createCell(0).setCellValue("id_tecnow");
            h.createCell(1).setCellValue("pto magouille");
            h.createCell(2).setCellValue("Prv Tcnw Id Tech");

            Row r1 = sh.createRow(1);
            r1.createCell(0).setCellValue("EPS-0019305040");
            r1.createCell(1).setCellValue(0);
            r1.createCell(2).setCellValue("KYN5980");

            Row r2 = sh.createRow(2);
            r2.createCell(0).setCellValue("EPS-0020917560");
            r2.createCell(1).setCellValue(1);
            r2.createCell(2).setCellValue("KYN5980");

            wb.write(bos);
            ptoBytes = bos.toByteArray();
        }
        MockMultipartFile ptoFile = new MockMultipartFile("file", "Incohérence PTO M09 1.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ptoBytes);
        excelService.processPtoFile(ptoFile, period);

        MonthlyReport wanac = inMemoryDb.get("2026-09_WANAC");
        assertNotNull(wanac, "WANAC doit être résolu via Prv Tcnw Id Tech malgré id_tecnow=EPS-...");
        assertEquals(2, wanac.getIncoherencePto().getDenum());
        assertEquals(1, wanac.getIncoherencePto().getNum());

        // 5. CADRAGE XLSX : 5 sheets (PM AVANT uses ID_TECH + ID_TECNOW=INT..., PTO uses KYN)
        byte[] cadrageBytes;
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            Sheet s1 = wb.createSheet("PM AVANT");
            Row h1 = s1.createRow(0);
            h1.createCell(0).setCellValue("ID_TECH");
            h1.createCell(1).setCellValue("ID_TECNOW");
            h1.createCell(2).setCellValue("mal_cadree");
            Row s1r1 = s1.createRow(1);
            s1r1.createCell(0).setCellValue("KYN6239");
            s1r1.createCell(1).setCellValue("INT25055487");
            s1r1.createCell(2).setCellValue(1);

            Sheet s2 = wb.createSheet("PTO");
            Row h2 = s2.createRow(0);
            h2.createCell(0).setCellValue("KYN");
            h2.createCell(1).setCellValue("ID_TECNOW");
            h2.createCell(2).setCellValue("mal_cadree");
            Row s2r1 = s2.createRow(1);
            s2r1.createCell(0).setCellValue("KYN6239");
            s2r1.createCell(1).setCellValue("INT31097274");
            s2r1.createCell(2).setCellValue(0);

            wb.write(bos);
            cadrageBytes = bos.toByteArray();
        }
        MockMultipartFile cadrageFile = new MockMultipartFile("file", "Cadrage M09 1.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", cadrageBytes);
        excelService.processCadrageFile(cadrageFile, period);

        MonthlyReport nexum = inMemoryDb.get("2026-09_NEXUM & CO");
        assertNotNull(nexum, "NEXUM & CO doit être résolu via ID_TECH et KYN sur l'ensemble des feuilles Cadrage");
        assertEquals(2, nexum.getCadrage().getDenum());
        assertEquals(1, nexum.getCadrage().getNum());

        // 6. GEM NOK CSV : "grp statut crinstall mnt" + accented "Conformité TVC" in Windows-1252
        String gemCsv = "grp statut crinstall mnt;KYN;tvc;Flg Gem;Conformité TVC\r\n" +
                "CR_MNT_OK;KYN6144;OUI;1;OK\r\n" +
                "CR_MNT_NOK;#N/A;OUI;1;NOK\r\n";
        MockMultipartFile gemFile = new MockMultipartFile("file", "Taux de transformation des GEM en TVC 1.csv", "text/csv", gemCsv.getBytes(Charset.forName("windows-1252")));
        excelService.processGemNokFile(gemFile, period);

        global = inMemoryDb.get("2026-09_GLOBAL");
        assertEquals(2, global.getGemNok().getDenum());
        assertEquals(1, global.getGemNok().getNum());

        // 7. Vérifier que les indicateurs SAV non importés (denum == 0) donnent bonus = 0.0 (pas de faux bonus +9%)
        BonusConfigRequest bonusReq = new BonusConfigRequest();
        bonusReq.setBonusMin(-2);
        bonusReq.setBonusMax(3);
        BonusTargetConfig savSecuTarget = new BonusTargetConfig();
        savSecuTarget.setPointMin(3);
        savSecuTarget.setPointMax(0);
        savSecuTarget.setBonusMin(-2.0);
        savSecuTarget.setBonusMax(2.0);
        bonusReq.setTargets(Map.of("SAV_SECURISATION", savSecuTarget));

        Map<String, BonusResultItem> bonusGlobal = bonusService.calculateBonus("2026-09_GLOBAL", bonusReq);
        assertEquals(0.0, bonusGlobal.get("SAV_SECURISATION").getBonusCalcule(), 1e-9);
    }
}

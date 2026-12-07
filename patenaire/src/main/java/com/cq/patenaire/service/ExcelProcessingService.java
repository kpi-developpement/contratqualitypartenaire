package com.cq.patenaire.service;

import com.cq.patenaire.dto.IndicatorResult;
import com.cq.patenaire.entity.KpiReportData;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.entity.TechnicianMonthlyReport;
import com.cq.patenaire.repository.MonthlyReportRepository;
import com.cq.patenaire.repository.TechnicianMonthlyReportRepository;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.openxml4j.opc.OPCPackage;
import org.apache.poi.openxml4j.opc.PackageAccess;
import org.apache.poi.openxml4j.util.ZipSecureFile;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.util.IOUtils;
import org.apache.poi.util.XMLHelper;
import org.apache.poi.xssf.eventusermodel.ReadOnlySharedStringsTable;
import org.apache.poi.xssf.eventusermodel.XSSFReader;
import org.apache.poi.xssf.eventusermodel.XSSFSheetXMLHandler;
import org.apache.poi.xssf.model.StylesTable;
import org.apache.poi.xssf.usermodel.XSSFComment;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.xml.sax.InputSource;
import org.xml.sax.XMLReader;

import java.io.*;
import java.nio.ByteBuffer;
import java.nio.charset.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
public class ExcelProcessingService {

    static {
        // Autoriser les fichiers Excel larges (ex: 427 colonnes de 0/1 très compressées) sans faux positif ZipBomb
        ZipSecureFile.setMinInflateRatio(0.0);
        IOUtils.setByteArrayMaxOverride(Integer.MAX_VALUE);
    }

    private static final Pattern ZONE_EXPLICIT_PATTERN = Pattern.compile("(?i)\\bZONE[\\s_:-]*([ABC])\\b");
    private static final Pattern ZONE_LETTER_PATTERN = Pattern.compile("(?i)\\b([ABC])\\b");
    private static final Set<String> INVALID_TECH_VALUES = Set.of(
            "", "#n/a", "n/a", "na", "null", "none", "undefined", "#ref!", "#value!", "#name?", "-"
    );

    private final MonthlyReportRepository repository;
    private final TechnicianMonthlyReportRepository techRepository;
    private final KyntusApiService kyntusApiService;

    public ExcelProcessingService(MonthlyReportRepository repository, KyntusApiService kyntusApiService) {
        this(repository, null, kyntusApiService);
    }

    @Autowired
    public ExcelProcessingService(
            MonthlyReportRepository repository,
            TechnicianMonthlyReportRepository techRepository,
            KyntusApiService kyntusApiService
    ) {
        this.repository = repository;
        this.techRepository = techRepository;
        this.kyntusApiService = kyntusApiService;
    }

    public List<MonthlyReport> getReportsByPeriod(String period) {
        List<MonthlyReport> reports = repository.findByPeriod(period);
        if (reports.isEmpty()) {
            return reports;
        }

        boolean hasGlobal = false;
        for (MonthlyReport r : reports) {
            if (r.getPartenaire() == null || r.getPartenaire().trim().isEmpty()) {
                r.setPartenaire("GLOBAL");
            }
            if ("GLOBAL".equals(r.getPartenaire())) hasGlobal = true;
        }

        if (!hasGlobal) {
            MonthlyReport global = new MonthlyReport(period, "GLOBAL");
            repository.save(global);
            reports.add(global);
        }
        return reports;
    }

    @Transactional
    public void deleteReportsByPeriod(String period) {
        List<MonthlyReport> reports = repository.findByPeriod(period);
        if (!reports.isEmpty()) {
            repository.deleteAll(reports);
            log.info("Tous les rapports partenaires de la période {} ont été supprimés.", period);
        }
        if (techRepository != null) {
            List<TechnicianMonthlyReport> techReports = techRepository.findByPeriod(period);
            if (!techReports.isEmpty()) {
                techRepository.deleteAll(techReports);
                log.info("Tous les rapports KYN ({}) de la période {} ont été supprimés.", techReports.size(), period);
            }
        }
    }

    private Map<String, MonthlyReport> loadAllReportsForPeriod(String period) {
        List<MonthlyReport> list = repository.findByPeriod(period);
        Map<String, MonthlyReport> map = new HashMap<>();

        for (MonthlyReport r : list) {
            String part = (r.getPartenaire() == null || r.getPartenaire().trim().isEmpty()) ? "GLOBAL" : r.getPartenaire();
            r.setPartenaire(part);
            map.put(part, r);
        }

        if (!map.containsKey("GLOBAL")) map.put("GLOBAL", new MonthlyReport(period, "GLOBAL"));
        return map;
    }

    private Map<String, TechnicianMonthlyReport> loadAllTechReportsForPeriod(String period) {
        Map<String, TechnicianMonthlyReport> map = new HashMap<>();
        if (techRepository == null) return map;
        List<TechnicianMonthlyReport> list = techRepository.findByPeriod(period);
        for (TechnicianMonthlyReport r : list) {
            if (r.getKyn() != null && !r.getKyn().isBlank()) {
                map.put(r.getKyn(), r);
            }
        }
        return map;
    }

    private TechnicianMonthlyReport getOrCreateTechReport(
            Map<String, TechnicianMonthlyReport> techReports,
            String period,
            TechResolution tr
    ) {
        TechnicianMonthlyReport report = techReports.computeIfAbsent(
                tr.kyn(),
                k -> new TechnicianMonthlyReport(period, tr.partenaire(), k)
        );
        if ((report.getPartenaire() == null || "INCONNU".equals(report.getPartenaire()))
                && tr.partenaire() != null && !"INCONNU".equals(tr.partenaire())) {
            report.setPartenaire(tr.partenaire());
        }
        return report;
    }

    private List<MonthlyReport> saveAndReturn(
            Map<String, MonthlyReport> reports,
            Map<String, TechnicianMonthlyReport> techReports
    ) {
        for (MonthlyReport r : reports.values()) {
            calculateFinalResults(r);
            repository.save(r);
        }
        if (techRepository != null && techReports != null && !techReports.isEmpty()) {
            for (TechnicianMonthlyReport t : techReports.values()) {
                calculateFinalResults(t);
            }
            techRepository.saveAll(techReports.values());
        }
        return new ArrayList<>(reports.values());
    }

    // ==========================================
    // EXTRACTION INTELLIGENTE DU PARTENAIRE & KYN
    // ==========================================
    private record TechResolution(String partenaire, String kyn) {}

    private TechResolution extractTechAndPartner(RecordRow row, Map<String, String> allPartners) {
        List<String> candidates = row.getTechCandidates();
        String fallbackKyn = null;
        for (String raw : candidates) {
            if (!isValidTechValue(raw)) continue;
            String normalized = raw.trim().toUpperCase();
            if (fallbackKyn == null || (normalized.startsWith("KYN") && !fallbackKyn.startsWith("KYN"))) {
                fallbackKyn = normalized;
            }
            String partnerName = allPartners.get(normalized);
            if (partnerName != null && !partnerName.isEmpty()) {
                return new TechResolution(partnerName, normalized);
            }
        }
        return new TechResolution("INCONNU", fallbackKyn != null ? fallbackKyn : "SANS_KYN");
    }

    private static boolean isValidTechValue(String s) {
        if (s == null) return false;
        String trimmed = s.trim().toLowerCase();
        return !trimmed.isEmpty() && !INVALID_TECH_VALUES.contains(trimmed);
    }

    // ==========================================
    // RACC (6 FICHIERS)
    // ==========================================
    public List<MonthlyReport> processRangFile(MultipartFile file, String period) throws Exception {
        Map<String, MonthlyReport> reports = loadAllReportsForPeriod(period);
        Map<String, TechnicianMonthlyReport> techReports = loadAllTechReportsForPeriod(period);
        Map<String, String> allPartners = kyntusApiService.getAllPartners();

        for (MonthlyReport r : reports.values()) r.initDefaults();
        for (TechnicianMonthlyReport t : techReports.values()) t.initDefaults();

        processGenericFile(file, false, "zonestatutprise|motfkocrinstfirstcr", row -> {
            if (row.isBlank()) return;

            String zoneStatutRaw = row.getExact("zone_statut prise");
            String rangRdvRaw = row.getExact("rang_rdv (copie)");
            String statutCrRaw = row.getExact("grp_statut_crinstall_mnt", "grp statut crinstall mnt");
            String motfKoRaw = row.getExact("motf_ko_cr_inst_first_crinstall_mnt", "motf_ko_cr_inst_first_cr");

            // Ignorer une éventuelle ligne résiduelle d'en-tête coupé ("install_mnt" seul)
            if (motfKoRaw != null && "install_mnt".equalsIgnoreCase(motfKoRaw.trim())
                    && isBlankStr(zoneStatutRaw) && isBlankStr(rangRdvRaw) && isBlankStr(statutCrRaw)) {
                return;
            }

            TechResolution tr = extractTechAndPartner(row, allPartners);

            extractAndComputeRowRang(zoneStatutRaw, rangRdvRaw, statutCrRaw, motfKoRaw, reports.get("GLOBAL"));

            MonthlyReport pReport = reports.computeIfAbsent(tr.partenaire(), p -> {
                MonthlyReport r = new MonthlyReport(period, p);
                r.initDefaults();
                return r;
            });
            extractAndComputeRowRang(zoneStatutRaw, rangRdvRaw, statutCrRaw, motfKoRaw, pReport);

            TechnicianMonthlyReport tReport = getOrCreateTechReport(techReports, period, tr);
            extractAndComputeRowRang(zoneStatutRaw, rangRdvRaw, statutCrRaw, motfKoRaw, tReport);
        });
        return saveAndReturn(reports, techReports);
    }

    public List<MonthlyReport> processSatcliFile(MultipartFile file, String period) throws Exception {
        Map<String, MonthlyReport> reports = loadAllReportsForPeriod(period);
        Map<String, TechnicianMonthlyReport> techReports = loadAllTechReportsForPeriod(period);
        Map<String, String> allPartners = kyntusApiService.getAllPartners();

        for (MonthlyReport r : reports.values()) {
            r.setSatcliOk(new IndicatorResult(0, 0, 0.0));
            r.setSatcliNok(new IndicatorResult(0, 0, 0.0));
        }
        for (TechnicianMonthlyReport t : techReports.values()) {
            t.setSatcliOk(new IndicatorResult(0, 0, 0.0));
            t.setSatcliNok(new IndicatorResult(0, 0, 0.0));
        }

        processGenericFile(file, false, "valrnotglbl", row -> {
            if (row.isBlank()) return;

            String statutCrRaw = row.getExact("grp_statut_crinstall_mnt", "grp statut crinstall mnt");
            String valrNotGlblRaw = row.getExact("valr not glbl", "valr_not_glbl");
            TechResolution tr = extractTechAndPartner(row, allPartners);

            extractAndComputeRowSatcli(statutCrRaw, valrNotGlblRaw, reports.get("GLOBAL"));
            MonthlyReport pReport = reports.computeIfAbsent(tr.partenaire(), p -> new MonthlyReport(period, p));
            if (pReport.getSatcliOk() == null) {
                pReport.setSatcliOk(new IndicatorResult(0, 0, 0.0));
                pReport.setSatcliNok(new IndicatorResult(0, 0, 0.0));
            }
            extractAndComputeRowSatcli(statutCrRaw, valrNotGlblRaw, pReport);

            TechnicianMonthlyReport tReport = getOrCreateTechReport(techReports, period, tr);
            if (tReport.getSatcliOk() == null) {
                tReport.setSatcliOk(new IndicatorResult(0, 0, 0.0));
                tReport.setSatcliNok(new IndicatorResult(0, 0, 0.0));
            }
            extractAndComputeRowSatcli(statutCrRaw, valrNotGlblRaw, tReport);
        });
        return saveAndReturn(reports, techReports);
    }

    public List<MonthlyReport> processPlainteFile(MultipartFile file, String period) throws Exception {
        Map<String, MonthlyReport> reports = loadAllReportsForPeriod(period);
        Map<String, TechnicianMonthlyReport> techReports = loadAllTechReportsForPeriod(period);
        Map<String, String> allPartners = kyntusApiService.getAllPartners();

        if (reports.get("GLOBAL").getTnh() == null || reports.get("GLOBAL").getTnh().getDenum() == 0) {
            throw new RuntimeException("Veuillez d'abord importer le fichier RANG (source principale) avant le fichier Plainte.");
        }

        for (MonthlyReport r : reports.values()) {
            int tnhDenum = r.getTnh() != null ? r.getTnh().getDenum() : 0;
            r.setTauxPlainte(new IndicatorResult(0, tnhDenum, 0.0));
        }
        for (TechnicianMonthlyReport t : techReports.values()) {
            int tnhDenum = t.getTnh() != null ? t.getTnh().getDenum() : 0;
            t.setTauxPlainte(new IndicatorResult(0, tnhDenum, 0.0));
        }

        processGenericFile(file, false, "volumeticketqualite", row -> {
            if (row.isBlank()) return;

            String volTicketRaw = row.getExact("volume ticket qualité", "volume ticket qualite");
            Double parsedVol = parseOptionalDouble(volTicketRaw);
            int volume = parsedVol != null ? parsedVol.intValue() : 0;
            if (volume == 0 && isBlankStr(volTicketRaw)) return;

            TechResolution tr = extractTechAndPartner(row, allPartners);
            reports.get("GLOBAL").getTauxPlainte().setNum(reports.get("GLOBAL").getTauxPlainte().getNum() + volume);

            MonthlyReport pReport = reports.computeIfAbsent(tr.partenaire(), p -> new MonthlyReport(period, p));
            if (pReport.getTauxPlainte() == null) {
                pReport.setTauxPlainte(new IndicatorResult(0, pReport.getTnh() != null ? pReport.getTnh().getDenum() : 0, 0.0));
            }
            pReport.getTauxPlainte().setNum(pReport.getTauxPlainte().getNum() + volume);

            TechnicianMonthlyReport tReport = getOrCreateTechReport(techReports, period, tr);
            if (tReport.getTauxPlainte() == null) {
                tReport.setTauxPlainte(new IndicatorResult(0, tReport.getTnh() != null ? tReport.getTnh().getDenum() : 0, 0.0));
            }
            tReport.getTauxPlainte().setNum(tReport.getTauxPlainte().getNum() + volume);
        });
        return saveAndReturn(reports, techReports);
    }

    public List<MonthlyReport> processPtoFile(MultipartFile file, String period) throws Exception {
        Map<String, MonthlyReport> reports = loadAllReportsForPeriod(period);
        Map<String, TechnicianMonthlyReport> techReports = loadAllTechReportsForPeriod(period);
        Map<String, String> allPartners = kyntusApiService.getAllPartners();

        for (MonthlyReport r : reports.values()) r.setIncoherencePto(new IndicatorResult(0, 0, 0.0));
        for (TechnicianMonthlyReport t : techReports.values()) t.setIncoherencePto(new IndicatorResult(0, 0, 0.0));

        processGenericFile(file, false, "ptomagouille", row -> {
            if (row.isBlank()) return;

            String valRaw = row.getExact("pto magouille", "pto_magouille");
            if (isBlankStr(valRaw)) return;
            TechResolution tr = extractTechAndPartner(row, allPartners);

            updatePtoCadrage(valRaw, reports.get("GLOBAL"), "PTO");
            MonthlyReport pReport = reports.computeIfAbsent(tr.partenaire(), p -> new MonthlyReport(period, p));
            if (pReport.getIncoherencePto() == null) pReport.setIncoherencePto(new IndicatorResult(0, 0, 0.0));
            updatePtoCadrage(valRaw, pReport, "PTO");

            TechnicianMonthlyReport tReport = getOrCreateTechReport(techReports, period, tr);
            if (tReport.getIncoherencePto() == null) tReport.setIncoherencePto(new IndicatorResult(0, 0, 0.0));
            updatePtoCadrage(valRaw, tReport, "PTO");
        });
        return saveAndReturn(reports, techReports);
    }

    public List<MonthlyReport> processCadrageFile(MultipartFile file, String period) throws Exception {
        Map<String, MonthlyReport> reports = loadAllReportsForPeriod(period);
        Map<String, TechnicianMonthlyReport> techReports = loadAllTechReportsForPeriod(period);
        Map<String, String> allPartners = kyntusApiService.getAllPartners();

        for (MonthlyReport r : reports.values()) r.setCadrage(new IndicatorResult(0, 0, 0.0));
        for (TechnicianMonthlyReport t : techReports.values()) t.setCadrage(new IndicatorResult(0, 0, 0.0));

        // Cadrage peut contenir plusieurs feuilles (PM AVANT, PM APRES, PBO AVANT, PBO APRES, PTO) ayant chacune mal_cadree
        processGenericFile(file, true, "malcadree", row -> {
            if (row.isBlank()) return;

            String valRaw = row.getExact("mal_cadree", "mal cadree");
            if (isBlankStr(valRaw)) return;
            TechResolution tr = extractTechAndPartner(row, allPartners);

            updatePtoCadrage(valRaw, reports.get("GLOBAL"), "CADRAGE");
            MonthlyReport pReport = reports.computeIfAbsent(tr.partenaire(), p -> new MonthlyReport(period, p));
            if (pReport.getCadrage() == null) pReport.setCadrage(new IndicatorResult(0, 0, 0.0));
            updatePtoCadrage(valRaw, pReport, "CADRAGE");

            TechnicianMonthlyReport tReport = getOrCreateTechReport(techReports, period, tr);
            if (tReport.getCadrage() == null) tReport.setCadrage(new IndicatorResult(0, 0, 0.0));
            updatePtoCadrage(valRaw, tReport, "CADRAGE");
        });
        return saveAndReturn(reports, techReports);
    }

    public List<MonthlyReport> processGemNokFile(MultipartFile file, String period) throws Exception {
        Map<String, MonthlyReport> reports = loadAllReportsForPeriod(period);
        Map<String, TechnicianMonthlyReport> techReports = loadAllTechReportsForPeriod(period);
        Map<String, String> allPartners = kyntusApiService.getAllPartners();

        for (MonthlyReport r : reports.values()) r.setGemNok(new IndicatorResult(0, 0, 0.0));
        for (TechnicianMonthlyReport t : techReports.values()) t.setGemNok(new IndicatorResult(0, 0, 0.0));

        processGenericFile(file, false, "tvc", row -> {
            if (row.isBlank()) return;

            String tvcRaw = row.getExact("tvc");
            String flgGemRaw = row.getExact("flg gem", "flg_gem");
            String statutCrRaw = row.getExact("grp_statut_crinstall_mnt", "grp statut crinstall mnt");
            if (isBlankStr(tvcRaw) && isBlankStr(flgGemRaw)) return;

            TechResolution tr = extractTechAndPartner(row, allPartners);

            updateGemNok(tvcRaw, flgGemRaw, statutCrRaw, reports.get("GLOBAL"));
            MonthlyReport pReport = reports.computeIfAbsent(tr.partenaire(), p -> new MonthlyReport(period, p));
            if (pReport.getGemNok() == null) pReport.setGemNok(new IndicatorResult(0, 0, 0.0));
            updateGemNok(tvcRaw, flgGemRaw, statutCrRaw, pReport);

            TechnicianMonthlyReport tReport = getOrCreateTechReport(techReports, period, tr);
            if (tReport.getGemNok() == null) tReport.setGemNok(new IndicatorResult(0, 0, 0.0));
            updateGemNok(tvcRaw, flgGemRaw, statutCrRaw, tReport);
        });
        return saveAndReturn(reports, techReports);
    }

    // ==========================================
    // SAV (3 FICHIERS)
    // ==========================================
    public List<MonthlyReport> processSavFile(MultipartFile file, String period) throws Exception {
        Map<String, MonthlyReport> reports = loadAllReportsForPeriod(period);
        Map<String, TechnicianMonthlyReport> techReports = loadAllTechReportsForPeriod(period);
        Map<String, String> allPartners = kyntusApiService.getAllPartners();

        for (MonthlyReport r : reports.values()) {
            r.setSavSatcli(new IndicatorResult(0, 0, 0.0));
            r.setSavSecurisation(new IndicatorResult(0, 0, 0.0));
            r.setSavTnh(new IndicatorResult(0, 0, 0.0));
            r.setSavCcr(new IndicatorResult(0, 0, 0.0));
            r.setSavPerf(new IndicatorResult(0, 0, 0.0));
        }
        for (TechnicianMonthlyReport t : techReports.values()) {
            t.setSavSatcli(new IndicatorResult(0, 0, 0.0));
            t.setSavSecurisation(new IndicatorResult(0, 0, 0.0));
            t.setSavTnh(new IndicatorResult(0, 0, 0.0));
            t.setSavCcr(new IndicatorResult(0, 0, 0.0));
            t.setSavPerf(new IndicatorResult(0, 0, 0.0));
        }

        processGenericFile(file, false, "statutintervention|notesatcliftth|poidsccr|flagsecuintervcq2024", row -> {
            if (row.isBlank()) return;

            TechResolution tr = extractTechAndPartner(row, allPartners);
            updateSavRow(row, reports.get("GLOBAL"));
            MonthlyReport pReport = reports.computeIfAbsent(tr.partenaire(), p -> new MonthlyReport(period, p));
            if (pReport.getSavPerf() == null) {
                pReport.setSavSatcli(new IndicatorResult(0, 0, 0.0));
                pReport.setSavSecurisation(new IndicatorResult(0, 0, 0.0));
                pReport.setSavTnh(new IndicatorResult(0, 0, 0.0));
                pReport.setSavCcr(new IndicatorResult(0, 0, 0.0));
                pReport.setSavPerf(new IndicatorResult(0, 0, 0.0));
            }
            updateSavRow(row, pReport);

            TechnicianMonthlyReport tReport = getOrCreateTechReport(techReports, period, tr);
            if (tReport.getSavPerf() == null) {
                tReport.setSavSatcli(new IndicatorResult(0, 0, 0.0));
                tReport.setSavSecurisation(new IndicatorResult(0, 0, 0.0));
                tReport.setSavTnh(new IndicatorResult(0, 0, 0.0));
                tReport.setSavCcr(new IndicatorResult(0, 0, 0.0));
                tReport.setSavPerf(new IndicatorResult(0, 0, 0.0));
            }
            updateSavRow(row, tReport);
        });
        return saveAndReturn(reports, techReports);
    }

    public List<MonthlyReport> processAuditFile(MultipartFile file, String period) throws Exception {
        return processPercentileFile(file, period, "AUDIT");
    }

    public List<MonthlyReport> processReeFile(MultipartFile file, String period) throws Exception {
        return processPercentileFile(file, period, "REE");
    }

    private List<MonthlyReport> processPercentileFile(MultipartFile file, String period, String type) throws Exception {
        Map<String, MonthlyReport> reports = loadAllReportsForPeriod(period);
        Map<String, TechnicianMonthlyReport> techReports = loadAllTechReportsForPeriod(period);
        Map<String, String> allPartners = kyntusApiService.getAllPartners();

        for (MonthlyReport r : reports.values()) {
            if ("AUDIT".equals(type)) r.setAudit(new IndicatorResult(0, 0, 0.0));
            else r.setRee(new IndicatorResult(0, 0, 0.0));
        }
        for (TechnicianMonthlyReport t : techReports.values()) {
            if ("AUDIT".equals(type)) t.setAudit(new IndicatorResult(0, 0, 0.0));
            else t.setRee(new IndicatorResult(0, 0, 0.0));
        }

        Map<String, List<Double>> partnerValues = new HashMap<>();
        partnerValues.put("GLOBAL", new ArrayList<>());
        Map<String, List<Double>> techValues = new HashMap<>();
        Map<String, TechResolution> techResolutions = new HashMap<>();

        processGenericFile(file, false, "percentiledelaitraitementmainteneur", row -> {
            if (row.isBlank()) return;

            String valStr = row.getContains("percentile délai traitement mainteneur", "percentile delai traitement mainteneur");
            Double val = parseOptionalDouble(valStr);
            if (val != null) {
                TechResolution tr = extractTechAndPartner(row, allPartners);
                partnerValues.get("GLOBAL").add(val);
                partnerValues.computeIfAbsent(tr.partenaire(), p -> new ArrayList<>()).add(val);
                techValues.computeIfAbsent(tr.kyn(), k -> new ArrayList<>()).add(val);
                techResolutions.putIfAbsent(tr.kyn(), tr);
            }
        });

        for (Map.Entry<String, List<Double>> entry : partnerValues.entrySet()) {
            MonthlyReport r = reports.computeIfAbsent(entry.getKey(), k -> new MonthlyReport(period, k));
            double percentile = calculate90thPercentile(entry.getValue());
            IndicatorResult result = new IndicatorResult(0, entry.getValue().size(), percentile);
            if ("AUDIT".equals(type)) r.setAudit(result);
            else r.setRee(result);
        }

        for (Map.Entry<String, List<Double>> entry : techValues.entrySet()) {
            TechResolution tr = techResolutions.get(entry.getKey());
            TechnicianMonthlyReport t = getOrCreateTechReport(techReports, period, tr);
            double percentile = calculate90thPercentile(entry.getValue());
            IndicatorResult result = new IndicatorResult(0, entry.getValue().size(), percentile);
            if ("AUDIT".equals(type)) t.setAudit(result);
            else t.setRee(result);
        }

        return saveAndReturn(reports, techReports);
    }

    // ==========================================
    // CALCULS MÉTIER PAR LIGNE
    // ==========================================
    private void updatePtoCadrage(String valRaw, KpiReportData report, String type) {
        IndicatorResult ind = "PTO".equals(type) ? report.getIncoherencePto() : report.getCadrage();
        Double val = parseOptionalDouble(valRaw);
        if (val != null) {
            if (val == 1.0) {
                ind.setDenum(ind.getDenum() + 1);
                ind.setNum(ind.getNum() + 1);
            } else if (val == 0.0) {
                ind.setDenum(ind.getDenum() + 1);
            }
        }
    }

    private void updateGemNok(String tvcRaw, String flgGemRaw, String statutCrRaw, KpiReportData report) {
        if (tvcRaw != null && flgGemRaw != null) {
            String tvc = tvcRaw.trim();
            Double flgGem = parseOptionalDouble(flgGemRaw);
            String statutCr = statutCrRaw != null ? statutCrRaw.trim() : "";
            if ("OUI".equalsIgnoreCase(tvc) && flgGem != null && flgGem == 1.0) {
                report.getGemNok().setDenum(report.getGemNok().getDenum() + 1);
                if ("CR_MNT_OK".equalsIgnoreCase(statutCr)) {
                    report.getGemNok().setNum(report.getGemNok().getNum() + 1);
                }
            }
        }
    }

    private void updateSavRow(RecordRow row, KpiReportData report) {
        String noteSatcli = row.getContains("note satcli ftth");
        String flagSecu = row.getContains("flag_secu_interv_cq2024");
        String statutInterv = row.getContains("statut intervention");
        String codCltrMain = row.getContains("cod cltr main");
        String poidsCcr = row.getContains("poids ccr");

        Double note = parseOptionalDouble(noteSatcli);
        if (note != null && (note == 1.0 || note == 2.0 || note == 3.0 || note == 4.0 || note == 5.0)) {
            report.getSavSatcli().setDenum(report.getSavSatcli().getDenum() + 1);
            if (note == 1.0 || note == 2.0) {
                report.getSavSatcli().setNum(report.getSavSatcli().getNum() + 1);
            }
        }

        Double flag = parseOptionalDouble(flagSecu);
        if (flag != null && (flag == 0.0 || flag == 1.0)) {
            report.getSavSecurisation().setDenum(report.getSavSecurisation().getDenum() + 1);
            if (flag == 1.0) {
                report.getSavSecurisation().setNum(report.getSavSecurisation().getNum() + 1);
            }
        }

        if (statutInterv != null && !statutInterv.trim().isEmpty()) {
            String statut = statutInterv.trim();
            report.getSavTnh().setDenum(report.getSavTnh().getDenum() + 1);
            String cod = codCltrMain != null ? codCltrMain.trim().toUpperCase() : "";
            if ("INR2B".equals(cod) || "INR2C".equals(cod)) {
                report.getSavTnh().setNum(report.getSavTnh().getNum() + 1);
            }

            report.getSavPerf().setDenum(report.getSavPerf().getDenum() + 1);
            if ("TERMINEE_OK".equalsIgnoreCase(statut)) {
                report.getSavPerf().setNum(report.getSavPerf().getNum() + 1);
            }
        }

        Double poids = parseOptionalDouble(poidsCcr);
        if (poids != null && (poids == 0.0 || poids == 3.0)) {
            report.getSavCcr().setDenum(report.getSavCcr().getDenum() + 1);
            if (poids == 0.0) {
                report.getSavCcr().setNum(report.getSavCcr().getNum() + 1);
            }
        }
    }

    private void extractAndComputeRowRang(String zoneStatutRaw, String rangRdvRaw, String statutCrRaw, String motfKoRaw, KpiReportData report) {
        String motfKo = motfKoRaw != null ? motfKoRaw.trim().replace('–', '-').replaceAll("\\s+", " ") : "";
        report.getTnh().setDenum(report.getTnh().getDenum() + 1);
        if ("CR DELAI - Organisation installateur".equalsIgnoreCase(motfKo)) {
            report.getTnh().setNum(report.getTnh().getNum() + 1);
        }
        if (zoneStatutRaw == null || zoneStatutRaw.trim().isEmpty()) return;

        String statutCr = statutCrRaw != null ? statutCrRaw.trim() : "";
        String upperZoneStatut = zoneStatutRaw.toUpperCase();

        String activity = "";
        if (upperZoneStatut.contains("PLP")) activity = "PLP";
        else if (upperZoneStatut.contains("CONSTRUCTION")) activity = "Construction";
        else if (upperZoneStatut.contains("HOTLINE")) activity = "Hotline";

        String zone = extractZoneFromStatut(zoneStatutRaw);
        boolean isCrOk = "CR_MNT_OK".equalsIgnoreCase(statutCr);
        Double rangVal = parseOptionalDouble(rangRdvRaw);
        boolean isRang1 = (rangVal != null && rangVal == 1.0);

        if (isRang1) {
            if (!activity.isEmpty() && report.getPerfRang1().containsKey(activity) && report.getPerfRang1().get(activity).containsKey(zone)) {
                IndicatorResult ind = report.getPerfRang1().get(activity).get(zone);
                ind.setDenum(ind.getDenum() + 1);
                if (isCrOk) ind.setNum(ind.getNum() + 1);
            }
        } else {
            if (report.getPerfRang2().containsKey(zone)) {
                IndicatorResult ind = report.getPerfRang2().get(zone);
                ind.setDenum(ind.getDenum() + 1);
                if (isCrOk) ind.setNum(ind.getNum() + 1);
            }
        }
    }

    /**
     * Supporte à la fois le format sur 1 ligne ("Construction ZONE C", "PLP ZONE B")
     * et le format sur 2 lignes ("Construction\nZONE C" ou "PLP\nA").
     */
    private String extractZoneFromStatut(String zoneStatutRaw) {
        if (zoneStatutRaw == null) return "UNKNOWN";

        // 1. Recherche explicite de "ZONE A", "ZONE B", "ZONE C" (insensible à la casse, sur 1 ou 2 lignes)
        Matcher explicitMatcher = ZONE_EXPLICIT_PATTERN.matcher(zoneStatutRaw);
        if (explicitMatcher.find()) {
            return explicitMatcher.group(1).toUpperCase();
        }

        // 2. Si format multi-lignes, chercher A, B ou C sur la 2e ligne
        String[] lines = zoneStatutRaw.split("\\r?\\n");
        if (lines.length > 1) {
            String line2 = lines[1].trim().toUpperCase();
            if (line2.contains("A")) return "A";
            if (line2.contains("B")) return "B";
            if (line2.contains("C")) return "C";
        }

        // 3. Sinon supprimer les mots d'activité et chercher une lettre isolée A, B ou C
        String stripped = zoneStatutRaw.toUpperCase()
                .replace("CONSTRUCTION", " ")
                .replace("HOTLINE", " ")
                .replace("PLP", " ");
        Matcher letterMatcher = ZONE_LETTER_PATTERN.matcher(stripped);
        if (letterMatcher.find()) {
            return letterMatcher.group(1).toUpperCase();
        }

        return "UNKNOWN";
    }

    private void extractAndComputeRowSatcli(String statutCrRaw, String valrNotGlblRaw, KpiReportData report) {
        String statutCr = statutCrRaw != null ? statutCrRaw.trim() : "";
        Double noteVal = parseOptionalDouble(valrNotGlblRaw);

        if ("CR_MNT_OK".equalsIgnoreCase(statutCr)) {
            report.getSatcliOk().setDenum(report.getSatcliOk().getDenum() + 1);
            if (noteVal != null && noteVal == 5.0) {
                report.getSatcliOk().setNum(report.getSatcliOk().getNum() + 1);
            }
        }

        if ("CR_MNT_NOK".equalsIgnoreCase(statutCr) || "CR_MNT_DELAI".equalsIgnoreCase(statutCr)) {
            report.getSatcliNok().setDenum(report.getSatcliNok().getDenum() + 1);
            if (noteVal != null && (noteVal == 4.0 || noteVal == 5.0)) {
                report.getSatcliNok().setNum(report.getSatcliNok().getNum() + 1);
            }
        }
    }

    private double calculate90thPercentile(List<Double> values) {
        if (values == null || values.isEmpty()) return 0.0;
        Collections.sort(values);
        int n = values.size();
        if (n == 1) return values.get(0);
        double index = 0.9 * (n - 1);
        int lower = (int) Math.floor(index);
        int upper = (int) Math.ceil(index);
        if (lower == upper) return values.get(lower);
        double weight = index - lower;
        return values.get(lower) + weight * (values.get(upper) - values.get(lower));
    }

    private void calculateFinalResults(KpiReportData report) {
        if (report.getPerfRang1() != null) {
            for (Map<String, IndicatorResult> zoneMap : report.getPerfRang1().values()) {
                for (IndicatorResult ind : zoneMap.values()) ind.calculateResult();
            }
            for (IndicatorResult ind : report.getPerfRang2().values()) ind.calculateResult();
            if (report.getTnh() != null) report.getTnh().calculateResult();
        }

        if (report.getSatcliOk() != null) report.getSatcliOk().calculateResult();
        if (report.getSatcliNok() != null) report.getSatcliNok().calculateResult();
        if (report.getTauxPlainte() != null) report.getTauxPlainte().calculateResult();
        if (report.getIncoherencePto() != null) report.getIncoherencePto().calculateResult();
        if (report.getCadrage() != null) report.getCadrage().calculateResult();
        if (report.getGemNok() != null) report.getGemNok().calculateResult();

        if (report.getSavSatcli() != null) report.getSavSatcli().calculateResult();
        if (report.getSavSecurisation() != null) report.getSavSecurisation().calculateResult();
        if (report.getSavTnh() != null) report.getSavTnh().calculateResult();
        if (report.getSavCcr() != null) report.getSavCcr().calculateResult();
        if (report.getSavPerf() != null) report.getSavPerf().calculateResult();
    }

    // ==========================================
    // MOTEUR DE LECTURE STREAMING CSV / XLSX / XLS
    // ==========================================
    private interface RecordProcessor {
        void process(RecordRow row);
    }

    private void processGenericFile(MultipartFile file, boolean allMatchingSheets, String expectedCompactCol, RecordProcessor processor) throws Exception {
        Path tempFile = Files.createTempFile("cq_import_", ".tmp");
        try {
            try (InputStream is = file.getInputStream()) {
                Files.copy(is, tempFile, StandardCopyOption.REPLACE_EXISTING);
            }

            byte[] magic = new byte[4];
            int readBytes;
            try (InputStream fis = Files.newInputStream(tempFile)) {
                readBytes = fis.read(magic);
            }
            if (readBytes <= 0) {
                throw new RuntimeException("Le fichier importé est vide.");
            }

            boolean isZipXlsx = readBytes >= 4
                    && magic[0] == 0x50 && magic[1] == 0x4B && magic[2] == 0x03 && magic[3] == 0x04;
            boolean isOle2Xls = readBytes >= 4
                    && (magic[0] & 0xFF) == 0xD0 && (magic[1] & 0xFF) == 0xCF
                    && (magic[2] & 0xFF) == 0x11 && (magic[3] & 0xFF) == 0xE0;

            if (isZipXlsx) {
                processXlsxStreaming(tempFile.toFile(), allMatchingSheets, expectedCompactCol, processor);
            } else if (isOle2Xls) {
                processLegacyXls(tempFile.toFile(), allMatchingSheets, expectedCompactCol, processor);
            } else {
                processCsvTolerant(tempFile, expectedCompactCol, processor);
            }
        } finally {
            try {
                Files.deleteIfExists(tempFile);
            } catch (IOException ignored) {}
        }
    }

    /**
     * Lecture SAX haute performance (.xlsx) : supporte 400+ colonnes et multi-feuilles avec < 20 Mo de RAM.
     */
    private void processXlsxStreaming(File file, boolean allMatchingSheets, String expectedCompactCol, RecordProcessor processor) throws Exception {
        DataFormatter rawFormatter = new DataFormatter(Locale.US) {
            @Override
            public String formatRawCellContents(double value, int formatIndex, String formatString, boolean use1904Windowing) {
                if (DateUtil.isADateFormat(formatIndex, formatString)) {
                    return super.formatRawCellContents(value, formatIndex, formatString, use1904Windowing);
                }
                if (value == Math.floor(value) && !Double.isInfinite(value) && Math.abs(value) < 1e15) {
                    return String.valueOf((long) value);
                }
                return Double.toString(value);
            }
        };

        try (OPCPackage pkg = OPCPackage.open(file, PackageAccess.READ)) {
            ReadOnlySharedStringsTable strings = new ReadOnlySharedStringsTable(pkg, false);
            XSSFReader xssfReader = new XSSFReader(pkg);
            StylesTable styles = xssfReader.getStylesTable();
            XSSFReader.SheetIterator iter = (XSSFReader.SheetIterator) xssfReader.getSheetsData();

            int sheetsProcessed = 0;
            while (iter.hasNext()) {
                try (InputStream sheetStream = iter.next()) {
                    boolean matched = parseSingleXlsxSheet(sheetStream, styles, strings, rawFormatter, expectedCompactCol, false, processor);
                    if (matched) {
                        sheetsProcessed++;
                        if (!allMatchingSheets) {
                            break;
                        }
                    }
                }
            }
            if (sheetsProcessed == 0) {
                throw new IllegalArgumentException("Colonnes requises introuvables dans le fichier Excel. Vérifiez que le bon fichier a été sélectionné.");
            }
        }
    }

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
    ) throws Exception {
        final HeaderIndex[] headerHolder = new HeaderIndex[1];
        final boolean[] acceptedHolder = new boolean[]{false};

        XSSFSheetXMLHandler.SheetContentsHandler handler = new XSSFSheetXMLHandler.SheetContentsHandler() {
            private final List<String> currentRow = new ArrayList<>(64);
            private int nextColIdx = 0;
            private boolean hasNonEmptyCell = false;

            @Override
            public void startRow(int rowNum) {
                currentRow.clear();
                nextColIdx = 0;
                hasNonEmptyCell = false;
            }

            @Override
            public void endRow(int rowNum) {
                if (!hasNonEmptyCell) return;

                if (headerHolder[0] == null) {
                    HeaderIndex hi = new HeaderIndex(currentRow);
                    if (expectedCompactCol != null && !expectedCompactCol.isEmpty()
                            && !hi.hasCompactOrContains(expectedCompactCol) && !acceptEvenWithoutExpectedCol) {
                        throw new StopSheetEarlyException();
                    }
                    headerHolder[0] = hi;
                    acceptedHolder[0] = true;
                } else {
                    processor.process(new RecordRow(headerHolder[0], new ArrayList<>(currentRow)));
                }
            }

            @Override
            public void cell(String cellReference, String formattedValue, XSSFComment comment) {
                int colIdx = parseColIndex(cellReference, nextColIdx);
                while (currentRow.size() < colIdx) {
                    currentRow.add("");
                }
                String val = formattedValue != null ? formattedValue : "";
                if (!val.isEmpty() && !val.trim().isEmpty()) {
                    hasNonEmptyCell = true;
                }
                if (currentRow.size() == colIdx) {
                    currentRow.add(val);
                } else {
                    currentRow.set(colIdx, val);
                }
                nextColIdx = colIdx + 1;
            }
        };

        XMLReader parser = XMLHelper.newXMLReader();
        parser.setContentHandler(new XSSFSheetXMLHandler(styles, null, strings, handler, formatter, false));
        try {
            parser.parse(new InputSource(sheetStream));
        } catch (StopSheetEarlyException ignored) {
            return false;
        }
        return acceptedHolder[0];
    }

    private void processLegacyXls(File file, boolean allMatchingSheets, String expectedCompactCol, RecordProcessor processor) throws Exception {
        try (Workbook workbook = WorkbookFactory.create(file, null, true)) {
            int numSheets = workbook.getNumberOfSheets();
            int sheetsProcessed = 0;
            for (int s = 0; s < numSheets; s++) {
                Sheet sheet = workbook.getSheetAt(s);
                if (sheet == null) continue;

                HeaderIndex headerIndex = null;
                for (int r = sheet.getFirstRowNum(); r <= sheet.getLastRowNum(); r++) {
                    Row row = sheet.getRow(r);
                    if (row == null) continue;
                    short lastCell = row.getLastCellNum();
                    if (lastCell <= 0) continue;

                    List<String> values = new ArrayList<>(lastCell);
                    boolean hasValue = false;
                    for (int c = 0; c < lastCell; c++) {
                        String v = getCellValueAsString(row.getCell(c));
                        if (!v.isEmpty() && !v.trim().isEmpty()) hasValue = true;
                        values.add(v);
                    }
                    if (!hasValue) continue;

                    if (headerIndex == null) {
                        HeaderIndex candidate = new HeaderIndex(values);
                        if (expectedCompactCol != null && !expectedCompactCol.isEmpty() && !candidate.hasCompactOrContains(expectedCompactCol)) {
                            break;
                        }
                        headerIndex = candidate;
                    } else {
                        processor.process(new RecordRow(headerIndex, values));
                    }
                }

                if (headerIndex != null) {
                    sheetsProcessed++;
                    if (!allMatchingSheets) {
                        break;
                    }
                }
            }
            if (sheetsProcessed == 0) {
                throw new IllegalArgumentException("Colonnes requises introuvables dans le fichier Excel. Vérifiez que le bon fichier a été sélectionné.");
            }
        }
    }

    /**
     * Parseur CSV tolérant aux :
     * - Encodages UTF-8 (avec/sans BOM) ET Windows-1252 / ISO-8859-1 (exports Excel FR avec accents)
     * - En-têtes dupliqués (ex: Satisfaction client 1.csv : NOTE, Date Rdv, DEPARTEMENT, IDNT_FTTH_EXT...)
     * - Colonnes vides ou point-virgules finaux
     * - Guillemets non échappés au milieu d'un champ texte (ex: 2026-09-07 "#BY11...) ET champs multilignes entre guillemets
     * - Séparateurs ';', ',' ou '\t'
     */
    private void processCsvTolerant(Path csvPath, String expectedCompactCol, RecordProcessor processor) throws Exception {
        Charset charset = detectCharset(csvPath);
        char delimiter = detectCsvDelimiter(csvPath, charset);

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(Files.newInputStream(csvPath), charset), 65536)) {
            HeaderIndex headerIndex = null;
            List<String> rowValues;
            while ((rowValues = readNextCsvRow(reader, delimiter)) != null) {
                boolean hasContent = false;
                for (String v : rowValues) {
                    if (v != null && !v.trim().isEmpty()) {
                        hasContent = true;
                        break;
                    }
                }
                if (!hasContent) continue;

                if (headerIndex == null) {
                    HeaderIndex candidate = new HeaderIndex(rowValues);
                    if (expectedCompactCol != null && !expectedCompactCol.isEmpty() && !candidate.hasCompactOrContains(expectedCompactCol)) {
                        throw new IllegalArgumentException("Colonnes requises introuvables dans le fichier CSV. Vérifiez que le bon fichier a été sélectionné.");
                    }
                    headerIndex = candidate;
                } else {
                    processor.process(new RecordRow(headerIndex, rowValues));
                }
            }
            if (headerIndex == null) {
                throw new IllegalArgumentException("Le fichier CSV est vide ou illisible.");
            }
        }
    }

    private Charset detectCharset(Path path) throws IOException {
        byte[] sample = new byte[65536];
        int n;
        try (InputStream is = Files.newInputStream(path)) {
            n = is.read(sample);
        }
        if (n <= 0) return StandardCharsets.UTF_8;

        // Vérifier BOM UTF-8
        if (n >= 3 && (sample[0] & 0xFF) == 0xEF && (sample[1] & 0xFF) == 0xBB && (sample[2] & 0xFF) == 0xBF) {
            return StandardCharsets.UTF_8;
        }

        // Tester la validité stricte UTF-8 (en ignorant une séquence multi-octets éventuellement coupée en fin de buffer)
        int checkLen = n;
        while (checkLen > 0 && (sample[checkLen - 1] & 0xC0) == 0x80) {
            checkLen--;
        }
        if (checkLen > 0 && (sample[checkLen - 1] & 0x80) != 0) {
            checkLen--;
        }

        CharsetDecoder decoder = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT);
        try {
            decoder.decode(ByteBuffer.wrap(sample, 0, checkLen));
            return StandardCharsets.UTF_8;
        } catch (CharacterCodingException e) {
            return Charset.forName("windows-1252");
        }
    }

    private char detectCsvDelimiter(Path path, Charset charset) throws IOException {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(Files.newInputStream(path), charset))) {
            String firstLine = reader.readLine();
            if (firstLine == null) return ';';

            int semicolons = 0;
            int commas = 0;
            int tabs = 0;
            boolean inQuotes = false;

            for (int i = 0; i < firstLine.length(); i++) {
                char c = firstLine.charAt(i);
                if (c == '"') {
                    inQuotes = !inQuotes;
                } else if (!inQuotes) {
                    if (c == ';') semicolons++;
                    else if (c == ',') commas++;
                    else if (c == '\t') tabs++;
                }
            }

            if (semicolons > 0 && semicolons >= commas && semicolons >= tabs) return ';';
            if (commas > 0 && commas >= tabs) return ',';
            if (tabs > 0) return '\t';
            return ';';
        }
    }

    private List<String> readNextCsvRow(Reader reader, char delimiter) throws IOException {
        int ch = reader.read();
        if (ch == -1) return null;

        List<String> fields = new ArrayList<>(64);
        StringBuilder sb = new StringBuilder(64);
        boolean inQuotes = false;
        boolean atFieldStart = true;

        while (ch != -1) {
            char c = (char) ch;

            if (inQuotes) {
                if (c == '"') {
                    int next = reader.read();
                    if (next == '"') {
                        // Guillemet échappé ""
                        sb.append('"');
                        ch = reader.read();
                        continue;
                    } else if (next == delimiter) {
                        inQuotes = false;
                        fields.add(sb.toString().trim());
                        sb.setLength(0);
                        atFieldStart = true;
                        ch = reader.read();
                        continue;
                    } else if (next == '\r' || next == '\n' || next == -1) {
                        inQuotes = false;
                        fields.add(sb.toString().trim());
                        if (next == '\r') {
                            reader.mark(1);
                            int afterCr = reader.read();
                            if (afterCr != '\n' && afterCr != -1) reader.reset();
                        }
                        return fields;
                    } else {
                        // Guillemet non échappé à l'intérieur d'un champ : tolérance maximale
                        sb.append('"');
                        ch = next;
                        continue;
                    }
                } else {
                    sb.append(c);
                }
            } else {
                if (atFieldStart && c == '"') {
                    inQuotes = true;
                    atFieldStart = false;
                } else if (c == delimiter) {
                    fields.add(sb.toString().trim());
                    sb.setLength(0);
                    atFieldStart = true;
                } else if (c == '\r' || c == '\n') {
                    fields.add(sb.toString().trim());
                    if (c == '\r') {
                        reader.mark(1);
                        int afterCr = reader.read();
                        if (afterCr != '\n' && afterCr != -1) reader.reset();
                    }
                    return fields;
                } else {
                    if (atFieldStart && (c == ' ' || c == '\t')) {
                        // Ignorer les espaces de début avant un éventuel guillemet ouvrant
                    } else {
                        atFieldStart = false;
                        sb.append(c);
                    }
                }
            }

            ch = reader.read();
        }

        fields.add(sb.toString().trim());
        return fields;
    }

    // ==========================================
    // INDEXATION D'EN-TÊTES & ACCÈS RAPIDE AUX LIGNES
    // ==========================================
    private static final class HeaderIndex {
        private final Map<String, List<Integer>> cleanMap = new LinkedHashMap<>();
        private final Map<String, List<Integer>> compactMap = new LinkedHashMap<>();
        private final List<Integer> techCandidateCols = new ArrayList<>();

        HeaderIndex(List<String> rawHeaders) {
            List<Integer> kynCols = new ArrayList<>();
            List<Integer> prvTechCols = new ArrayList<>();
            List<Integer> idTechCols = new ArrayList<>();
            List<Integer> idTecnowCols = new ArrayList<>();

            for (int i = 0; i < rawHeaders.size(); i++) {
                String raw = rawHeaders.get(i);
                String clean = cleanHeaderName(raw);
                String compact = compactKey(raw);

                if (!clean.isEmpty()) {
                    cleanMap.computeIfAbsent(clean, k -> new ArrayList<>()).add(i);
                }
                if (!compact.isEmpty()) {
                    compactMap.computeIfAbsent(compact, k -> new ArrayList<>()).add(i);

                    if (compact.contains("kyn")) {
                        kynCols.add(i);
                    } else if (compact.equals("prvtcnwidtech") || compact.contains("prvtcnwidtech")) {
                        prvTechCols.add(i);
                    } else if (compact.equals("idtech") || compact.equals("tech") || compact.equals("matriculetech") || compact.equals("idtechnicien")) {
                        idTechCols.add(i);
                    } else if (compact.contains("idtecnow")) {
                        idTecnowCols.add(i);
                    }
                }
            }

            techCandidateCols.addAll(kynCols);
            techCandidateCols.addAll(prvTechCols);
            techCandidateCols.addAll(idTechCols);
            techCandidateCols.addAll(idTecnowCols);
        }

        boolean hasCompactOrContains(String compactTargetsPipeSeparated) {
            if (compactTargetsPipeSeparated == null || compactTargetsPipeSeparated.isEmpty()) return true;
            String[] targets = compactTargetsPipeSeparated.split("\\|");
            for (String t : targets) {
                if (compactMap.containsKey(t)) return true;
                for (String key : compactMap.keySet()) {
                    if (key.contains(t)) return true;
                }
            }
            return false;
        }
    }

    private static final class RecordRow {
        private final HeaderIndex headerIndex;
        private final List<String> values;

        RecordRow(HeaderIndex headerIndex, List<String> values) {
            this.headerIndex = headerIndex;
            this.values = values;
        }

        boolean isBlank() {
            for (String v : values) {
                if (v != null && !v.trim().isEmpty()) return false;
            }
            return true;
        }

        String getExact(String... names) {
            for (String name : names) {
                String clean = cleanHeaderName(name);
                String val = firstNonEmpty(headerIndex.cleanMap.get(clean));
                if (val != null) return val;

                String compact = compactKey(name);
                val = firstNonEmpty(headerIndex.compactMap.get(compact));
                if (val != null) return val;
            }
            // Si la colonne existe mais est vide sur cette ligne, retourner ""
            for (String name : names) {
                if (headerIndex.cleanMap.containsKey(cleanHeaderName(name))
                        || headerIndex.compactMap.containsKey(compactKey(name))) {
                    return "";
                }
            }
            return null;
        }

        String getContains(String... fragments) {
            for (String frag : fragments) {
                String cleanFrag = cleanHeaderName(frag);
                for (Map.Entry<String, List<Integer>> entry : headerIndex.cleanMap.entrySet()) {
                    if (entry.getKey().contains(cleanFrag)) {
                        String val = firstNonEmpty(entry.getValue());
                        if (val != null) return val;
                    }
                }
                String compactFrag = compactKey(frag);
                for (Map.Entry<String, List<Integer>> entry : headerIndex.compactMap.entrySet()) {
                    if (entry.getKey().contains(compactFrag)) {
                        String val = firstNonEmpty(entry.getValue());
                        if (val != null) return val;
                    }
                }
            }
            return null;
        }

        List<String> getTechCandidates() {
            List<String> result = new ArrayList<>(headerIndex.techCandidateCols.size());
            for (int colIdx : headerIndex.techCandidateCols) {
                if (colIdx >= 0 && colIdx < values.size()) {
                    String v = values.get(colIdx);
                    if (v != null && !v.isEmpty()) {
                        result.add(v);
                    }
                }
            }
            return result;
        }

        private String firstNonEmpty(List<Integer> indices) {
            if (indices == null) return null;
            for (int idx : indices) {
                if (idx >= 0 && idx < values.size()) {
                    String v = values.get(idx);
                    if (v != null && !v.trim().isEmpty()) {
                        return v;
                    }
                }
            }
            return null;
        }
    }

    // ==========================================
    // UTILITAIRES DE NORMALISATION
    // ==========================================
    private static String cleanHeaderName(String header) {
        if (header == null) return "";
        return header.replace("\uFEFF", "")
                .replace("\"", "")
                .replace('\r', ' ')
                .replace('\n', ' ')
                .replace('\t', ' ')
                .replace('\u00A0', ' ')
                .replaceAll("\\s+", " ")
                .trim()
                .toLowerCase();
    }

    private static String compactKey(String header) {
        if (header == null) return "";
        String normalized = Normalizer.normalize(header, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "");
        return normalized.replace("\uFEFF", "")
                .replace("\"", "")
                .replace("'", "")
                .replace("’", "")
                .toLowerCase()
                .replaceAll("[\\s_\\u00A0-]+", "");
    }

    private static boolean isBlankStr(String s) {
        return s == null || s.trim().isEmpty();
    }

    private static Double parseOptionalDouble(String raw) {
        if (raw == null) return null;
        String cleaned = raw.trim().replace('\u00A0', ' ').replace(" ", "").replace(",", ".");
        if (cleaned.isEmpty()) return null;
        try {
            double d = Double.parseDouble(cleaned);
            return Double.isNaN(d) || Double.isInfinite(d) ? null : d;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static int parseColIndex(String cellRef, int fallbackNextCol) {
        if (cellRef == null || cellRef.isEmpty()) return fallbackNextCol;
        int col = 0;
        int i = 0;
        while (i < cellRef.length()) {
            char c = cellRef.charAt(i);
            if (c >= 'A' && c <= 'Z') {
                col = col * 26 + (c - 'A' + 1);
                i++;
            } else if (c >= 'a' && c <= 'z') {
                col = col * 26 + (c - 'a' + 1);
                i++;
            } else {
                break;
            }
        }
        return col > 0 ? col - 1 : fallbackNextCol;
    }

    private static String getCellValueAsString(Cell cell) {
        if (cell == null) return "";
        CellType type = cell.getCellType();
        if (type == CellType.FORMULA) {
            type = cell.getCachedFormulaResultType();
        }
        switch (type) {
            case STRING:
                return cell.getStringCellValue();
            case NUMERIC:
                if (DateUtil.isCellDateFormatted(cell)) {
                    return cell.toString();
                }
                double val = cell.getNumericCellValue();
                if (val == Math.floor(val) && !Double.isInfinite(val) && Math.abs(val) < 1e15) {
                    return String.valueOf((long) val);
                }
                return Double.toString(val);
            case BOOLEAN:
                return cell.getBooleanCellValue() ? "1" : "0";
            default:
                return "";
        }
    }
}

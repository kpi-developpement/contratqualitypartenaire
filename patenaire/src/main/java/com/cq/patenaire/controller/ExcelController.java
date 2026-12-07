package com.cq.patenaire.controller;

import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.service.ExcelExportService;
import com.cq.patenaire.service.ExcelProcessingService;
import com.cq.patenaire.service.PartnerKynExcelExportService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/api/v1/excel")
@CrossOrigin(origins = "*", exposedHeaders = {"Content-Disposition"})
public class ExcelController {

    private final ExcelProcessingService excelProcessingService;
    private final ExcelExportService excelExportService;
    private final PartnerKynExcelExportService partnerKynExcelExportService;

    public ExcelController(ExcelProcessingService excelProcessingService, ExcelExportService excelExportService) {
        this(excelProcessingService, excelExportService, null);
    }

    @Autowired
    public ExcelController(
            ExcelProcessingService excelProcessingService,
            ExcelExportService excelExportService,
            PartnerKynExcelExportService partnerKynExcelExportService
    ) {
        this.excelProcessingService = excelProcessingService;
        this.excelExportService = excelExportService;
        this.partnerKynExcelExportService = partnerKynExcelExportService;
    }

    @GetMapping("/periods")
    public ResponseEntity<List<String>> getAvailablePeriods() {
        return ResponseEntity.ok(excelExportService.getAvailablePeriods());
    }

    @GetMapping("/period-meta/{period}")
    public ResponseEntity<Map<String, Object>> getPeriodMeta(@PathVariable String period) {
        if (partnerKynExcelExportService == null) {
            return ResponseEntity.ok(Map.of("period", period, "partnerCount", 0, "kynCount", 0, "hasData", false));
        }
        return ResponseEntity.ok(partnerKynExcelExportService.getPeriodExportMeta(period));
    }

    @GetMapping("/partner-kyns/{period}")
    public ResponseEntity<?> getPartnerKynsSummary(@PathVariable String period) {
        if (partnerKynExcelExportService == null) {
            return ResponseEntity.ok(Map.of());
        }
        return ResponseEntity.ok(partnerKynExcelExportService.getPartnerKynsSummary(period));
    }

    @PostMapping("/technicians/{period}/{partenaire}")
    public ResponseEntity<?> getPartnerTechnicians(
            @PathVariable String period,
            @PathVariable String partenaire,
            @RequestBody(required = false) BonusConfigRequest configRequest
    ) {
        if (partnerKynExcelExportService == null) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(partnerKynExcelExportService.getPartnerTechnicians(period, partenaire, configRequest));
    }

    @GetMapping("/technicians/{period}/{partenaire}")
    public ResponseEntity<?> getPartnerTechniciansDefault(
            @PathVariable String period,
            @PathVariable String partenaire
    ) {
        if (partnerKynExcelExportService == null) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(partnerKynExcelExportService.getPartnerTechnicians(period, partenaire, null));
    }

    @GetMapping("/report/{period}")
    public ResponseEntity<List<MonthlyReport>> getReport(@PathVariable String period) {
        return ResponseEntity.ok(excelProcessingService.getReportsByPeriod(period));
    }

    @PostMapping("/export/{period}")
    public ResponseEntity<?> exportPeriodExcel(
            @PathVariable String period,
            @RequestBody(required = false) BonusConfigRequest configRequest
    ) {
        return buildExportResponse(period, configRequest, false);
    }

    @GetMapping("/export/{period}")
    public ResponseEntity<?> exportPeriodExcelDefault(@PathVariable String period) {
        return buildExportResponse(period, null, false);
    }

    @PostMapping("/export-kyn/{period}")
    public ResponseEntity<?> exportPeriodPartnerKynExcel(
            @PathVariable String period,
            @RequestBody(required = false) BonusConfigRequest configRequest
    ) {
        return buildExportResponse(period, configRequest, true);
    }

    @GetMapping("/export-kyn/{period}")
    public ResponseEntity<?> exportPeriodPartnerKynExcelDefault(@PathVariable String period) {
        return buildExportResponse(period, null, true);
    }

    private ResponseEntity<?> buildExportResponse(String period, BonusConfigRequest configRequest, boolean partnerKynMode) {
        try {
            byte[] xlsxBytes = partnerKynMode
                    ? partnerKynExcelExportService.generatePartnerKynWorkbook(period, configRequest)
                    : excelExportService.generatePeriodExport(period, configRequest);
            String safePeriod = period.replaceAll("[^a-zA-Z0-9_-]", "_");
            String filename = (partnerKynMode ? "ContratQualite_Partenaires_KYN_" : "ContratQualite_Complet_") + safePeriod + ".xlsx";

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.parseMediaType(
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            ));
            headers.set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
            headers.setCacheControl("no-cache, no-store, must-revalidate");
            headers.setContentLength(xlsxBytes.length);

            return new ResponseEntity<>(xlsxBytes, headers, HttpStatus.OK);
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(err);
        } catch (Exception e) {
            log.error("Erreur lors de l'export Excel (kyn={}) pour la période {} : {}", partnerKynMode, period, e.getMessage(), e);
            Map<String, String> err = new HashMap<>();
            err.put("message", "Erreur lors de la génération de l'export Excel : " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(err);
        }
    }

    @DeleteMapping("/report/{period}")
    public ResponseEntity<?> deleteReport(@PathVariable String period) {
        try {
            excelProcessingService.deleteReportsByPeriod(period);
            Map<String, String> res = new HashMap<>();
            res.put("message", "Données supprimées avec succès pour " + period);
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            log.error("Erreur lors de la suppression: {}", e.getMessage());
            Map<String, String> err = new HashMap<>();
            err.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(err);
        }
    }

    @PostMapping("/upload/rang")
    public ResponseEntity<?> uploadRangFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { return handleUpload(file, period, "RANG"); }

    @PostMapping("/upload/satcli")
    public ResponseEntity<?> uploadSatcliFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { return handleUpload(file, period, "SATCLI"); }

    @PostMapping("/upload/plainte")
    public ResponseEntity<?> uploadPlainteFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { return handleUpload(file, period, "PLAINTE"); }

    @PostMapping("/upload/pto")
    public ResponseEntity<?> uploadPtoFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { return handleUpload(file, period, "PTO"); }

    @PostMapping("/upload/cadrage")
    public ResponseEntity<?> uploadCadrageFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { return handleUpload(file, period, "CADRAGE"); }

    @PostMapping("/upload/gemnok")
    public ResponseEntity<?> uploadGemNokFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { return handleUpload(file, period, "GEM_NOK"); }

    @PostMapping("/upload/audit")
    public ResponseEntity<?> uploadAuditFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { return handleUpload(file, period, "AUDIT"); }

    @PostMapping("/upload/ree")
    public ResponseEntity<?> uploadReeFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { return handleUpload(file, period, "REE"); }

    @PostMapping("/upload/sav")
    public ResponseEntity<?> uploadSavFile(@RequestParam("file") MultipartFile file, @RequestParam("period") String period) { return handleUpload(file, period, "SAV"); }

    private ResponseEntity<?> handleUpload(MultipartFile file, String period, String type) {
        if (file == null || file.isEmpty() || period == null || period.trim().isEmpty()) {
            Map<String, String> err = new HashMap<>();
            err.put("message", "Fichier ou période invalide.");
            return ResponseEntity.badRequest().body(err);
        }

        try {
            List<MonthlyReport> result;
            if ("RANG".equals(type)) result = excelProcessingService.processRangFile(file, period);
            else if ("SATCLI".equals(type)) result = excelProcessingService.processSatcliFile(file, period);
            else if ("PLAINTE".equals(type)) result = excelProcessingService.processPlainteFile(file, period);
            else if ("PTO".equals(type)) result = excelProcessingService.processPtoFile(file, period);
            else if ("GEM_NOK".equals(type)) result = excelProcessingService.processGemNokFile(file, period);
            else if ("AUDIT".equals(type)) result = excelProcessingService.processAuditFile(file, period);
            else if ("REE".equals(type)) result = excelProcessingService.processReeFile(file, period);
            else if ("SAV".equals(type)) result = excelProcessingService.processSavFile(file, period);
            else result = excelProcessingService.processCadrageFile(file, period);

            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException e) {
            log.warn("Validation fichier (Type: {}) : {}", type, e.getMessage());
            Map<String, String> err = new HashMap<>();
            err.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
        } catch (Exception e) {
            log.error("Erreur (Type: {}) : {}", type, e.getMessage(), e);
            Map<String, String> err = new HashMap<>();
            err.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(err);
        }
    }
}

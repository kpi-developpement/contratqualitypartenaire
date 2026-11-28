package com.cq.patenaire.controller;

import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.service.ExcelExportService;
import com.cq.patenaire.service.ExcelProcessingService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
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

    @Autowired
    public ExcelController(ExcelProcessingService excelProcessingService, ExcelExportService excelExportService) {
        this.excelProcessingService = excelProcessingService;
        this.excelExportService = excelExportService;
    }

    @GetMapping("/periods")
    public ResponseEntity<List<String>> getAvailablePeriods() {
        return ResponseEntity.ok(excelExportService.getAvailablePeriods());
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
        return buildExportResponse(period, configRequest);
    }

    @GetMapping("/export/{period}")
    public ResponseEntity<?> exportPeriodExcelDefault(@PathVariable String period) {
        return buildExportResponse(period, null);
    }

    private ResponseEntity<?> buildExportResponse(String period, BonusConfigRequest configRequest) {
        try {
            byte[] xlsxBytes = excelExportService.generatePeriodExport(period, configRequest);
            String safePeriod = period.replaceAll("[^a-zA-Z0-9_-]", "_");
            String filename = "ContratQualite_Complet_" + safePeriod + ".xlsx";

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.parseMediaType(
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            ));
            headers.setContentDisposition(
                    ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build()
            );
            headers.setContentLength(xlsxBytes.length);

            return new ResponseEntity<>(xlsxBytes, headers, HttpStatus.OK);
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(err);
        } catch (Exception e) {
            log.error("Erreur lors de l'export Excel pour la période {} : {}", period, e.getMessage(), e);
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

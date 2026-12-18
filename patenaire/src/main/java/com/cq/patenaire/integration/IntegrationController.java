package com.cq.patenaire.integration;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * API d'intégration en lecture seule, destinée aux applications consommatrices (ex. K-Qualité).
 *
 * GET /api/v1/integration/periods                               périodes disponibles (YYYY-MM)
 * GET /api/v1/integration/catalog                               26 indicateurs + objectifs actifs
 * GET /api/v1/integration/scorecards/{period}[?partenaire=]     fiches complètes RACC / SAV / bonus / malus
 * GET /api/v1/integration/technicians/{period}?partenaire=      bonus par technicien (KYN)
 * GET /api/v1/integration/export/{period}[?partenaire=]         classeur Excel (période ou partenaire)
 *
 * Si la variable CQ_INTEGRATION_API_KEY est définie, l'en-tête X-Api-Key est exigé (voir IntegrationApiKeyFilter).
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/integration")
@CrossOrigin(origins = "*", exposedHeaders = {"Content-Disposition"})
public class IntegrationController {

    private final IntegrationScorecardService service;

    public IntegrationController(IntegrationScorecardService service) {
        this.service = service;
    }

    @GetMapping("/periods")
    public ResponseEntity<?> periods() {
        return ResponseEntity.ok(service.periods());
    }

    @GetMapping("/catalog")
    public ResponseEntity<?> catalog() {
        return ResponseEntity.ok(service.catalog());
    }

    @GetMapping("/scorecards/{period}")
    public ResponseEntity<?> scorecards(@PathVariable String period, @RequestParam(required = false) String partenaire) {
        return ResponseEntity.ok(service.scorecards(period, partenaire));
    }

    @GetMapping("/technicians/{period}")
    public ResponseEntity<?> technicians(@PathVariable String period, @RequestParam String partenaire) {
        return ResponseEntity.ok(service.technicians(period, partenaire));
    }

    @GetMapping("/export/{period}")
    public ResponseEntity<?> export(@PathVariable String period, @RequestParam(required = false) String partenaire) {
        try {
            IntegrationScorecardService.ExportFile file = service.export(period, partenaire);
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
            headers.set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + file.filename() + "\"");
            headers.setCacheControl("no-cache, no-store, must-revalidate");
            headers.setContentLength(file.bytes().length);
            return new ResponseEntity<>(file.bytes(), headers, HttpStatus.OK);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", e.getMessage()));
        } catch (Exception e) {
            log.error("Export intégration impossible ({}, {}) : {}", period, partenaire, e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("message", "Erreur lors de la génération de l'export Excel."));
        }
    }
}

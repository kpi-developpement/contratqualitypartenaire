package com.cq.patenaire.controller;

import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.dto.BonusResultItem;
import com.cq.patenaire.service.BonusCalculationService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/api/v1/bonus")
@CrossOrigin(origins = "*")
public class BonusController {

    private final BonusCalculationService bonusCalculationService;

    @Autowired
    public BonusController(BonusCalculationService bonusCalculationService) {
        this.bonusCalculationService = bonusCalculationService;
    }

    @GetMapping("/config")
    public ResponseEntity<?> getSavedBonusConfig() {
        try {
            return ResponseEntity.ok(bonusCalculationService.getSavedConfig());
        } catch (Exception e) {
            log.error("Erreur lecture paramètres bonus: {}", e.getMessage());
            Map<String, String> err = new HashMap<>();
            err.put("message", "Erreur : " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(err);
        }
    }

    @PutMapping("/config")
    public ResponseEntity<?> saveBonusConfig(@RequestBody BonusConfigRequest configRequest) {
        try {
            return ResponseEntity.ok(bonusCalculationService.saveConfig(configRequest));
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
        } catch (Exception e) {
            log.error("Erreur sauvegarde paramètres bonus: {}", e.getMessage());
            Map<String, String> err = new HashMap<>();
            err.put("message", "Erreur : " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(err);
        }
    }

    @DeleteMapping("/config")
    public ResponseEntity<?> resetBonusConfig() {
        try {
            return ResponseEntity.ok(bonusCalculationService.resetSavedConfig());
        } catch (Exception e) {
            Map<String, String> err = new HashMap<>();
            err.put("message", "Erreur : " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(err);
        }
    }

    @PostMapping("/calculate/{period}/{partenaire}")
    public ResponseEntity<?> calculateBonus(
            @PathVariable String period,
            @PathVariable String partenaire,
            @RequestBody BonusConfigRequest configRequest) {
        try {
            Map<String, BonusResultItem> result = bonusCalculationService.calculateBonus(period + "_" + partenaire, configRequest);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            Map<String, String> err = new HashMap<>();
            err.put("message", "Erreur : " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(err);
        }
    }

    @PostMapping("/calculate-all/{period}")
    public ResponseEntity<?> calculateAllBonus(
            @PathVariable String period,
            @RequestBody BonusConfigRequest configRequest) {
        try {
            Map<String, Map<String, BonusResultItem>> result = bonusCalculationService.calculateBonusForAll(period, configRequest);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            Map<String, String> err = new HashMap<>();
            err.put("message", "Erreur : " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(err);
        }
    }
}
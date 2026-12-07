package com.cq.patenaire.service;

import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.dto.BonusResultItem;
import com.cq.patenaire.dto.BonusTargetConfig;
import com.cq.patenaire.dto.IndicatorResult;
import com.cq.patenaire.dto.SavedBonusConfigResponse;
import com.cq.patenaire.entity.BonusParameterSettings;
import com.cq.patenaire.entity.KpiReportData;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.repository.BonusParameterSettingsRepository;
import com.cq.patenaire.repository.MonthlyReportRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Service
public class BonusCalculationService {

    private static final String SETTINGS_ID = "DEFAULT";

    private final MonthlyReportRepository repository;
    private final BonusParameterSettingsRepository settingsRepository;

    public BonusCalculationService(MonthlyReportRepository repository) {
        this(repository, null);
    }

    @Autowired
    public BonusCalculationService(
            MonthlyReportRepository repository,
            BonusParameterSettingsRepository settingsRepository
    ) {
        this.repository = repository;
        this.settingsRepository = settingsRepository;
    }

    public SavedBonusConfigResponse getSavedConfig() {
        if (settingsRepository == null) {
            return new SavedBonusConfigResponse(false, null, Collections.emptyMap());
        }
        Optional<BonusParameterSettings> opt = settingsRepository.findById(SETTINGS_ID);
        if (opt.isPresent() && opt.get().getTargets() != null && !opt.get().getTargets().isEmpty()) {
            BonusParameterSettings entity = opt.get();
            return new SavedBonusConfigResponse(true, entity.getUpdatedAt(), entity.getTargets());
        }
        return new SavedBonusConfigResponse(false, null, Collections.emptyMap());
    }

    public SavedBonusConfigResponse saveConfig(BonusConfigRequest config) {
        if (settingsRepository == null) {
            throw new IllegalStateException("Repository des paramètres non initialisé.");
        }
        if (config == null || config.getTargets() == null || config.getTargets().isEmpty()) {
            throw new IllegalArgumentException("Les paramètres à enregistrer sont vides.");
        }
        String now = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
        BonusParameterSettings entity = settingsRepository.findById(SETTINGS_ID)
                .orElseGet(() -> new BonusParameterSettings(SETTINGS_ID, new HashMap<>(), now));
        entity.setTargets(new HashMap<>(config.getTargets()));
        entity.setUpdatedAt(now);
        settingsRepository.save(entity);
        return new SavedBonusConfigResponse(true, now, entity.getTargets());
    }

    public SavedBonusConfigResponse resetSavedConfig() {
        if (settingsRepository != null && settingsRepository.existsById(SETTINGS_ID)) {
            settingsRepository.deleteById(SETTINGS_ID);
        }
        return new SavedBonusConfigResponse(false, null, Collections.emptyMap());
    }

    public Map<String, BonusResultItem> calculateBonus(String periodId, BonusConfigRequest config) {
        MonthlyReport report = repository.findById(periodId)
                .orElseThrow(() -> new RuntimeException("Aucun rapport trouvé pour l'ID: " + periodId));
        return calculateBonusInternal(report, config);
    }

    public Map<String, Map<String, BonusResultItem>> calculateBonusForAll(String period, BonusConfigRequest config) {
        List<MonthlyReport> reports = repository.findByPeriod(period);
        Map<String, Map<String, BonusResultItem>> allResults = new HashMap<>();

        for (MonthlyReport report : reports) {
            String partner = (report.getPartenaire() == null || report.getPartenaire().isEmpty()) ? "GLOBAL" : report.getPartenaire();
            allResults.put(partner, calculateBonusInternal(report, config));
        }
        return allResults;
    }

    public Map<String, BonusResultItem> calculateBonusForReport(KpiReportData report, BonusConfigRequest config) {
        return calculateBonusInternal(report, config);
    }

    private Map<String, BonusResultItem> calculateBonusInternal(KpiReportData report, BonusConfigRequest config) {
        double totalDenumR1 = calculateTotalDenumR1(report);
        double totalDenumR2 = calculateTotalDenumR2(report);
        Map<String, BonusResultItem> results = new HashMap<>();

        if (config == null || config.getTargets() == null) {
            return results;
        }

        for (Map.Entry<String, BonusTargetConfig> entry : config.getTargets().entrySet()) {
            String indicatorId = entry.getKey();
            BonusTargetConfig target = entry.getValue();

            IndicatorResult stat = getIndicatorStat(report, indicatorId);
            if (stat == null) continue;

            // Si aucun volume (fichier non importé ou partenaire non concerné par cet indicateur), bonus = 0
            if (stat.getDenum() <= 0) {
                results.put(indicatorId, new BonusResultItem(indicatorId, 0.0, 0.0, 0.0));
                continue;
            }

            double resultat = stat.getResultat();
            double pdm = 0.0;

            boolean isR1R2 = indicatorId.startsWith("PLP") || indicatorId.startsWith("Construction") || indicatorId.startsWith("Hotline") || indicatorId.startsWith("RANG2");

            if (indicatorId.startsWith("RANG2")) {
                if (totalDenumR2 > 0) pdm = stat.getDenum() / totalDenumR2;
            } else if (isR1R2) {
                if (totalDenumR1 > 0) pdm = stat.getDenum() / totalDenumR1;
            }

            // Valeurs Brutes (REE, AUDIT) vs Pourcentages
            double divisor = (indicatorId.equals("REE") || indicatorId.equals("AUDIT")) ? 1.0 : 100.0;
            double tMin = target.getPointMin() / divisor; // G
            double tMax = target.getPointMax() / divisor; // H

            double bMin = target.getBonusMin() != null ? target.getBonusMin() / 100.0 : config.getBonusMin() / 100.0;
            double bMax = target.getBonusMax() != null ? target.getBonusMax() / 100.0 : config.getBonusMax() / 100.0;

            double bonus = 0.0;

            // Ratios intermédiaires
            double ratioNorm = (tMax != tMin) ? (resultat - tMin) / (tMax - tMin) : 0.0;
            double ratioInv  = (tMax != tMin) ? (tMin - resultat) / (tMin - tMax) : 0.0;

            // 1. RANG 1 & RANG 2 (Normale, AU CARRÉ, avec PDM)
            if (isR1R2) {
                if (resultat <= tMin) bonus = bMin * pdm;
                else if (resultat >= tMax) bonus = bMax * pdm;
                else bonus = ratioNorm * ratioNorm * bMax * pdm;
            }
            // 2. SATCLI (OK & NOK) (Normale, AU CARRÉ)
            else if (indicatorId.equals("SATCLI_OK") || indicatorId.equals("SATCLI_NOK")) {
                if (resultat <= tMin) bonus = bMin;
                else if (resultat >= tMax) bonus = bMax;
                else bonus = ratioNorm * ratioNorm * bMax;
            }
            // 3. TAUX DE PLAINTE (Inversée, AU CARRÉ)
            else if (indicatorId.equals("PLAINTE")) {
                if (resultat >= tMin) bonus = bMin;
                else if (resultat <= tMax) bonus = bMax;
                else bonus = ratioInv * ratioInv * bMax;
            }
            // 4. GEM NOK (Normale, AU CARRÉ)
            else if (indicatorId.equals("GEM_NOK")) {
                if (resultat <= tMin) bonus = bMin;
                else if (resultat >= tMax) bonus = bMax;
                else bonus = ratioNorm * ratioNorm * bMax;
            }
            // 5. TNH & CADRAGE (Inversée, AU CARRÉ)
            else if (indicatorId.equals("TNH") || indicatorId.equals("CADRAGE")) {
                if (resultat >= tMin) bonus = bMin;
                else if (resultat <= tMax) bonus = bMax;
                else bonus = ratioInv * ratioInv * bMax;
            }
            // 6. INCOHERENCE PTO (Inversée, LINÉAIRE)
            else if (indicatorId.equals("INCOHERENCE_PTO")) {
                if (resultat >= tMin) bonus = bMin;
                else if (resultat <= tMax) bonus = bMax;
                else bonus = ratioInv * bMax;
            }
            // 7. TOUS LES SAV (Linéaire standard selon sens tMin vs tMax)
            else if (indicatorId.startsWith("SAV_") || indicatorId.equals("AUDIT") || indicatorId.equals("REE")) {
                if (tMin < tMax) {
                    if (resultat <= tMin) bonus = bMin;
                    else if (resultat >= tMax) bonus = bMax;
                    else bonus = ratioNorm * bMax;
                } else {
                    if (resultat >= tMin) bonus = bMin;
                    else if (resultat <= tMax) bonus = bMax;
                    else bonus = ratioInv * bMax;
                }
            }

            results.put(indicatorId, new BonusResultItem(indicatorId, resultat, pdm, bonus));
        }

        return results;
    }

    private double calculateTotalDenumR1(KpiReportData report) {
        double sum = 0;
        if (report.getPerfRang1() != null) {
            for (Map<String, IndicatorResult> zones : report.getPerfRang1().values()) {
                for (IndicatorResult ind : zones.values()) sum += ind.getDenum();
            }
        }
        return sum;
    }

    private double calculateTotalDenumR2(KpiReportData report) {
        double sum = 0;
        if (report.getPerfRang2() != null) {
            for (IndicatorResult ind : report.getPerfRang2().values()) sum += ind.getDenum();
        }
        return sum;
    }

    private IndicatorResult getIndicatorStat(KpiReportData report, String indicatorId) {
        if (indicatorId.startsWith("RANG2")) {
            String zone = indicatorId.split("-")[1];
            return report.getPerfRang2() != null ? report.getPerfRang2().get(zone) : null;
        } else if (indicatorId.startsWith("PLP") || indicatorId.startsWith("Construction") || indicatorId.startsWith("Hotline")) {
            String[] parts = indicatorId.split("-");
            if (report.getPerfRang1() != null && report.getPerfRang1().containsKey(parts[0])) {
                return report.getPerfRang1().get(parts[0]).get(parts[1]);
            }
        } else {
            switch (indicatorId) {
                case "SATCLI_OK": return report.getSatcliOk();
                case "SATCLI_NOK": return report.getSatcliNok();
                case "PLAINTE": return report.getTauxPlainte();
                case "GEM_NOK": return report.getGemNok();
                case "TNH": return report.getTnh();
                case "CADRAGE": return report.getCadrage();
                case "INCOHERENCE_PTO": return report.getIncoherencePto();

                // SAV
                case "AUDIT": return report.getAudit();
                case "REE": return report.getRee();
                case "SAV_SATCLI": return report.getSavSatcli();
                case "SAV_SECURISATION": return report.getSavSecurisation();
                case "SAV_TNH": return report.getSavTnh();
                case "SAV_CCR": return report.getSavCcr();
                case "SAV_PERF": return report.getSavPerf();
            }
        }
        return null;
    }
}

package com.cq.patenaire.integration;

import com.cq.patenaire.dto.BonusConfigRequest;
import com.cq.patenaire.dto.BonusResultItem;
import com.cq.patenaire.dto.BonusTargetConfig;
import com.cq.patenaire.dto.IndicatorResult;
import com.cq.patenaire.dto.SavedBonusConfigResponse;
import com.cq.patenaire.dto.TechnicianSummaryDto;
import com.cq.patenaire.entity.KpiReportData;
import com.cq.patenaire.entity.MonthlyReport;
import com.cq.patenaire.integration.IndicatorCatalog.Definition;
import com.cq.patenaire.integration.IntegrationDtos.BalanceDto;
import com.cq.patenaire.integration.IntegrationDtos.CatalogEntryDto;
import com.cq.patenaire.integration.IntegrationDtos.ConfigMetaDto;
import com.cq.patenaire.integration.IntegrationDtos.IndicatorScoreDto;
import com.cq.patenaire.integration.IntegrationDtos.PartnerScorecardDto;
import com.cq.patenaire.integration.IntegrationDtos.PeriodScorecardsDto;
import com.cq.patenaire.integration.IntegrationDtos.TargetDto;
import com.cq.patenaire.integration.IntegrationDtos.TechnicianScoreDto;
import com.cq.patenaire.repository.MonthlyReportRepository;
import com.cq.patenaire.service.BonusCalculationService;
import com.cq.patenaire.service.ExcelExportService;
import com.cq.patenaire.service.PartnerKynExcelExportService;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Assemble, pour une période, la fiche complète de chaque partenaire :
 * 26 indicateurs (num, dénum, résultat, objectifs, bonus/malus) + soldes RACC, SAV et global.
 * Utilise exactement la même configuration que l'export Excel (défauts + paramètres enregistrés).
 */
@Service
public class IntegrationScorecardService {

    public static final String KIND_PARTNER = "PARTENAIRE";
    public static final String KIND_GLOBAL = "GLOBAL";
    public static final String KIND_UNKNOWN = "INCONNU";
    private static final double EPSILON = 1e-9;

    private final MonthlyReportRepository repository;
    private final BonusCalculationService bonusCalculationService;
    private final ExcelExportService excelExportService;
    private final PartnerKynExcelExportService partnerKynExcelExportService;

    public IntegrationScorecardService(
            MonthlyReportRepository repository,
            BonusCalculationService bonusCalculationService,
            ExcelExportService excelExportService,
            PartnerKynExcelExportService partnerKynExcelExportService
    ) {
        this.repository = repository;
        this.bonusCalculationService = bonusCalculationService;
        this.excelExportService = excelExportService;
        this.partnerKynExcelExportService = partnerKynExcelExportService;
    }

    public List<String> periods() {
        return repository.findDistinctPeriods();
    }

    public List<CatalogEntryDto> catalog() {
        BonusConfigRequest config = excelExportService.ensureConfig(null);
        return IndicatorCatalog.ALL.stream()
                .map(d -> new CatalogEntryDto(d.id(), d.domain().name(), d.group(), d.family(), d.zone(),
                        d.shortLabel(), d.label(), d.formula(), d.unit().name(), targetOf(config, d.id())))
                .toList();
    }

    public PeriodScorecardsDto scorecards(String period, String partnerFilter) {
        BonusConfigRequest config = excelExportService.ensureConfig(null);
        SavedBonusConfigResponse saved = bonusCalculationService.getSavedConfig();
        ConfigMetaDto meta = new ConfigMetaDto(saved != null && saved.isCustomized(), saved != null ? saved.getUpdatedAt() : null);

        PartnerScorecardDto global = null;
        List<PartnerScorecardDto> known = new ArrayList<>();
        List<PartnerScorecardDto> unknown = new ArrayList<>();
        for (MonthlyReport report : repository.findByPeriod(period)) {
            String name = report.getPartenaire() == null || report.getPartenaire().isBlank() ? KIND_GLOBAL : report.getPartenaire();
            String kind = KIND_GLOBAL.equalsIgnoreCase(name) ? KIND_GLOBAL : KIND_UNKNOWN.equalsIgnoreCase(name) ? KIND_UNKNOWN : KIND_PARTNER;
            PartnerScorecardDto card = buildCard(name, kind, null, report, config);
            switch (kind) {
                case KIND_GLOBAL -> global = card;
                case KIND_UNKNOWN -> unknown.add(card);
                default -> known.add(card);
            }
        }

        // Même ordre que l'export : solde net décroissant, puis volume RDV, puis nom.
        known.sort(Comparator.comparingDouble((PartnerScorecardDto c) -> -c.total().netPct())
                .thenComparingInt(c -> -c.rdvVolume())
                .thenComparing(PartnerScorecardDto::partenaire, String.CASE_INSENSITIVE_ORDER));

        List<PartnerScorecardDto> ordered = new ArrayList<>();
        for (int i = 0; i < known.size(); i++) ordered.add(withRank(known.get(i), i + 1));
        ordered.addAll(unknown);

        String wanted = normalize(partnerFilter);
        if (wanted != null) {
            ordered = ordered.stream().filter(c -> wanted.equals(normalize(c.partenaire()))).toList();
            global = null; // un partenaire ne reçoit que sa propre fiche
        }

        String generatedAt = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
        return new PeriodScorecardsDto(period, generatedAt, meta, known.size(), global, ordered);
    }

    public List<TechnicianScoreDto> technicians(String period, String partnerFilter) {
        Optional<String> partner = resolvePartnerName(period, partnerFilter);
        if (partner.isEmpty() || partnerKynExcelExportService == null) return List.of();
        List<TechnicianSummaryDto> rows = partnerKynExcelExportService.getPartnerTechnicians(period, partner.get(), null);
        return rows.stream()
                .map(t -> new TechnicianScoreDto(t.getKyn(), t.getNom(), t.getEtat(), t.isHasActivity(),
                        t.getRdvVolume(), t.getSavVolume(),
                        round(t.getBonusRacc() * 100), round(t.getBonusSav() * 100), round(t.getBonusTotal() * 100)))
                .sorted(Comparator.comparingDouble((TechnicianScoreDto t) -> -t.bonusTotalPct()).thenComparing(TechnicianScoreDto::kyn))
                .toList();
    }

    /** Export Excel : toute la période, ou un seul partenaire si {@code partnerFilter} est renseigné. */
    public ExportFile export(String period, String partnerFilter) throws IOException {
        String safePeriod = period.replaceAll("[^a-zA-Z0-9_-]", "_");
        if (normalize(partnerFilter) == null) {
            return new ExportFile("ContratQualite_Complet_" + safePeriod + ".xlsx", excelExportService.generatePeriodExport(period, null));
        }
        String partner = resolvePartnerName(period, partnerFilter)
                .orElseThrow(() -> new IllegalArgumentException("Aucune donnée pour ce partenaire sur la période " + period + "."));
        String safePartner = partner.replaceAll("[^a-zA-Z0-9_-]", "_");
        return new ExportFile("ContratQualite_" + safePartner + "_" + safePeriod + ".xlsx",
                excelExportService.generatePeriodExport(period, null, partner));
    }

    public record ExportFile(String filename, byte[] bytes) {}

    // ------------------------------------------------------------------

    private Optional<String> resolvePartnerName(String period, String partnerFilter) {
        String wanted = normalize(partnerFilter);
        if (wanted == null) return Optional.empty();
        return repository.findByPeriod(period).stream()
                .map(MonthlyReport::getPartenaire)
                .filter(p -> p != null && wanted.equals(normalize(p)))
                .findFirst();
    }

    private PartnerScorecardDto buildCard(String name, String kind, Integer rank, KpiReportData report, BonusConfigRequest config) {
        Map<String, BonusResultItem> bonuses = bonusCalculationService.calculateBonusForReport(report, config);
        List<IndicatorScoreDto> indicators = new ArrayList<>();
        for (Definition def : IndicatorCatalog.ALL) {
            indicators.add(score(def, report, bonuses.get(def.id()), targetOf(config, def.id())));
        }
        int rdvVolume = report.getTnh() != null ? report.getTnh().getDenum() : 0;
        int savVolume = report.getSavPerf() != null ? report.getSavPerf().getDenum() : 0;
        return new PartnerScorecardDto(name, kind, rank, rdvVolume, savVolume,
                balance(indicators, IndicatorCatalog.Domain.RACC),
                balance(indicators, IndicatorCatalog.Domain.SAV),
                balance(indicators, null),
                indicators);
    }

    private PartnerScorecardDto withRank(PartnerScorecardDto c, int rank) {
        return new PartnerScorecardDto(c.partenaire(), c.kind(), rank, c.rdvVolume(), c.savVolume(), c.racc(), c.sav(), c.total(), c.indicators());
    }

    private IndicatorScoreDto score(Definition def, KpiReportData report, BonusResultItem bonus, TargetDto target) {
        IndicatorResult stat = statOf(report, def.id());
        int num = stat != null ? stat.getNum() : 0;
        int denum = stat != null ? stat.getDenum() : 0;
        double resultat = stat != null ? stat.getResultat() : 0.0;
        boolean percent = def.unit() == IndicatorCatalog.Unit.PERCENT;
        double value = percent ? resultat * 100.0 : resultat;

        double span = target.pointMax() - target.pointMin();
        double progress = denum > 0 && Math.abs(span) > EPSILON ? clamp((value - target.pointMin()) / span) : 0.0;

        double rate = bonus != null ? bonus.getBonusCalcule() : 0.0;
        double pdm = bonus != null ? bonus.getPdm() : 0.0;
        String status = denum <= 0 ? "NO_DATA" : rate > EPSILON ? "BONUS" : rate < -EPSILON ? "MALUS" : "NEUTRE";

        return new IndicatorScoreDto(def.id(), def.domain().name(), def.group(), def.family(), def.zone(),
                def.shortLabel(), def.label(), def.formula(), def.unit().name(),
                target.pointMax() >= target.pointMin(),
                num, denum, resultat, round(value), round(pdm), target, round(progress),
                rate, round(rate * 100.0), status);
    }

    private BalanceDto balance(List<IndicatorScoreDto> indicators, IndicatorCatalog.Domain domain) {
        double bonus = 0, malus = 0;
        int bonusCount = 0, malusCount = 0, measured = 0;
        for (IndicatorScoreDto i : indicators) {
            if (domain != null && !domain.name().equals(i.domain())) continue;
            if (i.denum() > 0) measured++;
            if (i.bonusRate() > EPSILON) { bonus += i.bonusRate(); bonusCount++; }
            else if (i.bonusRate() < -EPSILON) { malus += i.bonusRate(); malusCount++; }
        }
        return new BalanceDto(round(bonus * 100), round(malus * 100), round((bonus + malus) * 100), bonusCount, malusCount, measured);
    }

    private TargetDto targetOf(BonusConfigRequest config, String id) {
        BonusTargetConfig t = config.getTargets() != null ? config.getTargets().get(id) : null;
        if (t == null) return new TargetDto(0, 0, config.getBonusMin(), config.getBonusMax());
        double bMin = t.getBonusMin() != null ? t.getBonusMin() : config.getBonusMin();
        double bMax = t.getBonusMax() != null ? t.getBonusMax() : config.getBonusMax();
        return new TargetDto(t.getPointMin(), t.getPointMax(), bMin, bMax);
    }

    private IndicatorResult statOf(KpiReportData report, String id) {
        if (report == null) return null;
        if (id.startsWith("RANG2-")) {
            return report.getPerfRang2() != null ? report.getPerfRang2().get(id.substring(6)) : null;
        }
        if (id.startsWith("PLP-") || id.startsWith("Hotline-") || id.startsWith("Construction-")) {
            String[] parts = id.split("-");
            Map<String, IndicatorResult> zones = report.getPerfRang1() != null ? report.getPerfRang1().get(parts[0]) : null;
            return zones != null ? zones.get(parts[1]) : null;
        }
        return switch (id) {
            case "SATCLI_OK" -> report.getSatcliOk();
            case "SATCLI_NOK" -> report.getSatcliNok();
            case "PLAINTE" -> report.getTauxPlainte();
            case "GEM_NOK" -> report.getGemNok();
            case "TNH" -> report.getTnh();
            case "CADRAGE" -> report.getCadrage();
            case "INCOHERENCE_PTO" -> report.getIncoherencePto();
            case "AUDIT" -> report.getAudit();
            case "REE" -> report.getRee();
            case "SAV_SATCLI" -> report.getSavSatcli();
            case "SAV_SECURISATION" -> report.getSavSecurisation();
            case "SAV_TNH" -> report.getSavTnh();
            case "SAV_CCR" -> report.getSavCcr();
            case "SAV_PERF" -> report.getSavPerf();
            default -> null;
        };
    }

    static String normalize(String value) {
        if (value == null) return null;
        String n = java.text.Normalizer.normalize(value, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replaceAll("[^A-Za-z0-9]", "")
                .toUpperCase(java.util.Locale.ROOT);
        return n.isEmpty() ? null : n;
    }

    private static double clamp(double v) {
        return Math.max(0.0, Math.min(1.0, v));
    }

    private static double round(double v) {
        return Math.round(v * 10000.0) / 10000.0;
    }
}

package com.cq.patenaire.integration;

import com.fasterxml.jackson.databind.PropertyNamingStrategies;
import com.fasterxml.jackson.databind.annotation.JsonNaming;

import java.util.List;

/**
 * Contrat JSON de l'API d'intégration (camelCase, indépendant de la stratégie snake_case globale).
 * Conventions : les valeurs d'affichage (value, pointMin, pointMax) sont en % pour les indicateurs
 * PERCENT et en valeur brute pour RAW ; les bonus sont exprimés en points de % (bonusPct = bonusRate × 100).
 */
public final class IntegrationDtos {

    private IntegrationDtos() {}

    @JsonNaming(PropertyNamingStrategies.LowerCamelCaseStrategy.class)
    public record TargetDto(double pointMin, double pointMax, double bonusMinPct, double bonusMaxPct) {}

    @JsonNaming(PropertyNamingStrategies.LowerCamelCaseStrategy.class)
    public record IndicatorScoreDto(
            String id,
            String domain,
            String group,
            String family,
            String zone,
            String shortLabel,
            String label,
            String formula,
            String unit,
            boolean higherIsBetter,
            int num,
            int denum,
            double resultat,
            double value,
            double pdm,
            TargetDto target,
            /** Position du résultat entre l'objectif min (0) et max (1), bornée. */
            double progress,
            double bonusRate,
            double bonusPct,
            /** BONUS, MALUS, NEUTRE ou NO_DATA (aucun volume). */
            String status
    ) {}

    @JsonNaming(PropertyNamingStrategies.LowerCamelCaseStrategy.class)
    public record BalanceDto(double bonusPct, double malusPct, double netPct, int bonusCount, int malusCount, int measuredCount) {}

    @JsonNaming(PropertyNamingStrategies.LowerCamelCaseStrategy.class)
    public record PartnerScorecardDto(
            String partenaire,
            String kind,
            Integer rank,
            int rdvVolume,
            int savVolume,
            BalanceDto racc,
            BalanceDto sav,
            BalanceDto total,
            List<IndicatorScoreDto> indicators
    ) {}

    @JsonNaming(PropertyNamingStrategies.LowerCamelCaseStrategy.class)
    public record ConfigMetaDto(boolean customized, String updatedAt) {}

    @JsonNaming(PropertyNamingStrategies.LowerCamelCaseStrategy.class)
    public record PeriodScorecardsDto(
            String period,
            String generatedAt,
            ConfigMetaDto config,
            int partnerCount,
            PartnerScorecardDto global,
            List<PartnerScorecardDto> partners
    ) {}

    @JsonNaming(PropertyNamingStrategies.LowerCamelCaseStrategy.class)
    public record TechnicianScoreDto(
            String kyn,
            String nom,
            String etat,
            boolean hasActivity,
            int rdvVolume,
            int savVolume,
            double bonusRaccPct,
            double bonusSavPct,
            double bonusTotalPct
    ) {}

    @JsonNaming(PropertyNamingStrategies.LowerCamelCaseStrategy.class)
    public record CatalogEntryDto(
            String id, String domain, String group, String family, String zone,
            String shortLabel, String label, String formula, String unit, TargetDto target
    ) {}
}

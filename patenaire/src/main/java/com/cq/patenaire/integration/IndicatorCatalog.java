package com.cq.patenaire.integration;

import java.util.List;

/**
 * Catalogue des 26 indicateurs du contrat qualité, dans l'ordre d'affichage.
 * Source unique pour l'API d'intégration (les libellés suivent l'export Excel).
 */
public final class IndicatorCatalog {

    public enum Domain { RACC, SAV }

    public enum Unit {
        /** Résultat stocké en ratio (0..1), objectifs saisis en % (0..100). */
        PERCENT,
        /** Résultat et objectifs en valeur brute (jours, 90e centile). */
        RAW
    }

    public record Definition(
            String id,
            Domain domain,
            String group,
            String family,
            String zone,
            String shortLabel,
            String label,
            String formula,
            Unit unit,
            boolean pdmWeighted
    ) {}

    private static Definition rang1(String id, String family, String zone, String shortLabel, String label) {
        return new Definition(id, Domain.RACC, "RANG_1", family, zone, shortLabel, label, "Carré × PDM", Unit.PERCENT, true);
    }

    public static final List<Definition> ALL = List.of(
            rang1("PLP-A", "PLP", "A", "PLP • Zone A", "Perf 1er RDV PLP"),
            rang1("PLP-B", "PLP", "B", "PLP • Zone B", "Perf 1er RDV PLP"),
            rang1("PLP-C", "PLP", "C", "PLP • Zone C", "Perf 1er RDV PLP"),
            rang1("Hotline-A", "Hotline", "A", "Hotline • Zone A", "Perf 1er RDV Hotline"),
            rang1("Hotline-B", "Hotline", "B", "Hotline • Zone B", "Perf 1er RDV Hotline"),
            rang1("Hotline-C", "Hotline", "C", "Hotline • Zone C", "Perf 1er RDV Hotline"),
            rang1("Construction-A", "Construction", "A", "Construction • Zone A", "Perf 1er RDV Construction"),
            rang1("Construction-B", "Construction", "B", "Construction • Zone B", "Perf 1er RDV Construction"),
            rang1("Construction-C", "Construction", "C", "Construction • Zone C", "Perf 1er RDV Construction"),
            new Definition("RANG2-A", Domain.RACC, "RANG_2", "Rang 2", "A", "Rang 2 • Zone A", "Perf Rang 2 et plus", "Carré × PDM", Unit.PERCENT, true),
            new Definition("RANG2-B", Domain.RACC, "RANG_2", "Rang 2", "B", "Rang 2 • Zone B", "Perf Rang 2 et plus", "Carré × PDM", Unit.PERCENT, true),
            new Definition("RANG2-C", Domain.RACC, "RANG_2", "Rang 2", "C", "Rang 2 • Zone C", "Perf Rang 2 et plus", "Carré × PDM", Unit.PERCENT, true),

            new Definition("SATCLI_OK", Domain.RACC, "QUALITE", null, null, "SATCLI (RDV OK)", "Satcli sur RDV OK", "Carré (normale)", Unit.PERCENT, false),
            new Definition("SATCLI_NOK", Domain.RACC, "QUALITE", null, null, "SATCLI (RDV NOK)", "Satcli sur RDV NOK", "Carré (normale)", Unit.PERCENT, false),
            new Definition("PLAINTE", Domain.RACC, "QUALITE", null, null, "Taux de plainte", "Taux de plainte", "Carré (inversée)", Unit.PERCENT, false),
            new Definition("GEM_NOK", Domain.RACC, "QUALITE", null, null, "Transf. GEM → TVC", "Transformation GEM en TVC", "Carré (normale)", Unit.PERCENT, false),
            new Definition("TNH", Domain.RACC, "QUALITE", null, null, "TNH RACC", "Taux de RDV non honorés", "Carré (inversée)", Unit.PERCENT, false),
            new Definition("CADRAGE", Domain.RACC, "QUALITE", null, null, "Cadrage photo", "Conformité du cadrage photo", "Carré (inversée)", Unit.PERCENT, false),
            new Definition("INCOHERENCE_PTO", Domain.RACC, "QUALITE", null, null, "Incohérence PTO", "Incohérence PTO", "Linéaire (inversée)", Unit.PERCENT, false),

            new Definition("SAV_PERF", Domain.SAV, "SAV", null, null, "SAV CR OK", "Taux de CR OK", "Linéaire (normale)", Unit.PERCENT, false),
            new Definition("SAV_SECURISATION", Domain.SAV, "SAV", null, null, "Sécurisation RDV", "Sécurisation de RDV", "Linéaire (inversée)", Unit.PERCENT, false),
            new Definition("AUDIT", Domain.SAV, "SAV", null, null, "Audit (90e cent.)", "Délai de traitement audit (90e centile)", "Linéaire (inversée)", Unit.RAW, false),
            new Definition("SAV_SATCLI", Domain.SAV, "SAV", null, null, "SATCLI SAV", "Clients très insatisfaits", "Linéaire (inversée)", Unit.PERCENT, false),
            new Definition("SAV_CCR", Domain.SAV, "SAV", null, null, "Conformité CR", "Conformité des CR SAV", "Linéaire (inversée)", Unit.PERCENT, false),
            new Definition("REE", Domain.SAV, "SAV", null, null, "REE (90e cent.)", "Délai des remises en état (90e centile)", "Linéaire (inversée)", Unit.RAW, false),
            new Definition("SAV_TNH", Domain.SAV, "SAV", null, null, "TNH SAV", "Taux de RDV non honorés SAV", "Linéaire (inversée)", Unit.PERCENT, false)
    );

    private IndicatorCatalog() {}
}

package com.cq.patenaire.dto;

import com.cq.patenaire.entity.TechnicianMonthlyReport;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class TechnicianSummaryDto {

    @JsonProperty("kyn")
    private String kyn;

    @JsonProperty("partenaire")
    private String partenaire;

    @JsonProperty("nom")
    private String nom;

    @JsonProperty("etat")
    private String etat;

    @JsonProperty("rdvVolume")
    private int rdvVolume;

    @JsonProperty("savVolume")
    private int savVolume;

    @JsonProperty("bonusRacc")
    private double bonusRacc;

    @JsonProperty("bonusSav")
    private double bonusSav;

    @JsonProperty("bonusTotal")
    private double bonusTotal;

    @JsonProperty("hasActivity")
    private boolean hasActivity;

    @JsonProperty("bonuses")
    private Map<String, BonusResultItem> bonuses;

    @JsonProperty("report")
    private TechnicianMonthlyReport report;
}

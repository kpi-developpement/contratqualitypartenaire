package com.cq.patenaire.entity;

import com.cq.patenaire.dto.IndicatorResult;
import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.HashMap;
import java.util.Map;

@Data
@Entity
@Table(
        name = "technician_monthly_reports",
        indexes = {
                @Index(name = "idx_tech_monthly_period", columnList = "period"),
                @Index(name = "idx_tech_monthly_period_partner", columnList = "period, partenaire")
        }
)
public class TechnicianMonthlyReport implements KpiReportData {

    @Id
    private String id; // Format: "2026-11_KYN5577"

    private String period;
    private String partenaire;
    private String kyn;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, Map<String, IndicatorResult>> perfRang1 = new HashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, IndicatorResult> perfRang2 = new HashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult tnh;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult satcliOk;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult satcliNok;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult tauxPlainte;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult incoherencePto;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult cadrage;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult gemNok;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult audit;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult ree;

    // ================= SAV =================
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savSatcli;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savSecurisation;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savTnh;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savCcr;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private IndicatorResult savPerf;

    public TechnicianMonthlyReport() {}

    public TechnicianMonthlyReport(String period, String partenaire, String kyn) {
        this.id = period + "_" + kyn;
        this.period = period;
        this.partenaire = partenaire;
        this.kyn = kyn;
        initDefaults();
    }

    @Override
    public void initDefaults() {
        String[] activities = {"PLP", "Construction", "Hotline"};
        String[] zones = {"A", "B", "C"};

        for (String activity : activities) {
            Map<String, IndicatorResult> zoneMap = new HashMap<>();
            for (String zone : zones) zoneMap.put(zone, new IndicatorResult(0, 0, 0.0));
            perfRang1.put(activity, zoneMap);
        }

        for (String zone : zones) perfRang2.put(zone, new IndicatorResult(0, 0, 0.0));

        this.tnh = new IndicatorResult(0, 0, 0.0);
        this.satcliOk = new IndicatorResult(0, 0, 0.0);
        this.satcliNok = new IndicatorResult(0, 0, 0.0);
        this.tauxPlainte = new IndicatorResult(0, 0, 0.0);
        this.incoherencePto = new IndicatorResult(0, 0, 0.0);
        this.cadrage = new IndicatorResult(0, 0, 0.0);
        this.gemNok = new IndicatorResult(0, 0, 0.0);
        this.audit = new IndicatorResult(0, 0, 0.0);
        this.ree = new IndicatorResult(0, 0, 0.0);

        this.savSatcli = new IndicatorResult(0, 0, 0.0);
        this.savSecurisation = new IndicatorResult(0, 0, 0.0);
        this.savTnh = new IndicatorResult(0, 0, 0.0);
        this.savCcr = new IndicatorResult(0, 0, 0.0);
        this.savPerf = new IndicatorResult(0, 0, 0.0);
    }
}

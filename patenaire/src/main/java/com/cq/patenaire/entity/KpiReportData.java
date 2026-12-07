package com.cq.patenaire.entity;

import com.cq.patenaire.dto.IndicatorResult;

import java.util.Map;

/**
 * Common metric holder implemented by both partner-level {@link MonthlyReport}
 * and technician-level {@link TechnicianMonthlyReport}.
 */
public interface KpiReportData {

    Map<String, Map<String, IndicatorResult>> getPerfRang1();
    void setPerfRang1(Map<String, Map<String, IndicatorResult>> perfRang1);

    Map<String, IndicatorResult> getPerfRang2();
    void setPerfRang2(Map<String, IndicatorResult> perfRang2);

    IndicatorResult getTnh();
    void setTnh(IndicatorResult tnh);

    IndicatorResult getSatcliOk();
    void setSatcliOk(IndicatorResult satcliOk);

    IndicatorResult getSatcliNok();
    void setSatcliNok(IndicatorResult satcliNok);

    IndicatorResult getTauxPlainte();
    void setTauxPlainte(IndicatorResult tauxPlainte);

    IndicatorResult getIncoherencePto();
    void setIncoherencePto(IndicatorResult incoherencePto);

    IndicatorResult getCadrage();
    void setCadrage(IndicatorResult cadrage);

    IndicatorResult getGemNok();
    void setGemNok(IndicatorResult gemNok);

    IndicatorResult getAudit();
    void setAudit(IndicatorResult audit);

    IndicatorResult getRee();
    void setRee(IndicatorResult ree);

    IndicatorResult getSavSatcli();
    void setSavSatcli(IndicatorResult savSatcli);

    IndicatorResult getSavSecurisation();
    void setSavSecurisation(IndicatorResult savSecurisation);

    IndicatorResult getSavTnh();
    void setSavTnh(IndicatorResult savTnh);

    IndicatorResult getSavCcr();
    void setSavCcr(IndicatorResult savCcr);

    IndicatorResult getSavPerf();
    void setSavPerf(IndicatorResult savPerf);

    void initDefaults();
}

package com.cq.patenaire.entity;

import com.cq.patenaire.dto.BonusTargetConfig;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.HashMap;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "bonus_parameter_settings")
public class BonusParameterSettings {

    @Id
    @JsonProperty("id")
    private String id = "DEFAULT";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    @JsonProperty("targets")
    private Map<String, BonusTargetConfig> targets = new HashMap<>();

    @JsonProperty("updatedAt")
    private String updatedAt;
}

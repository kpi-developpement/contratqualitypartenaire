package com.cq.patenaire.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SavedBonusConfigResponse {

    @JsonProperty("customized")
    private boolean customized;

    @JsonProperty("updatedAt")
    private String updatedAt;

    @JsonProperty("targets")
    private Map<String, BonusTargetConfig> targets;
}

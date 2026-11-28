package com.cq.patenaire.repository;

import com.cq.patenaire.entity.BonusParameterSettings;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface BonusParameterSettingsRepository extends JpaRepository<BonusParameterSettings, String> {
}

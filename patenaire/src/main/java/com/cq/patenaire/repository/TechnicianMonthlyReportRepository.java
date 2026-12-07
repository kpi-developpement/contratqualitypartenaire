package com.cq.patenaire.repository;

import com.cq.patenaire.entity.TechnicianMonthlyReport;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TechnicianMonthlyReportRepository extends JpaRepository<TechnicianMonthlyReport, String> {
    List<TechnicianMonthlyReport> findByPeriod(String period);
    long countByPeriod(String period);
}

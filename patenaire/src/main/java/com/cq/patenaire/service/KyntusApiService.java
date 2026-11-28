package com.cq.patenaire.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
public class KyntusApiService {

    private static final String API_URL = "https://kyntus.fr/loadListeTICCQ.php";
    private static final long CACHE_TTL_MS = 10 * 60 * 1000L; // 10 minutes

    private final ObjectMapper objectMapper = new ObjectMapper();
    private volatile Map<String, String> cachedPartners = Collections.emptyMap();
    private volatile long lastFetchTimestamp = 0L;

    public Map<String, String> getAllPartners() {
        long now = System.currentTimeMillis();
        if (!cachedPartners.isEmpty() && (now - lastFetchTimestamp) < CACHE_TTL_MS) {
            return cachedPartners;
        }

        synchronized (this) {
            now = System.currentTimeMillis();
            if (!cachedPartners.isEmpty() && (now - lastFetchTimestamp) < CACHE_TTL_MS) {
                return cachedPartners;
            }

            Map<String, String> map = new HashMap<>();
            Map<String, Boolean> activeFlags = new HashMap<>();

            try {
                SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
                factory.setConnectTimeout(6000);
                factory.setReadTimeout(15000);
                RestTemplate restTemplate = new RestTemplate(factory);

                byte[] rawBytes = restTemplate.getForObject(API_URL, byte[].class);
                if (rawBytes != null && rawBytes.length > 0) {
                    String json = new String(rawBytes, StandardCharsets.UTF_8)
                            .replace("\uFEFF", "")
                            .trim();

                    List<Map<String, Object>> response = objectMapper.readValue(
                            json,
                            new TypeReference<List<Map<String, Object>>>() {}
                    );

                    if (response != null) {
                        for (Map<String, Object> item : response) {
                            Object kynObj = item.get("ID_TECNOW");
                            Object entObj = item.get("ENTREPRISE");
                            Object etatObj = item.get("ETAT");

                            String kyn = kynObj != null ? String.valueOf(kynObj).trim().toUpperCase() : "";
                            String entreprise = entObj != null ? String.valueOf(entObj).trim() : "";
                            boolean isActif = etatObj != null && "ACTIF".equalsIgnoreCase(String.valueOf(etatObj).trim());

                            if (!kyn.isEmpty() && !entreprise.isEmpty()) {
                                Boolean alreadyActive = activeFlags.get(kyn);
                                // On garde tous les états, mais un profil ACTIF prime sur un ancien profil INACTIF du même KYN
                                if (alreadyActive == null || !alreadyActive || isActif) {
                                    map.put(kyn, entreprise);
                                    activeFlags.put(kyn, isActif);
                                }
                            }
                        }
                    }
                }
                if (!map.isEmpty()) {
                    cachedPartners = Collections.unmodifiableMap(map);
                    lastFetchTimestamp = System.currentTimeMillis();
                }
                log.info("Référentiel Kyntus chargé : {} techniciens associés à une entreprise.", map.size());
            } catch (Exception e) {
                log.error("Erreur API Kyntus: {}", e.getMessage());
                if (!cachedPartners.isEmpty()) {
                    return cachedPartners;
                }
            }
            return map;
        }
    }
}

package com.cq.patenaire.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.util.*;

@Slf4j
@Service
public class KyntusApiService {

    private static final String API_URL = "https://kyntus.fr/loadListeTICCQ.php";
    private static final long CACHE_TTL_MS = 10 * 60 * 1000L; // 10 minutes

    public record KynTechProfile(
            String kyn,
            String entreprise,
            String nomComplet,
            String etat
    ) {}

    private final ObjectMapper objectMapper = new ObjectMapper();
    private volatile Map<String, String> cachedPartners = Collections.emptyMap();
    private volatile Map<String, KynTechProfile> cachedProfiles = Collections.emptyMap();
    private volatile Map<String, List<KynTechProfile>> cachedByPartner = Collections.emptyMap();
    private volatile long lastFetchTimestamp = 0L;

    public Map<String, String> getAllPartners() {
        ensureCacheLoaded();
        return cachedPartners;
    }

    public Map<String, KynTechProfile> getAllTechProfiles() {
        ensureCacheLoaded();
        return cachedProfiles;
    }

    public Map<String, List<KynTechProfile>> getTechProfilesByPartner() {
        ensureCacheLoaded();
        return cachedByPartner;
    }

    private void ensureCacheLoaded() {
        long now = System.currentTimeMillis();
        if (!cachedPartners.isEmpty() && (now - lastFetchTimestamp) < CACHE_TTL_MS) {
            return;
        }

        synchronized (this) {
            now = System.currentTimeMillis();
            if (!cachedPartners.isEmpty() && (now - lastFetchTimestamp) < CACHE_TTL_MS) {
                return;
            }

            Map<String, String> partnerMap = new HashMap<>();
            Map<String, KynTechProfile> profileMap = new HashMap<>();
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
                            String kyn = getFieldIgnoreCase(item, "ID_TECNOW", "KYN", "ID_TECH").toUpperCase();
                            String entreprise = getFieldIgnoreCase(item, "ENTREPRISE", "PARTENAIRE", "SOCIETE");
                            String etatRaw = getFieldIgnoreCase(item, "ETAT", "STATUT");
                            String nomComplet = extractFullName(item);

                            boolean isActif = "ACTIF".equalsIgnoreCase(etatRaw);
                            String normalizedEtat = etatRaw.isEmpty()
                                    ? "Non renseigné"
                                    : (isActif ? "Actif" : ("INACTIF".equalsIgnoreCase(etatRaw) ? "Inactif" : etatRaw));

                            if (!kyn.isEmpty() && !entreprise.isEmpty()) {
                                Boolean alreadyActive = activeFlags.get(kyn);
                                // Un profil ACTIF prime sur un ancien profil INACTIF du même KYN
                                if (alreadyActive == null || !alreadyActive || isActif) {
                                    partnerMap.put(kyn, entreprise);
                                    profileMap.put(kyn, new KynTechProfile(kyn, entreprise, nomComplet, normalizedEtat));
                                    activeFlags.put(kyn, isActif);
                                }
                            }
                        }
                    }
                }

                if (!partnerMap.isEmpty()) {
                    Map<String, List<KynTechProfile>> byPartner = new HashMap<>();
                    for (KynTechProfile prof : profileMap.values()) {
                        byPartner.computeIfAbsent(prof.entreprise(), k -> new ArrayList<>()).add(prof);
                    }
                    for (List<KynTechProfile> list : byPartner.values()) {
                        list.sort(Comparator.comparing(KynTechProfile::kyn, String.CASE_INSENSITIVE_ORDER));
                    }

                    cachedPartners = Collections.unmodifiableMap(partnerMap);
                    cachedProfiles = Collections.unmodifiableMap(profileMap);
                    cachedByPartner = Collections.unmodifiableMap(byPartner);
                    lastFetchTimestamp = System.currentTimeMillis();
                }
                log.info("Référentiel Kyntus chargé : {} techniciens associés à {} entreprises.",
                        profileMap.size(), cachedByPartner.size());
            } catch (Exception e) {
                log.error("Erreur API Kyntus: {}", e.getMessage());
            }
        }
    }

    private String extractFullName(Map<String, Object> item) {
        String combined = getFieldIgnoreCase(
                item,
                "NOM_COMPLET", "NOM_PRENOM", "TECHNICIEN", "NOM_TECHNICIEN", "FULL_NAME", "INTERVENANT"
        );
        if (!combined.isEmpty()) return combined;

        String nom = getFieldIgnoreCase(item, "NOM", "NOM_TECH", "LAST_NAME", "LASTNAME");
        String prenom = getFieldIgnoreCase(item, "PRENOM", "PRENOM_TECH", "FIRST_NAME", "FIRSTNAME");
        if (!nom.isEmpty() && !prenom.isEmpty()) {
            return (nom + " " + prenom).trim();
        }
        return !nom.isEmpty() ? nom : prenom;
    }

    private String getFieldIgnoreCase(Map<String, Object> item, String... candidateKeys) {
        if (item == null || item.isEmpty()) return "";
        for (String key : candidateKeys) {
            Object direct = item.get(key);
            if (direct != null) {
                String s = String.valueOf(direct).trim();
                if (!s.isEmpty() && !"null".equalsIgnoreCase(s)) return s;
            }
        }
        for (Map.Entry<String, Object> entry : item.entrySet()) {
            if (entry.getKey() == null || entry.getValue() == null) continue;
            String k = entry.getKey().trim();
            for (String candidate : candidateKeys) {
                if (k.equalsIgnoreCase(candidate)) {
                    String s = String.valueOf(entry.getValue()).trim();
                    if (!s.isEmpty() && !"null".equalsIgnoreCase(s)) return s;
                }
            }
        }
        return "";
    }
}

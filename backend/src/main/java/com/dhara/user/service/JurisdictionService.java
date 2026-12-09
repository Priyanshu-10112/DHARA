package com.dhara.user.service;

import com.dhara.common.exception.ResourceNotFoundException;
import com.dhara.user.dto.JurisdictionResponse;
import com.dhara.user.repository.JurisdictionRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class JurisdictionService {
    private final JurisdictionRepository jurisdictions;

    public JurisdictionService(JurisdictionRepository jurisdictions) {
        this.jurisdictions = jurisdictions;
    }

    public List<JurisdictionResponse> list() {
        return jurisdictions.findAllByOrderById().stream().map(JurisdictionResponse::from).toList();
    }

    public JurisdictionResponse find(long id) {
        return jurisdictions.findById(id)
                .map(JurisdictionResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction not found."));
    }
}

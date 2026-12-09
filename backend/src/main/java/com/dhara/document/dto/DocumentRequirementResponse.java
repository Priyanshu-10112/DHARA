package com.dhara.document.dto;

public record DocumentRequirementResponse(String stageCode, String evidenceStageCode, String documentTypeCode,
                                          String displayName, boolean mandatory, boolean verificationRequired,
                                          State state) {
    public enum State { MISSING, PENDING_VERIFICATION, REJECTED, FILE_MISSING, SATISFIED }
}

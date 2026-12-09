export const CORRIDOR_ID = 'MP-IND-UJJ-001';
export const LEGACY_CORRIDOR_ID = 'DEMO_IND_UJJAIN_001';

// Preserve the existing parcel geometry and award allocations across ID changes.
export const dataSeedId = id => id === CORRIDOR_ID ? LEGACY_CORRIDOR_ID : id;

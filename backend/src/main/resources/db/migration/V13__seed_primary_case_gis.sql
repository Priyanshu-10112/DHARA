SET LOCAL search_path TO dhara, public;

INSERT INTO dhara.jurisdictions(name,code,type,parent_id)
SELECT 'Narmada Vihar West (Demo)','MP-IND-DEPALPUR-GIS-DEMO','VILLAGE',id
FROM dhara.jurisdictions WHERE code='MP-IND-DEPALPUR';

-- Start from a metric grid centred in the Depalpur area. Transform the fictional geometry to WGS84.
WITH origin AS (
    SELECT ST_Transform(ST_SetSRID(ST_MakePoint(75.56,22.85),4326),32643) AS point
), positions AS (
    SELECT (row_number() OVER (ORDER BY row_no,col_no))::int AS serial, col_no,row_no,ST_X(point) AS x,ST_Y(point) AS y
    FROM origin CROSS JOIN generate_series(-1,12) AS col_no CROSS JOIN generate_series(-1,4) AS row_no
), parcels AS (
    SELECT serial, col_no, row_no, ST_Multi(ST_Transform(ST_MakeEnvelope(
        x+110*col_no-35,y+260*row_no-20,x+110*(col_no+1)-35,y+260*(row_no+1)-20,32643),4326)) AS shape
    FROM positions
)
INSERT INTO dhara.land_parcels(jurisdiction_id,khasra_number,ulpin,village_name,tehsil_name,district_name,state_name,
    land_use_type,recorded_area_hectares,calculated_area_m2,geometry,source_type)
SELECT j.id, (100+serial)||'/1', 'DEMO-MP-DEP-'||lpad(serial::text,4,'0'), j.name,'Depalpur','Indore','Madhya Pradesh',
    CASE WHEN serial%11=0 THEN 'GOVERNMENT' WHEN serial%7=0 THEN 'RESIDENTIAL' ELSE 'AGRICULTURAL' END,
    2.86,ST_Area(shape::geography),shape,'DEMO_SEED'
FROM parcels CROSS JOIN dhara.jurisdictions j WHERE j.code='MP-IND-DEPALPUR-GIS-DEMO'
ORDER BY serial;

INSERT INTO dhara.land_owners(full_name,village_name,owner_type) VALUES
    ('Meera Solanki','Narmada Vihar West (Demo)','INDIVIDUAL'),
    ('Harish Parmar','Narmada Vihar West (Demo)','INDIVIDUAL'),
    ('Savitri Pawar','Narmada Vihar West (Demo)','INDIVIDUAL'),
    ('Vijay Rathore','Narmada Vihar West (Demo)','INDIVIDUAL'),
    ('Nirmala Chouhan','Narmada Vihar West (Demo)','INDIVIDUAL'),
    ('Depalpur Public Land Office (Demo)','Narmada Vihar West (Demo)','GOVERNMENT');

INSERT INTO dhara.parcel_ownerships(parcel_id,land_owner_id,ownership_share,ownership_type)
SELECT p.id,o.id,CASE WHEN p.land_use_type<>'GOVERNMENT' AND p.id%6=0 THEN 60 ELSE 100 END,
       CASE WHEN p.land_use_type='GOVERNMENT' THEN 'GOVERNMENT' WHEN p.id%6=0 THEN 'JOINT' ELSE 'SOLE' END
FROM dhara.land_parcels p JOIN dhara.land_owners o ON o.full_name = CASE
    WHEN p.land_use_type='GOVERNMENT' THEN 'Depalpur Public Land Office (Demo)'
    ELSE (ARRAY['Meera Solanki','Harish Parmar','Savitri Pawar','Vijay Rathore'])[(p.id%4+1)::int] END
WHERE p.source_type='DEMO_SEED';

INSERT INTO dhara.parcel_ownerships(parcel_id,land_owner_id,ownership_share,ownership_type)
SELECT p.id,o.id,40,'JOINT'
FROM dhara.land_parcels p CROSS JOIN dhara.land_owners o
WHERE p.source_type='DEMO_SEED' AND p.land_use_type<>'GOVERNMENT' AND p.id%6=0 AND o.full_name='Nirmala Chouhan';

WITH origin AS (
    SELECT ST_Transform(ST_SetSRID(ST_MakePoint(75.56,22.85),4326),32643) AS point
), boundary AS (
    SELECT ST_Multi(ST_Transform(ST_MakeEnvelope(ST_X(point),ST_Y(point),ST_X(point)+1250,ST_Y(point)+1000,32643),4326)) AS shape
    FROM origin
)
INSERT INTO dhara.acquisition_boundaries(application_id,name,geometry,calculated_area_m2,source_type,created_by,version)
SELECT a.id,'Depalpur demonstration acquisition corridor',b.shape,ST_Area(b.shape::geography),'DEMO_SEED',a.applicant_id,1
FROM dhara.applications a CROSS JOIN boundary b WHERE a.case_number='DHARA-MP-2026-000001';

SELECT dhara.calculate_affected_parcels(b.id)
FROM dhara.acquisition_boundaries b JOIN dhara.applications a ON a.id=b.application_id
WHERE a.case_number='DHARA-MP-2026-000001' AND b.source_type='DEMO_SEED';

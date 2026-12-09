INSERT INTO dhara.valuation_rates(jurisdiction_id,land_use_type,rate_per_hectare,effective_from,source_description)
SELECT j.id,r.land_use,r.rate,DATE '2026-01-01','Synthetic DHARA demonstration rate for Madhya Pradesh'
FROM dhara.jurisdictions j CROSS JOIN (VALUES
    ('AGRICULTURAL',1800000),('RESIDENTIAL',3800000),('GOVERNMENT',900000),('OTHER',2200000)
) r(land_use,rate) WHERE j.code='MP';
INSERT INTO dhara.compensation_rules(rule_code,rule_version,description,multiplier,solatium_percent,solatium_base,
    additional_percent,additional_base,allocation_rule,effective_from) VALUES
 ('DEMO_RURAL',1,'Synthetic valuation rule for rural training scenarios.',1.5000,100,'ADJUSTED_WITH_ASSETS',12,'BASE_LAND',
  'OWNERSHIP_SHARE',DATE '2026-01-01'),
 ('DEMO_STANDARD',1,'Alternative synthetic valuation rule for comparative training.',1.0000,50,'ADJUSTED_LAND',8,'ADJUSTED_LAND',
  'EQUAL_SHARE',DATE '2026-01-01');
INSERT INTO dhara.rehabilitation_schemes(code,name,benefit_type,default_amount,default_quantity) VALUES
 ('HOUSING_ASSISTANCE','Housing assistance','MONETARY',180000,NULL),
 ('RELOCATION_ASSISTANCE','Relocation assistance','MONETARY',40000,NULL),
 ('TRANSPORTATION_ASSISTANCE','Transportation assistance','SERVICE',NULL,2),
 ('SUBSISTENCE_ALLOWANCE','Subsistence allowance','MONETARY',36000,NULL),
 ('LIVELIHOOD_ASSISTANCE','Livelihood assistance','MONETARY',60000,NULL),
 ('EMPLOYMENT_ASSISTANCE','Employment orientation','SERVICE',NULL,2),
 ('ANNUITY_ASSISTANCE','Annuity assistance example','MONETARY',24000,NULL),
 ('RESETTLEMENT_SITE_ALLOCATION','Resettlement site allocation','IN_KIND',NULL,1),
 ('OTHER_REHABILITATION_BENEFIT','Other rehabilitation support','NON_MONETARY',NULL,1);

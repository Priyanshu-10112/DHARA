-- Keep extension objects in public alongside image-provisioned PostGIS.
SET LOCAL search_path TO public;

CREATE EXTENSION IF NOT EXISTS postgis;

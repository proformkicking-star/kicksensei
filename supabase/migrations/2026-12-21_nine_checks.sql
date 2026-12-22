-- Coach Mike's 9 technique checks (analysis_version 3).
-- Already run in the Supabase SQL Editor on 2026-12-21.
-- analysis_version, attribute_scores, top_fix_attribute and camera_angles come from 2026-12-14_ten_attributes.sql.
alter table kicks add column if not exists tee_height_in numeric;
alter table profiles add column if not exists leg_length_in numeric;
alter table profiles add column if not exists kicking_foot text;

-- ADD-ONLY. Adds three new, empty columns to kick_frame_analyses. Nothing existing is changed or removed.
--
-- phase_name and thumbnail_data_url: the app already tries to save these with each frame, but the
-- columns were never created, so every frame save failed and My Kicks' "Frame Analysis" never showed.
-- pose: AI Vision's body points for the frame (about 0.5 KB), so the lines also show later in My Kicks.
alter table kick_frame_analyses add column if not exists phase_name text;
alter table kick_frame_analyses add column if not exists thumbnail_data_url text;
alter table kick_frame_analyses add column if not exists pose jsonb;

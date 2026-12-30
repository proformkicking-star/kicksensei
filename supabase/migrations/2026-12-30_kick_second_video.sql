-- Two-clip kicks: save the second clip too. ADD-ONLY: three new empty columns, nothing else changes.
-- video_url_2   = link to the second clip (the Back clip when the main video is Side)
-- video_view    = which view the main video (video_url) is: 'side' or 'back'
-- video_2_view  = which view the second video (video_url_2) is
alter table kicks add column if not exists video_url_2 text;
alter table kicks add column if not exists video_view text;
alter table kicks add column if not exists video_2_view text;

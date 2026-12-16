\set VERBOSITY terse
set role authenticated;
select set_config('request.jwt.claim.sub','55555555-5555-5555-5555-555555555555',false) \g /dev/null
\echo M1 user uploads file to own folder (ok)
insert into storage.objects(bucket_id,name) values ('media','55555555-5555-5555-5555-555555555555/a.jpg');
\echo M2 user uploads into another users folder (expect RLS error)
insert into storage.objects(bucket_id,name) values ('media','22222222-2222-2222-2222-222222222222/a.jpg');
\echo M3 user posts photo (ok, should be pending)
insert into media_posts(water_id,kind,storage_path,caption) values ('kaw-lake','photo','55555555-5555-5555-5555-555555555555/a.jpg','Nice crappie');
\echo M4 user posts photo pointing at another users file (expect error)
insert into media_posts(water_id,kind,storage_path) values ('kaw-lake','meme','22222222-2222-2222-2222-222222222222/a.jpg');
\echo M5 bad video host (expect check error)
insert into media_posts(water_id,kind,video_url) values ('kaw-lake','video_link','https://evil.example/v');
\echo M6 user tries to set status visible on insert (expect permission denied)
insert into media_posts(water_id,kind,video_url,status) values ('kaw-lake','video_link','https://youtu.be/abc','visible');
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false) \g /dev/null
\echo M7 certified posts video link (ok, visible)
insert into media_posts(water_id,kind,video_url,caption) values ('lake-texoma','video_link','https://www.youtube.com/watch?v=abc','Striper run');
set role anon; select set_config('request.jwt.claim.sub','',false) \g /dev/null
select 'M8 anon media_public (expect 1: texoma only)', count(*), string_agg(water_id, ',') from media_public;
select 'M9 best_spots_community', water_id, catch_reports, posts, score from best_spots_community;
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false) \g /dev/null
update media_posts set status='visible' where kind='photo';
set role anon; select set_config('request.jwt.claim.sub','',false) \g /dev/null
select 'M10 after admin approve (expect 2)', count(*) from media_public;
set role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-4444-444444444444',false) \g /dev/null
\echo M11 banned user 4 uploads (expect RLS error)
insert into storage.objects(bucket_id,name) values ('media','44444444-4444-4444-4444-444444444444/x.jpg');
reset role;
select 'M12 bucket', id, public, file_size_limit from storage.buckets;

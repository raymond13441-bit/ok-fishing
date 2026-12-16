\set ON_ERROR_STOP 0
\set VERBOSITY terse
insert into auth.users values ('11111111-1111-1111-1111-111111111111','u@x'),('22222222-2222-2222-2222-222222222222','c@x'),('33333333-3333-3333-3333-333333333333','a@x'),('44444444-4444-4444-4444-444444444444','d@x'),('55555555-5555-5555-5555-555555555555','e@x');
update profiles set role='certified' where id='22222222-2222-2222-2222-222222222222';
update profiles set role='admin' where id='33333333-3333-3333-3333-333333333333';
select 'T1 profiles auto-created', count(*) from profiles;

set role anon; select set_config('request.jwt.claim.sub','',false);
\echo T2 anon insert comment (expect error)
insert into comments(water_id, body) values ('kaw-lake','hi there');

set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
\echo T3 user comment + catch (expect ok)
insert into comments(water_id, body) values ('kaw-lake','Good crappie near the dam');
insert into catch_reports(water_id, species, caught_on, bait) values ('kaw-lake','crappie', current_date - 2, 'jig');
\echo T4 user tries to make self admin (expect permission denied)
update profiles set role='admin' where id=auth.uid();
\echo T5 user renames self (expect UPDATE 1)
update profiles set display_name='Ray T' where id=auth.uid();
\echo T6 user submits spot (expect RLS error, not certified)
insert into spot_submissions(name,county,lat,lng,access_type,source_url,public_attested) values ('X Pond','Garfield',36.4,-97.9,'public','https://example.org',true);
\echo T7 user requests certification (expect ok) then second within hour (expect rate limit)
insert into certification_requests(reason) values ('I fish Enid ponds weekly and know public access');
insert into certification_requests(reason) values ('I fish Enid ponds weekly and know public access');
\echo T8 user tries GPS-like catch date 90 days old (expect check error)
insert into catch_reports(water_id, species, caught_on) values ('kaw-lake','crappie', current_date - 90);

select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
\echo T9 certified submits spot (expect ok); bad lat (expect check error); no attest (expect error)
insert into spot_submissions(name,county,lat,lng,access_type,source_url,public_attested) values ('Meadowlake Park','Garfield',36.376,-97.895,'public','https://wildlifedepartment.com/',true);
insert into spot_submissions(name,county,lat,lng,access_type,source_url,public_attested) values ('Far','Garfield',40,-97.9,'public','https://x.org',true);
insert into spot_submissions(name,county,lat,lng,access_type,source_url,public_attested) values ('NoAttest','Garfield',36.4,-97.9,'public','https://x.org',false);
\echo T10 certified tries to self-approve (expect UPDATE 0)
update spot_submissions set status='approved';

set role anon; select set_config('request.jwt.claim.sub','',false);
select 'T11 anon sees approved spots (expect 0)', count(*) from spot_submissions;
select 'T12 anon sees comments_public (expect 1)', count(*) from comments_public;
select 'T13 anon hotspots', water_id, species, reports from catch_hotspots;
\echo T14 anon reads flags (expect permission denied)
select count(*) from flags;

set role authenticated;
\echo T15 three users flag comment 1 -> auto-hide
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
insert into flags(target_type,target_id,reason) values ('comment',1,'spam');
select set_config('request.jwt.claim.sub','44444444-4444-4444-4444-444444444444',false);
insert into flags(target_type,target_id,reason) values ('comment',1,'spam');
insert into flags(target_type,target_id,reason) values ('comment',1,'spam');
select set_config('request.jwt.claim.sub','55555555-5555-5555-5555-555555555555',false);
insert into flags(target_type,target_id,reason) values ('comment',1,'spam');
set role anon; select set_config('request.jwt.claim.sub','',false);
select 'T16 anon comments_public after flags (expect 0)', count(*) from comments_public;

set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
select 'T17 author still sees own hidden comment (expect 1)', count(*) from comments;

select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
select 'T18 admin reads flags (expect 3)', count(*) from flags;
\echo T19 admin restores comment, approves spot, approves cert
update comments set status='visible' where id=1;
update spot_submissions set status='approved' where name='Meadowlake Park';
update certification_requests set status='approved' where id=1;
select 'T20 user1 role now', role from profiles where id='11111111-1111-1111-1111-111111111111';
\echo T21 admin bans user 4 via function
select set_user_role('44444444-4444-4444-4444-444444444444','user',true);
select set_config('request.jwt.claim.sub','44444444-4444-4444-4444-444444444444',false);
\echo T22 banned user comments (expect RLS error)
insert into comments(water_id, body) values ('kaw-lake','spam spam');
\echo T23 banned user calls set_user_role (expect admins only)
select set_user_role('44444444-4444-4444-4444-444444444444','admin',false);
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
\echo T24 rate limit: 5 more comments, 5th should fail (1 already)
insert into comments(water_id, body) values ('kaw-lake','c2');
insert into comments(water_id, body) values ('kaw-lake','c3');
insert into comments(water_id, body) values ('kaw-lake','c4');
insert into comments(water_id, body) values ('kaw-lake','c5');
insert into comments(water_id, body) values ('kaw-lake','c6');
set role anon;
select 'T25 anon sees approved spot (expect 1)', count(*) from spot_submissions;
\echo T26 anon tries user_id spoof via insert (expect denied)
reset role;

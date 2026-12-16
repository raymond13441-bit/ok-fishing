\set VERBOSITY terse
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false) \g /dev/null
\echo P1 owner creates listing (ok)
insert into pond_listings(title,county,nearest_town,approx_lat,approx_lng,license_notice_ack,owner_attests) values ('Quiet stock pond','Garfield','Enid',36.41,-97.88,true,true);
\echo P2 owner tries to set active directly (expect permission denied)
update pond_listings set status='active';
select set_config('request.jwt.claim.sub','55555555-5555-5555-5555-555555555555',false) \g /dev/null
\echo P3 other user inquires on pending listing (expect RLS error)
insert into pond_inquiries(listing_id,message,contact) values ((select min(id) from pond_listings),'Can I fish Saturday?','text me 555');
select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false) \g /dev/null
select set_listing_status((select min(id) from pond_listings),'active','verified');
select set_config('request.jwt.claim.sub','55555555-5555-5555-5555-555555555555',false) \g /dev/null
\echo P4 inquiry on active listing (ok)
insert into pond_inquiries(listing_id,message,contact) values ((select min(id) from pond_listings),'Can I fish Saturday?','email me');
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false) \g /dev/null
select 'P5 third party sees inquiries (expect 0)', count(*) from pond_inquiries;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false) \g /dev/null
select 'P6 owner sees inquiries (expect 1)', count(*) from pond_inquiries;
set role anon; select set_config('request.jwt.claim.sub','',false) \g /dev/null
select 'P7 anon sees active listing (expect 1)', count(*) from pond_listings;
\echo P8 anon reads inquiries (expect denied)
select count(*) from pond_inquiries;

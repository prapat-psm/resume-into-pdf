begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');

-- A, the owner
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok(
  $$ insert into profiles (owner_id, slug, name, email, skills)
     values ('00000000-0000-0000-0000-00000000000a', 'jane-1', 'Jane', 'jane@example.com', '{React}') $$,
  'an owner creates their profile'
);
select results_eq('select slug from profiles', array['jane-1'], 'an owner reads their profile');

-- B, another signed-in person
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is_empty('select * from profiles', 'B cannot read A');
select is_empty($$ update profiles set name = 'hacked' returning 1 $$, 'B cannot change A');
select is_empty('delete from profiles returning 1', 'B cannot delete A');
select throws_ok(
  $$ insert into profiles (owner_id, slug, name, email)
     values ('00000000-0000-0000-0000-00000000000a', 'fake', 'Fake', 'fake@example.com') $$,
  '42501', null, 'B cannot create a profile as A'
);

-- a visitor with only the link
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok('select * from profiles', '42501', null, 'a visitor cannot list profiles');
select results_eq(
  $$ select to_jsonb(p) from get_public_profile('jane-1') p $$,
  $$ values ('{"name":"Jane","skills":["React"]}'::jsonb) $$,
  'a visitor sees the name and skills, and no email'
);
select is_empty($$ select * from get_public_profile('%') $$, 'a slug is not a pattern');
select is_empty('select * from get_public_profile(null)', 'no slug, no profile');

reset role;
select throws_ok(
  $$ insert into profiles (owner_id, slug, name, email)
     values ('00000000-0000-0000-0000-00000000000b', '../secret', 'B', 'b@example.com') $$,
  '23514', null, 'a slug has only safe characters'
);
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is_empty('select * from profiles', 'removing the account removes its profile');

select * from finish();
rollback;

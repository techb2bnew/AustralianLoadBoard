-- =====================================================================
-- Test data. Run AFTER 0001_schema.sql. Safe to run once.
-- These rows have no login (user_id is null); they exist so the admin panel has something to show.
-- =====================================================================
insert into settings (key, value) values
  ('abn_check_enabled', 'false'),
  ('expiry_warning_days', '30'),
  ('support_email', '"support@loadboard.example"');

insert into load_categories (name, special, sort) values
  ('General freight', false, 1), ('Pallets', false, 2), ('Refrigerated', true, 3), ('Frozen', true, 4),
  ('Dangerous goods', true, 5), ('Fuel', true, 6), ('Livestock', true, 7), ('Oversized', true, 8),
  ('Building materials', false, 9), ('Machinery', false, 10), ('Vehicles', false, 11), ('Furniture', false, 12),
  ('Food & beverage', false, 13), ('Grain & produce', false, 14), ('Containers', false, 15),
  ('Timber', false, 16), ('Waste & recycling', false, 17);

insert into companies (id, name, abn, state) values
  ('c0000000-0000-0000-0000-000000000001', 'Wilson Haulage Pty Ltd',  '18612904113', 'NSW'),
  ('c0000000-0000-0000-0000-000000000002', 'Southern Cross Freight',  '51824753556', 'VIC'),
  ('c0000000-0000-0000-0000-000000000004', 'Chen Fresh Produce',      '33102120005', 'QLD'),
  ('c0000000-0000-0000-0000-000000000005', 'Doyle Transport',         '12345678901', 'SA'),
  ('c0000000-0000-0000-0000-000000000006', 'Brooks Bulk Haulers',     '53004085616', 'WA'),
  ('c0000000-0000-0000-0000-000000000007', 'Nguyen Building Supplies','16009340555', 'VIC'),
  ('c0000000-0000-0000-0000-000000000008', 'Fraser Logistics',        '88000014675', 'NSW'),
  ('c0000000-0000-0000-0000-000000000010', 'Murphy & Sons Transport', '24000045678', 'TAS');


insert into profiles (id, role, full_name, email, phone, state, status, reject_reason, created_at, company_id, member_role, licence_number, licence_class, licence_state, licence_expiry) values
  ('a0000000-0000-0000-0000-000000000001', 'carrier', 'Jack Wilson', 'jack@wilsonhaulage.com.au', '0412 345 678', 'NSW', 'pending', null, now() - interval '5 hours', 'c0000000-0000-0000-0000-000000000001', 'owner', null, null, null, null),
  ('a0000000-0000-0000-0000-000000000002', 'broker', 'Priya Nair', 'priya@scfreight.com.au', '0421 987 654', 'VIC', 'pending', null, now() - interval '14 hours', 'c0000000-0000-0000-0000-000000000002', 'owner', null, null, null, null),
  ('a0000000-0000-0000-0000-000000000003', 'driver', 'Liam O’Connor', 'liam.oc@gmail.com', '0433 222 111', 'NSW', 'pending', null, now() - interval '1 day', 'c0000000-0000-0000-0000-000000000001', 'driver', 'NSW 48291034', 'MC', 'NSW', '2027-08-14'),
  ('a0000000-0000-0000-0000-000000000004', 'sender', 'Sarah Chen', 'sarah@chenfresh.com.au', '0400 555 123', 'QLD', 'pending', null, now() - interval '1 day 10 hours', 'c0000000-0000-0000-0000-000000000004', 'owner', null, null, null, null),
  ('a0000000-0000-0000-0000-000000000005', 'driver', 'Mick Doyle', 'mick@doyletransport.com.au', '0455 010 020', 'SA', 'pending', null, now() - interval '2 days', 'c0000000-0000-0000-0000-000000000005', 'owner', 'SA 7712345', 'HR', 'SA', '2026-12-20'),
  ('a0000000-0000-0000-0000-000000000006', 'carrier', 'Amelia Brooks', 'amelia@brooksbulk.com.au', '0466 321 654', 'WA', 'verified', null, now() - interval '3 days', 'c0000000-0000-0000-0000-000000000006', 'owner', null, null, null, null),
  ('a0000000-0000-0000-0000-000000000007', 'sender', 'Tom Nguyen', 'tom@nguyenbs.com.au', '0477 888 999', 'VIC', 'verified', null, now() - interval '5 days', 'c0000000-0000-0000-0000-000000000007', 'owner', null, null, null, null),
  ('a0000000-0000-0000-0000-000000000008', 'broker', 'Dean Fraser', 'dean@fraserlog.com.au', '0488 111 222', 'NSW', 'rejected', 'ABN certificate is unreadable. Please upload a clear copy.', now() - interval '6 days', 'c0000000-0000-0000-0000-000000000008', 'owner', null, null, null, null),
  ('a0000000-0000-0000-0000-000000000009', 'driver', 'Kyle Barnes', 'kyle.b@outlook.com', '0499 765 432', 'WA', 'suspended', 'Licence expired', now() - interval '8 days', 'c0000000-0000-0000-0000-000000000006', 'driver', 'WA 5561209', 'HC', 'WA', '2026-11-30'),
  ('a0000000-0000-0000-0000-000000000010', 'carrier', 'Grace Murphy', 'grace@murphysons.com.au', '0411 909 808', 'TAS', 'verified', null, now() - interval '9 days', 'c0000000-0000-0000-0000-000000000010', 'owner', null, null, null, null);

insert into vehicles (id, company_id, truck_type, nickname, status, expiry, units) values
  ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000006', 'HC', 'Brooks prime mover 1', 'verified', '2027-06-30',
   '[{"kind":"prime_mover","rego":"WA 1BRK","state":"WA","expiry":"2027-06-30"},{"kind":"trailer","rego":"WA 2BRK","state":"WA","expiry":"2027-06-30"}]'),
  ('f0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000010', 'HR', 'Murphy rigid', 'verified', '2027-03-31',
   '[{"kind":"rigid","rego":"TAS 9MUR","state":"TAS","expiry":"2027-03-31"}]');

insert into documents (profile_id, kind, label) values
  ('a0000000-0000-0000-0000-000000000001', 'abn_certificate', 'ABN certificate'),
  ('a0000000-0000-0000-0000-000000000001', 'insurance', 'Insurance certificate'),
  ('a0000000-0000-0000-0000-000000000001', 'rego', 'Rego papers'),
  ('a0000000-0000-0000-0000-000000000002', 'abn_certificate', 'ABN certificate'),
  ('a0000000-0000-0000-0000-000000000002', 'broker_licence', 'Broker licence'),
  ('a0000000-0000-0000-0000-000000000003', 'licence_photo', 'Licence photo'),
  ('a0000000-0000-0000-0000-000000000003', 'profile_photo', 'Profile photo'),
  ('a0000000-0000-0000-0000-000000000004', 'abn_certificate', 'ABN certificate'),
  ('a0000000-0000-0000-0000-000000000005', 'licence_photo', 'Licence photo'),
  ('a0000000-0000-0000-0000-000000000005', 'profile_photo', 'Profile photo'),
  ('a0000000-0000-0000-0000-000000000006', 'abn_certificate', 'ABN certificate'),
  ('a0000000-0000-0000-0000-000000000006', 'insurance', 'Insurance certificate'),
  ('a0000000-0000-0000-0000-000000000007', 'abn_certificate', 'ABN certificate'),
  ('a0000000-0000-0000-0000-000000000008', 'abn_certificate', 'ABN certificate'),
  ('a0000000-0000-0000-0000-000000000009', 'licence_photo', 'Licence photo'),
  ('a0000000-0000-0000-0000-000000000010', 'abn_certificate', 'ABN certificate'),
  ('a0000000-0000-0000-0000-000000000010', 'insurance', 'Insurance certificate'),
  ('a0000000-0000-0000-0000-000000000010', 'rego', 'Rego papers');

insert into loads (id, poster_id, category_id, from_place, to_place, pickup_date, truck_type, rate, rate_type, negotiable, status) values
  ('L-1029', 'a0000000-0000-0000-0000-000000000004', (select id from load_categories where name = 'Food & beverage'), 'Melbourne VIC', 'Adelaide SA', '2026-12-05', 'HC', 3900, 'per load', false, 'booked'),
  ('L-1031', 'a0000000-0000-0000-0000-000000000007', (select id from load_categories where name = 'General freight'), 'Sydney NSW', 'Canberra ACT', '2026-12-01', 'HR', 1500, 'per load', false, 'closed'),
  ('L-1042', 'a0000000-0000-0000-0000-000000000007', (select id from load_categories where name = 'General freight'), 'Sydney NSW', 'Melbourne VIC', '2026-12-14', 'HC', 3.2, 'per km', true, 'open'),
  ('L-1043', 'a0000000-0000-0000-0000-000000000004', (select id from load_categories where name = 'Refrigerated'), 'Brisbane QLD', 'Sydney NSW', '2026-12-13', 'HC', 4800, 'per load', false, 'open'),
  ('L-1044', 'a0000000-0000-0000-0000-000000000006', (select id from load_categories where name = 'Fuel'), 'Perth WA', 'Kalgoorlie WA', '2026-12-15', 'HC', 0.11, 'per litre', true, 'booked'),
  ('L-1045', 'a0000000-0000-0000-0000-000000000002', (select id from load_categories where name = 'Pallets'), 'Adelaide SA', 'Melbourne VIC', '2026-12-16', 'HR', 38, 'per pallet', true, 'open'),
  ('L-1046', 'a0000000-0000-0000-0000-000000000010', (select id from load_categories where name = 'Livestock'), 'Dubbo NSW', 'Wagga Wagga NSW', '2026-12-12', 'HR', 2100, 'per load', false, 'booked'),
  ('L-1047', 'a0000000-0000-0000-0000-000000000007', (select id from load_categories where name = 'Building materials'), 'Melbourne VIC', 'Hobart TAS', '2026-12-18', 'MC', 6200, 'per load', true, 'removed');

insert into bookings (id, load_id, company_id, driver_id, step) values
  ('B-501', 'L-1044', 'c0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000009', 3),
  ('B-502', 'L-1046', 'c0000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000010', 1),
  ('B-503', 'L-1031', 'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 5),
  ('B-504', 'L-1029', 'c0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000006', 4);

insert into reports (id, reporter_id, against_id, reason, status, created_at) values
  ('R-21', 'a0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000009', 'Driver did not turn up for pickup', 'open', now() - interval '1 day'),
  ('R-20', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000007', 'Load weight was wrong on the listing', 'open', now() - interval '3 days'),
  ('R-19', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000008', 'Spam load posts', 'resolved', now() - interval '7 days');

-- seed inserts above wrote "System" audit rows; replace them with a small sample history
delete from audit_logs;
insert into audit_logs (at, actor, action, target) values
  (now() - interval '7 hours',  'Maya Patel',  'Approved',  'Amelia Brooks (Transport company)'),
  (now() - interval '26 hours', 'Maya Patel',  'Rejected',  'Dean Fraser (Broker)'),
  (now() - interval '2 days',   'Arun Sharma', 'Suspended', 'Kyle Barnes (Driver)'),
  (now() - interval '4 days',   'Arun Sharma', 'Removed load', 'L-1047');

-- 0027: notifications screen support.
--   A user may only change read_at on their own notifications (not the title, text or owner).
--   Index for the unread count that every home screen shows.
-- Safe to run more than once.
revoke update on notifications from authenticated, anon;
grant update (read_at) on notifications to authenticated;
revoke insert, delete on notifications from authenticated, anon;
create index if not exists notif_unread on notifications (profile_id) where read_at is null;

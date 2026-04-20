-- ============================================================
-- Migration : must_change_password (comptes créés sans SMTP)
-- ============================================================
ALTER TABLE `users`
  ADD COLUMN `must_change_password` TINYINT(1) NOT NULL DEFAULT 0
  AFTER `last_login_at`;

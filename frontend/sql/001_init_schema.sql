-- ============================================================
-- SmartCanteen — Schema d'accès utilisateurs
-- 001_init_schema.sql
-- Compatible MariaDB 10.5+ / MySQL 8+
-- ============================================================

SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

-- ============================================================
-- TABLE : users
-- ============================================================
CREATE TABLE IF NOT EXISTS `users` (
  `id`              BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `ulid`            CHAR(26)         NOT NULL,
  `email`           VARCHAR(255)     NOT NULL,
  `full_name`       VARCHAR(255)     NOT NULL,
  `hashed_password` VARCHAR(255)     NULL,
  `role`            ENUM('admin', 'predictor', 'reader') NOT NULL DEFAULT 'reader',
  `status`          ENUM('active', 'pending', 'suspended') NOT NULL DEFAULT 'pending',
  `avatar_color`    VARCHAR(7)       NULL,
  `created_at`      DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_login_at`   DATETIME         NULL,
  `must_change_password` TINYINT(1) NOT NULL DEFAULT 0,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_ulid`  (`ulid`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE : products
-- ============================================================
CREATE TABLE IF NOT EXISTS `products` (
  `id`                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ulid`               CHAR(26)        NOT NULL,
  `name`               VARCHAR(255)    NOT NULL,
  `unit`               VARCHAR(32)     NOT NULL,
  `current_stock`      DECIMAL(10,2)   NOT NULL DEFAULT 0,
  `warning_threshold`  DECIMAL(10,2)   NOT NULL DEFAULT 0,
  `critical_threshold` DECIMAL(10,2)   NOT NULL DEFAULT 0,
  `is_active`          TINYINT(1)      NOT NULL DEFAULT 1,
  `created_at`         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_products_ulid` (`ulid`),
  UNIQUE KEY `uq_products_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE : recipes
-- ============================================================
CREATE TABLE IF NOT EXISTS `recipes` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ulid`       CHAR(26)        NOT NULL,
  `slug`       VARCHAR(255)    NOT NULL,
  `name`       VARCHAR(255)    NOT NULL,
  `code_plat`  VARCHAR(20)     NULL,
  `created_at` DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_recipes_ulid` (`ulid`),
  UNIQUE KEY `uq_recipes_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE : recipe_items
-- ============================================================
CREATE TABLE IF NOT EXISTS `recipe_items` (
  `id`                   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `recipe_id`            BIGINT UNSIGNED NOT NULL,
  `product_id`           BIGINT UNSIGNED NOT NULL,
  `quantity_per_serving` DECIMAL(10,4)  NOT NULL,
  `created_at`           DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_recipe_items_recipe_product` (`recipe_id`, `product_id`),
  KEY `idx_recipe_items_product_id` (`product_id`),

  CONSTRAINT `fk_recipe_items_recipe`
    FOREIGN KEY (`recipe_id`) REFERENCES `recipes` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,

  CONSTRAINT `fk_recipe_items_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE : refresh_tokens
-- ============================================================
CREATE TABLE IF NOT EXISTS `refresh_tokens` (
  `id`          BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `user_id`     BIGINT UNSIGNED  NOT NULL,
  `token_hash`  VARCHAR(255)     NOT NULL,
  `expires_at`  DATETIME         NOT NULL,
  `revoked`     TINYINT(1)       NOT NULL DEFAULT 0,
  `user_agent`  TEXT             NULL,
  `ip_address`  VARCHAR(45)      NULL,
  `created_at`  DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_refresh_tokens_hash` (`token_hash`),
  KEY `idx_refresh_tokens_user_id` (`user_id`),

  CONSTRAINT `fk_refresh_tokens_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE : invitations
-- ============================================================
CREATE TABLE IF NOT EXISTS `invitations` (
  `id`          BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `ulid`        CHAR(26)         NOT NULL,
  `email`       VARCHAR(255)     NOT NULL,
  `role`        ENUM('admin', 'predictor', 'reader') NOT NULL DEFAULT 'reader',
  `token_hash`  VARCHAR(255)     NOT NULL,
  `invited_by`  BIGINT UNSIGNED  NOT NULL,
  `accepted_at` DATETIME         NULL,
  `expires_at`  DATETIME         NOT NULL,
  `created_at`  DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_invitations_ulid`       (`ulid`),
  UNIQUE KEY `uq_invitations_token_hash` (`token_hash`),
  KEY `idx_invitations_email`      (`email`),
  KEY `idx_invitations_expires_at` (`expires_at`),

  CONSTRAINT `fk_invitations_invited_by`
    FOREIGN KEY (`invited_by`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE : audit_logs
-- ============================================================
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id`             BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `actor_id`       BIGINT UNSIGNED  NULL,
  `target_user_id` BIGINT UNSIGNED  NULL,
  `action`         VARCHAR(100)     NOT NULL,
  `payload`        JSON             NULL,
  `ip_address`     VARCHAR(45)      NULL,
  `created_at`     DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  KEY `idx_audit_logs_actor_id`   (`actor_id`),
  KEY `idx_audit_logs_target`     (`target_user_id`),
  KEY `idx_audit_logs_created_at` (`created_at`),

  CONSTRAINT `fk_audit_logs_actor`
    FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,

  CONSTRAINT `fk_audit_logs_target`
    FOREIGN KEY (`target_user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- SEED : premier administrateur
-- ============================================================
-- Mot de passe clair : ChangeMe123!
-- Hash bcrypt (cost 12, généré via bcrypt 4.x Python)
INSERT INTO `users` (`ulid`, `email`, `full_name`, `hashed_password`, `role`, `status`, `avatar_color`)
SELECT '01J6KP7Q3ZXYW0ARCDHBF9TNEG',
       'admin@company.com',
       'Super Admin',
       '$2b$12$58X5BDXUoK.7vduiShqMpeg4xTaA/2uAstQSqcSxos/Pn7uGJr6c6',
       'admin',
       'active',
       '#22C55E'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM `users` WHERE `email` = 'admin@company.com'
);

-- ============================================================
-- VÉRIFICATION : lister les tables créées
-- ============================================================
SELECT TABLE_NAME,
       TABLE_ROWS,
       ENGINE,
       TABLE_COLLATION
FROM   INFORMATION_SCHEMA.TABLES
WHERE  TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME IN ('users', 'refresh_tokens', 'invitations', 'audit_logs')
ORDER  BY TABLE_NAME;

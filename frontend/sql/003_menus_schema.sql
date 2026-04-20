-- ============================================================
-- SmartCanteen — Menus table
-- 003_menus_schema.sql
-- Compatible MariaDB 10.5+ / MySQL 8+
-- ============================================================

SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

CREATE TABLE IF NOT EXISTS `menus` (
  `id`                      BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `ulid`                    CHAR(26)         NOT NULL,
  `date`                    DATE             NOT NULL,
  `secteur`                 SMALLINT         NOT NULL,
  `code_plat`               VARCHAR(20)      NOT NULL,
  `nom_plat`                VARCHAR(255)     NOT NULL,
  `entree`                  VARCHAR(255)     NULL,
  `dessert`                 VARCHAR(255)     NULL,
  `is_ferie`                TINYINT(1)       NOT NULL DEFAULT 0,
  `is_vacances`             TINYINT(1)       NOT NULL DEFAULT 0,

  -- Cached AI prediction
  `predicted_participation` FLOAT            NULL,
  `predicted_waste`         FLOAT            NULL,
  `predicted_at`            DATETIME         NULL,
  `predicted_error`         VARCHAR(255)     NULL,

  `created_by`              BIGINT UNSIGNED  NOT NULL,
  `created_at`              DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`              DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_menus_ulid`         (`ulid`),
  UNIQUE KEY `uq_menus_date_secteur` (`date`, `secteur`),
  KEY `idx_menus_date` (`date`),

  CONSTRAINT `chk_menus_secteur` CHECK (`secteur` BETWEEN 1 AND 3),

  CONSTRAINT `fk_menus_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` CHAR(36) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `full_name` VARCHAR(120) NOT NULL DEFAULT '',
    `password_hash` VARCHAR(255) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `failed_logins` INTEGER NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `last_login_at` DATETIME(3) NULL,
    `password_changed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` VARCHAR(40) NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `description` VARCHAR(400) NOT NULL DEFAULT '',

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permissions` (
    `id` VARCHAR(40) NOT NULL,
    `label` VARCHAR(120) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_roles` (
    `user_id` CHAR(36) NOT NULL,
    `role_id` VARCHAR(40) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_roles_role_id_idx`(`role_id`),
    PRIMARY KEY (`user_id`, `role_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_permissions` (
    `role_id` VARCHAR(40) NOT NULL,
    `permission_id` VARCHAR(40) NOT NULL,

    INDEX `role_permissions_permission_id_idx`(`permission_id`),
    PRIMARY KEY (`role_id`, `permission_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sessions` (
    `id` CHAR(36) NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `csrf_secret` CHAR(64) NOT NULL,
    `ip_hash` VARCHAR(64) NOT NULL DEFAULT '',
    `user_agent` VARCHAR(255) NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `sessions_token_hash_key`(`token_hash`),
    INDEX `sessions_user_id_idx`(`user_id`),
    INDEX `sessions_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `password_reset_tokens` (
    `id` CHAR(36) NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `created_by` CHAR(36) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `password_reset_tokens_token_hash_key`(`token_hash`),
    INDEX `password_reset_tokens_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `login_attempts` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(191) NOT NULL,
    `success` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `login_attempts_key_created_at_idx`(`key`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `actor_id` CHAR(36) NULL,
    `actor_email` VARCHAR(191) NOT NULL DEFAULT '',
    `action` VARCHAR(80) NOT NULL,
    `entity_type` VARCHAR(60) NOT NULL,
    `entity_id` VARCHAR(191) NOT NULL DEFAULT '',
    `details` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_created_at_idx`(`created_at`),
    INDEX `audit_logs_entity_type_idx`(`entity_type`),
    INDEX `audit_logs_actor_id_idx`(`actor_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pages` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `is_system` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
    `position` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `pages_slug_key`(`slug`),
    INDEX `pages_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_sections` (
    `id` CHAR(36) NOT NULL,
    `page_id` CHAR(36) NOT NULL,
    `key` VARCHAR(80) NOT NULL,
    `type` VARCHAR(40) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `visible` BOOLEAN NOT NULL DEFAULT true,
    `content` JSON NOT NULL,
    `published_at` DATETIME(3) NULL,
    `draft_content` JSON NOT NULL,
    `draft_visible` BOOLEAN NOT NULL DEFAULT true,
    `draft_position` INTEGER NOT NULL DEFAULT 0,
    `dirty` BOOLEAN NOT NULL DEFAULT false,
    `draft_updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `page_sections_page_id_position_idx`(`page_id`, `position`),
    UNIQUE INDEX `page_sections_page_id_key_key`(`page_id`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `section_revisions` (
    `id` CHAR(36) NOT NULL,
    `section_id` CHAR(36) NOT NULL,
    `content` JSON NOT NULL,
    `visible` BOOLEAN NOT NULL,
    `position` INTEGER NOT NULL,
    `note` VARCHAR(200) NOT NULL DEFAULT '',
    `created_by` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `section_revisions_section_id_created_at_idx`(`section_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `site_settings` (
    `id` VARCHAR(40) NOT NULL DEFAULT 'global',
    `value` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,
    `updated_by` CHAR(36) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `animation_settings` (
    `id` VARCHAR(40) NOT NULL DEFAULT 'global',
    `value` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,
    `updated_by` CHAR(36) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `navigation_items` (
    `id` CHAR(36) NOT NULL,
    `menu` VARCHAR(40) NOT NULL DEFAULT 'header',
    `label` VARCHAR(80) NOT NULL,
    `href` VARCHAR(500) NOT NULL,
    `image` VARCHAR(1000) NOT NULL DEFAULT '',
    `visible` BOOLEAN NOT NULL DEFAULT true,
    `position` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `navigation_items_menu_position_idx`(`menu`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `footer_columns` (
    `id` CHAR(36) NOT NULL,
    `title` VARCHAR(80) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `footer_links` (
    `id` CHAR(36) NOT NULL,
    `column_id` CHAR(36) NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `href` VARCHAR(500) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,

    INDEX `footer_links_column_id_position_idx`(`column_id`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `services` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `number` VARCHAR(8) NOT NULL DEFAULT '',
    `title` VARCHAR(160) NOT NULL,
    `short` VARCHAR(400) NOT NULL DEFAULT '',
    `description` TEXT NOT NULL DEFAULT '',
    `points` JSON NOT NULL,
    `image` VARCHAR(1000) NOT NULL DEFAULT '',
    `position` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `services_slug_key`(`slug`),
    INDEX `services_status_position_idx`(`status`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `seo_metadata` (
    `id` CHAR(36) NOT NULL,
    `entity_type` VARCHAR(20) NOT NULL,
    `entity_key` VARCHAR(191) NOT NULL,
    `title` VARCHAR(160) NOT NULL DEFAULT '',
    `description` VARCHAR(400) NOT NULL DEFAULT '',
    `canonical` VARCHAR(500) NOT NULL DEFAULT '',
    `og_title` VARCHAR(160) NOT NULL DEFAULT '',
    `og_description` VARCHAR(400) NOT NULL DEFAULT '',
    `og_image` VARCHAR(1000) NOT NULL DEFAULT '',
    `noindex` BOOLEAN NOT NULL DEFAULT false,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `seo_metadata_entity_type_entity_key_key`(`entity_type`, `entity_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `redirects` (
    `id` CHAR(36) NOT NULL,
    `from_path` VARCHAR(191) NOT NULL,
    `to_path` VARCHAR(500) NOT NULL,
    `status_code` INTEGER NOT NULL DEFAULT 308,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `redirects_from_path_key`(`from_path`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `property_categories` (
    `id` VARCHAR(40) NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `properties` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `property_code` VARCHAR(40) NULL,
    `title` VARCHAR(200) NOT NULL,
    `category_id` VARCHAR(40) NOT NULL,
    `location_id` VARCHAR(80) NULL,
    `locality` VARCHAR(200) NOT NULL DEFAULT '',
    `lat` DECIMAL(10, 7) NOT NULL,
    `lng` DECIMAL(10, 7) NOT NULL,
    `area_value` DECIMAL(14, 4) NOT NULL,
    `area_unit` VARCHAR(16) NOT NULL DEFAULT 'acres',
    `area_acres` DECIMAL(14, 4) NOT NULL,
    `price_type` VARCHAR(16) NOT NULL DEFAULT 'on-request',
    `price_pkr` DECIMAL(16, 2) NULL,
    `availability` VARCHAR(16) NOT NULL DEFAULT 'available',
    `documentation_status` VARCHAR(32) NOT NULL DEFAULT 'not-provided',
    `documentation_note` TEXT NOT NULL DEFAULT '',
    `summary` VARCHAR(800) NOT NULL DEFAULT '',
    `description` TEXT NOT NULL DEFAULT '',
    `highlights` JSON NOT NULL,
    `amenities` JSON NOT NULL,
    `road_access` VARCHAR(300) NOT NULL DEFAULT '',
    `featured_image` VARCHAR(1000) NOT NULL DEFAULT '',
    `video_url` VARCHAR(1000) NOT NULL DEFAULT '',
    `boundary` JSON NULL,
    `boundary_provenance` VARCHAR(32) NOT NULL DEFAULT 'illustrative',
    `nearby_location_ids` JSON NOT NULL,
    `featured` BOOLEAN NOT NULL DEFAULT false,
    `is_demo` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
    `listed_on` DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `properties_slug_key`(`slug`),
    UNIQUE INDEX `properties_property_code_key`(`property_code`),
    INDEX `properties_status_featured_idx`(`status`, `featured`),
    INDEX `properties_category_id_idx`(`category_id`),
    INDEX `properties_location_id_idx`(`location_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `property_images` (
    `id` CHAR(36) NOT NULL,
    `property_id` CHAR(36) NOT NULL,
    `url` VARCHAR(1000) NOT NULL,
    `alt` VARCHAR(300) NOT NULL DEFAULT '',
    `position` INTEGER NOT NULL DEFAULT 0,

    INDEX `property_images_property_id_position_idx`(`property_id`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `property_documents` (
    `id` CHAR(36) NOT NULL,
    `property_id` CHAR(36) NULL,
    `land_project_id` CHAR(36) NULL,
    `kind` VARCHAR(32) NOT NULL DEFAULT 'survey',
    `name` VARCHAR(200) NOT NULL,
    `storage_path` VARCHAR(500) NOT NULL,
    `mime` VARCHAR(100) NOT NULL,
    `size_bytes` INTEGER NOT NULL DEFAULT 0,
    `uploaded_by` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `property_documents_property_id_idx`(`property_id`),
    INDEX `property_documents_land_project_id_idx`(`land_project_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rentals` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `category` VARCHAR(32) NOT NULL,
    `location_id` VARCHAR(80) NULL,
    `locality` VARCHAR(200) NOT NULL DEFAULT '',
    `lat` DECIMAL(10, 7) NULL,
    `lng` DECIMAL(10, 7) NULL,
    `area_label` VARCHAR(80) NOT NULL DEFAULT '',
    `area_sqft` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `rent_type` VARCHAR(16) NOT NULL DEFAULT 'amount',
    `rent_pkr` DECIMAL(16, 2) NULL,
    `rent_term` VARCHAR(16) NOT NULL DEFAULT 'monthly',
    `lease_terms` TEXT NOT NULL DEFAULT '',
    `deposit` VARCHAR(300) NOT NULL DEFAULT '',
    `available_from` DATE NULL,
    `image` VARCHAR(1000) NOT NULL DEFAULT '',
    `description` TEXT NOT NULL DEFAULT '',
    `facilities` JSON NOT NULL,
    `property_status` VARCHAR(16) NOT NULL DEFAULT 'available',
    `is_demo` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `rentals_slug_key`(`slug`),
    INDEX `rentals_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rental_images` (
    `id` CHAR(36) NOT NULL,
    `rental_id` CHAR(36) NOT NULL,
    `url` VARCHAR(1000) NOT NULL,
    `alt` VARCHAR(300) NOT NULL DEFAULT '',
    `position` INTEGER NOT NULL DEFAULT 0,

    INDEX `rental_images_rental_id_position_idx`(`rental_id`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `map_locations` (
    `id` VARCHAR(80) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `short` VARCHAR(60) NOT NULL DEFAULT '',
    `kind` VARCHAR(20) NOT NULL,
    `lat` DECIMAL(10, 7) NOT NULL,
    `lng` DECIMAL(10, 7) NOT NULL,
    `summary` TEXT NOT NULL DEFAULT '',
    `facts` JSON NOT NULL,
    `infrastructure` JSON NOT NULL,
    `infra_status` VARCHAR(24) NOT NULL DEFAULT 'existing',
    `precision` VARCHAR(16) NOT NULL DEFAULT 'exact',
    `area_value` DECIMAL(14, 4) NULL,
    `area_unit` VARCHAR(16) NULL,
    `area_scope` VARCHAR(20) NULL,
    `area_source_name` VARCHAR(200) NULL,
    `area_source_url` VARCHAR(500) NULL,
    `road_distance_km` DECIMAL(8, 2) NULL,
    `road_distance_note` VARCHAR(300) NOT NULL DEFAULT '',
    `source_name` VARCHAR(200) NOT NULL DEFAULT '',
    `source_url` VARCHAR(500) NOT NULL DEFAULT '',
    `sources` JSON NOT NULL,
    `verified_on` DATE NULL,
    `image_url` VARCHAR(1000) NOT NULL DEFAULT '',
    `boundary` JSON NULL,
    `marker_color` VARCHAR(16) NOT NULL DEFAULT '',
    `marker_size` VARCHAR(4) NOT NULL DEFAULT 'md',
    `visible` BOOLEAN NOT NULL DEFAULT true,
    `priority` INTEGER NOT NULL DEFAULT 5,
    `featured` BOOLEAN NOT NULL DEFAULT false,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `map_locations_status_visible_priority_idx`(`status`, `visible`, `priority`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `map_routes` (
    `id` VARCHAR(80) NOT NULL,
    `ref` VARCHAR(20) NOT NULL DEFAULT '',
    `name` VARCHAR(160) NOT NULL,
    `infra_status` VARCHAR(24) NOT NULL DEFAULT 'existing',
    `source_url` VARCHAR(500) NOT NULL DEFAULT '',
    `verified_on` DATE NULL,
    `lines` JSON NOT NULL,
    `visible` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `map_zones` (
    `id` VARCHAR(80) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `kind` VARCHAR(20) NOT NULL,
    `infra_status` VARCHAR(24) NOT NULL DEFAULT 'existing',
    `source_url` VARCHAR(500) NOT NULL DEFAULT '',
    `rings` JSON NOT NULL,
    `centroid` JSON NULL,
    `visible` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `connectivity_chapters` (
    `id` CHAR(36) NOT NULL,
    `n` VARCHAR(4) NOT NULL DEFAULT '01',
    `title` VARCHAR(120) NOT NULL,
    `text` VARCHAR(600) NOT NULL DEFAULT '',
    `facts` JSON NOT NULL,
    `target_lng` DECIMAL(10, 6) NOT NULL,
    `target_lat` DECIMAL(10, 6) NOT NULL,
    `distance` DOUBLE NOT NULL DEFAULT 40,
    `polar` DOUBLE NOT NULL DEFAULT 40,
    `azimuth` DOUBLE NOT NULL DEFAULT 0,
    `mobile_distance` DOUBLE NOT NULL DEFAULT 0,
    `route` DOUBLE NOT NULL DEFAULT 0,
    `labels` JSON NOT NULL,
    `zones` JSON NOT NULL,
    `focus_location_id` VARCHAR(80) NULL,
    `duration` DOUBLE NOT NULL DEFAULT 1,
    `position` INTEGER NOT NULL DEFAULT 0,
    `visible` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `connectivity_chapters_status_position_idx`(`status`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `land_projects` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `property_id` CHAR(36) NULL,
    `provenance` VARCHAR(32) NOT NULL DEFAULT 'illustrative',
    `boundary` JSON NOT NULL,
    `center_lng` DECIMAL(10, 7) NOT NULL,
    `center_lat` DECIMAL(10, 7) NOT NULL,
    `camera` JSON NOT NULL,
    `images` JSON NOT NULL,
    `is_demo` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `land_projects_slug_key`(`slug`),
    INDEX `land_projects_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `land_parcels` (
    `id` CHAR(36) NOT NULL,
    `project_id` CHAR(36) NOT NULL,
    `plot_number` VARCHAR(20) NOT NULL,
    `ring` JSON NOT NULL,
    `area_sqm` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `dimensions` VARCHAR(80) NOT NULL DEFAULT '',
    `category` VARCHAR(32) NOT NULL DEFAULT 'investment',
    `price_type` VARCHAR(16) NOT NULL DEFAULT 'on-request',
    `price_pkr` DECIMAL(16, 2) NULL,
    `availability` VARCHAR(16) NOT NULL DEFAULT 'available',
    `road_frontage` VARCHAR(120) NOT NULL DEFAULT '',
    `documentation_status` VARCHAR(32) NOT NULL DEFAULT 'not-provided',
    `position` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `land_parcels_project_id_position_idx`(`project_id`, `position`),
    UNIQUE INDEX `land_parcels_project_id_plot_number_key`(`project_id`, `plot_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_assets` (
    `id` CHAR(36) NOT NULL,
    `storage_path` VARCHAR(191) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `kind` VARCHAR(16) NOT NULL,
    `folder` VARCHAR(32) NOT NULL DEFAULT 'images',
    `mime` VARCHAR(100) NOT NULL,
    `size_bytes` BIGINT NOT NULL DEFAULT 0,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `variants` JSON NOT NULL,
    `title` VARCHAR(200) NOT NULL DEFAULT '',
    `alt` VARCHAR(300) NOT NULL DEFAULT '',
    `category` VARCHAR(40) NOT NULL DEFAULT 'general',
    `version` INTEGER NOT NULL DEFAULT 1,
    `created_by` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `media_assets_storage_path_key`(`storage_path`),
    INDEX `media_assets_category_idx`(`category`),
    INDEX `media_assets_kind_idx`(`kind`),
    INDEX `media_assets_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_references` (
    `id` CHAR(36) NOT NULL,
    `media_id` CHAR(36) NOT NULL,
    `entity_type` VARCHAR(40) NOT NULL,
    `entity_id` VARCHAR(191) NOT NULL,
    `field` VARCHAR(80) NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `media_references_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
    UNIQUE INDEX `media_references_media_id_entity_type_entity_id_field_key`(`media_id`, `entity_type`, `entity_id`, `field`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enquiries` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `email` VARCHAR(200) NOT NULL,
    `phone` VARCHAR(30) NOT NULL,
    `type` VARCHAR(40) NOT NULL,
    `property_ref` VARCHAR(200) NOT NULL DEFAULT '',
    `message` TEXT NOT NULL,
    `status` VARCHAR(32) NOT NULL DEFAULT 'new',
    `is_read` BOOLEAN NOT NULL DEFAULT false,
    `assigned_to` CHAR(36) NULL,
    `notification_status` VARCHAR(20) NOT NULL DEFAULT 'pending',
    `notification_error` VARCHAR(300) NOT NULL DEFAULT '',
    `source_path` VARCHAR(300) NOT NULL DEFAULT '',
    `ip_hash` VARCHAR(64) NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `enquiries_status_created_at_idx`(`status`, `created_at`),
    INDEX `enquiries_type_idx`(`type`),
    INDEX `enquiries_is_read_idx`(`is_read`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enquiry_notes` (
    `id` CHAR(36) NOT NULL,
    `enquiry_id` CHAR(36) NOT NULL,
    `author_id` CHAR(36) NULL,
    `body` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `enquiry_notes_enquiry_id_idx`(`enquiry_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enquiry_assignments` (
    `id` CHAR(36) NOT NULL,
    `enquiry_id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NULL,
    `assigned_by` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `enquiry_assignments_enquiry_id_idx`(`enquiry_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permission_id_fkey` FOREIGN KEY (`permission_id`) REFERENCES `permissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `password_reset_tokens` ADD CONSTRAINT `password_reset_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_sections` ADD CONSTRAINT `page_sections_page_id_fkey` FOREIGN KEY (`page_id`) REFERENCES `pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `section_revisions` ADD CONSTRAINT `section_revisions_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `section_revisions` ADD CONSTRAINT `section_revisions_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `footer_links` ADD CONSTRAINT `footer_links_column_id_fkey` FOREIGN KEY (`column_id`) REFERENCES `footer_columns`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `properties` ADD CONSTRAINT `properties_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `property_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `properties` ADD CONSTRAINT `properties_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `map_locations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `property_images` ADD CONSTRAINT `property_images_property_id_fkey` FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `property_documents` ADD CONSTRAINT `property_documents_property_id_fkey` FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `property_documents` ADD CONSTRAINT `property_documents_land_project_id_fkey` FOREIGN KEY (`land_project_id`) REFERENCES `land_projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rentals` ADD CONSTRAINT `rentals_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `map_locations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rental_images` ADD CONSTRAINT `rental_images_rental_id_fkey` FOREIGN KEY (`rental_id`) REFERENCES `rentals`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `land_projects` ADD CONSTRAINT `land_projects_property_id_fkey` FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `land_parcels` ADD CONSTRAINT `land_parcels_project_id_fkey` FOREIGN KEY (`project_id`) REFERENCES `land_projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_references` ADD CONSTRAINT `media_references_media_id_fkey` FOREIGN KEY (`media_id`) REFERENCES `media_assets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_assigned_to_fkey` FOREIGN KEY (`assigned_to`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiry_notes` ADD CONSTRAINT `enquiry_notes_enquiry_id_fkey` FOREIGN KEY (`enquiry_id`) REFERENCES `enquiries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiry_notes` ADD CONSTRAINT `enquiry_notes_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiry_assignments` ADD CONSTRAINT `enquiry_assignments_enquiry_id_fkey` FOREIGN KEY (`enquiry_id`) REFERENCES `enquiries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiry_assignments` ADD CONSTRAINT `enquiry_assignments_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiry_assignments` ADD CONSTRAINT `enquiry_assignments_assigned_by_fkey` FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

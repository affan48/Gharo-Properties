-- AlterTable
ALTER TABLE `pages` ADD COLUMN `footer_label` VARCHAR(80) NOT NULL DEFAULT '',
    ADD COLUMN `footer_position` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `kind` VARCHAR(20) NOT NULL DEFAULT 'standard',
    ADD COLUMN `show_in_footer` BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX `pages_kind_footer_position_idx` ON `pages`(`kind`, `footer_position`);

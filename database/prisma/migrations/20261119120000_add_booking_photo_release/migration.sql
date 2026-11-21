-- AlterTable
ALTER TABLE `bookings` ADD COLUMN `photoReleaseAt` DATETIME(3) NULL,
    ADD COLUMN `photoReleaseVersion` VARCHAR(20) NULL;

-- AlterTable
ALTER TABLE `password_reset_tokens` ADD COLUMN `purpose` ENUM('RESET', 'INVITE') NOT NULL DEFAULT 'RESET';

-- AlterTable
ALTER TABLE `users` ADD COLUMN `deletedAt` DATETIME(3) NULL,
    ADD COLUMN `lastSeenAt` DATETIME(3) NULL;

-- CreateIndex
CREATE INDEX `activity_events_actorType_actorId_createdAt_idx` ON `activity_events`(`actorType`, `actorId`, `createdAt`);

-- CreateTable
CREATE TABLE `password_reset_requests` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `keyHash` CHAR(64) NOT NULL,
    `userId` INTEGER NULL,
    `outboxId` INTEGER NULL,
    `source` ENUM('SELF', 'ADMIN') NOT NULL DEFAULT 'SELF',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `password_reset_requests_keyHash_createdAt_idx`(`keyHash`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


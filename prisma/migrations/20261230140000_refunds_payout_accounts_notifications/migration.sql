-- Refund requests carry a contact for the admin, and an unread mark for the admin bell.
ALTER TABLE `Dispute` ADD COLUMN `contact` VARCHAR(160) NOT NULL,
    ADD COLUMN `seenAt` DATETIME(3) NULL;

-- Payout account types are names from the admin's list instead of a fixed set.
ALTER TABLE `Payout` MODIFY `method` VARCHAR(60) NOT NULL,
    DROP COLUMN `bankName`;
ALTER TABLE `SellerProfile` MODIFY `payoutMethod` VARCHAR(60) NULL,
    DROP COLUMN `payoutBankName`;

-- CreateTable
CREATE TABLE `Notification` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `body` VARCHAR(400) NOT NULL,
    `href` VARCHAR(200) NOT NULL,
    `readAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Notification_userId_readAt_idx`(`userId`, `readAt`),
    INDEX `Notification_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

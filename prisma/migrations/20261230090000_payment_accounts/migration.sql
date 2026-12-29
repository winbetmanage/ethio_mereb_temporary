-- AlterTable
ALTER TABLE `Order` MODIFY `paymentMethod` ENUM('TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CHAPA', 'STRIPE', 'TELEBIRR_AUTO', 'MPESA') NULL;

-- AlterTable
ALTER TABLE `Payment` ADD COLUMN `accountId` VARCHAR(191) NULL,
    ADD COLUMN `accountName` VARCHAR(160) NULL,
    ADD COLUMN `accountNumber` VARCHAR(64) NULL,
    ADD COLUMN `accountProvider` VARCHAR(60) NULL,
    ADD COLUMN `seenAt` DATETIME(3) NULL,
    MODIFY `method` ENUM('TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CHAPA', 'STRIPE', 'TELEBIRR_AUTO', 'MPESA') NOT NULL,
    MODIFY `transactionRef` VARCHAR(120) NULL,
    MODIFY `receiptFileId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `PaymentAccount` (
    `id` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(60) NOT NULL,
    `accountName` VARCHAR(160) NOT NULL,
    `accountNumber` VARCHAR(64) NOT NULL,
    `isVisible` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PaymentAccount_isVisible_createdAt_idx`(`isVisible`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `PaymentAccount`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

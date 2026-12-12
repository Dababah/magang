-- CreateTable
CREATE TABLE `business_areas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kode` VARCHAR(20) NOT NULL,
    `nama` VARCHAR(150) NOT NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `business_areas_kode_key`(`kode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employees` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nipp` VARCHAR(30) NOT NULL,
    `nama_lengkap` VARCHAR(150) NOT NULL,
    `jabatan` VARCHAR(150) NOT NULL,
    `tempat_kedudukan` VARCHAR(150) NOT NULL,
    `business_area_id` INTEGER NOT NULL,
    `atasan_id` INTEGER NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `employees_nipp_key`(`nipp`),
    INDEX `employees_atasan_id_idx`(`atasan_id`),
    INDEX `employees_business_area_id_idx`(`business_area_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `employee_id` INTEGER NOT NULL,
    `email` VARCHAR(190) NULL,
    `password_hash` VARCHAR(200) NOT NULL,
    `role` ENUM('PEKERJA', 'ATASAN', 'ADMIN_TI', 'SUPER_ADMIN') NOT NULL DEFAULT 'PEKERJA',
    `aktif` BOOLEAN NOT NULL DEFAULT true,
    `failed_attempts` INTEGER NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `dibuat_pada` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `users_employee_id_key`(`employee_id`),
    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sessions` (
    `id` VARCHAR(64) NOT NULL,
    `user_id` INTEGER NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `dibuat_pada` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `sessions_user_id_idx`(`user_id`),
    INDEX `sessions_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `form_versions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nomor_dokumen` VARCHAR(60) NOT NULL,
    `versi` VARCHAR(20) NOT NULL,
    `tanggal_terbit` DATETIME(3) NOT NULL,
    `teks_ketentuan` LONGTEXT NOT NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `statements` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `no_ref` VARCHAR(40) NULL,
    `tanggal` DATETIME(3) NOT NULL,
    `pekerja_id` INTEGER NOT NULL,
    `form_version_id` INTEGER NOT NULL,
    `nama_lengkap` VARCHAR(150) NOT NULL,
    `nipp` VARCHAR(30) NOT NULL,
    `jabatan` VARCHAR(150) NOT NULL,
    `tempat_kedudukan` VARCHAR(150) NOT NULL,
    `business_area` VARCHAR(150) NOT NULL,
    `alasan` TEXT NOT NULL,
    `status` ENUM('DRAFT', 'DIAJUKAN', 'DISETUJUI_ATASAN', 'DISETUJUI_TI', 'SELESAI', 'DITOLAK') NOT NULL DEFAULT 'DRAFT',
    `diajukan_pada` DATETIME(3) NULL,
    `dibuat_pada` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `diubah_pada` DATETIME(3) NOT NULL,

    UNIQUE INDEX `statements_no_ref_key`(`no_ref`),
    INDEX `statements_pekerja_id_status_idx`(`pekerja_id`, `status`),
    INDEX `statements_tanggal_idx`(`tanggal`),
    INDEX `statements_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attachments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `statement_id` INTEGER NOT NULL,
    `jenis` ENUM('PENDUKUNG', 'DOKUMEN_TTD') NOT NULL DEFAULT 'PENDUKUNG',
    `nama_file` VARCHAR(255) NOT NULL,
    `tipe_mime` VARCHAR(100) NOT NULL,
    `ukuran` INTEGER NOT NULL,
    `file_path` VARCHAR(500) NOT NULL,
    `uploaded_by` INTEGER NOT NULL,
    `dibuat_pada` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `attachments_statement_id_idx`(`statement_id`),
    INDEX `attachments_uploaded_by_idx`(`uploaded_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `approvals` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `statement_id` INTEGER NOT NULL,
    `tahap` INTEGER NOT NULL,
    `approver_id` INTEGER NOT NULL,
    `keputusan` ENUM('SETUJU', 'TOLAK') NOT NULL,
    `catatan` TEXT NULL,
    `waktu` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `approvals_statement_id_idx`(`statement_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NULL,
    `aksi` VARCHAR(60) NOT NULL,
    `entitas` VARCHAR(60) NOT NULL,
    `entitas_id` VARCHAR(60) NULL,
    `data_sebelum` JSON NULL,
    `data_sesudah` JSON NULL,
    `ip` VARCHAR(64) NULL,
    `waktu` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_entitas_entitas_id_idx`(`entitas`, `entitas_id`),
    INDEX `audit_logs_waktu_idx`(`waktu`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ref_counters` (
    `tahun` INTEGER NOT NULL,
    `bulan` INTEGER NOT NULL,
    `urutan_terakhir` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`tahun`, `bulan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_business_area_id_fkey` FOREIGN KEY (`business_area_id`) REFERENCES `business_areas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_atasan_id_fkey` FOREIGN KEY (`atasan_id`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_employee_id_fkey` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `statements` ADD CONSTRAINT `statements_pekerja_id_fkey` FOREIGN KEY (`pekerja_id`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `statements` ADD CONSTRAINT `statements_form_version_id_fkey` FOREIGN KEY (`form_version_id`) REFERENCES `form_versions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attachments` ADD CONSTRAINT `attachments_statement_id_fkey` FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attachments` ADD CONSTRAINT `attachments_uploaded_by_fkey` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `approvals` ADD CONSTRAINT `approvals_statement_id_fkey` FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `approvals` ADD CONSTRAINT `approvals_approver_id_fkey` FOREIGN KEY (`approver_id`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

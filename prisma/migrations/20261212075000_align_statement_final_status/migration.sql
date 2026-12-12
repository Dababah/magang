UPDATE `statements`
SET `status` = 'SELESAI'
WHERE `status` = 'DISETUJUI_TI';

ALTER TABLE `statements`
MODIFY `status` ENUM(
  'DRAFT',
  'DIAJUKAN',
  'DISETUJUI_ATASAN',
  'SELESAI',
  'DITOLAK'
) NOT NULL DEFAULT 'DRAFT';

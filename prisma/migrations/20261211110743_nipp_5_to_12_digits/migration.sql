ALTER TABLE `employees`
  MODIFY `nipp` VARCHAR(12) NOT NULL,
  ADD CONSTRAINT `chk_employees_nipp_format`
  CHECK (`nipp` REGEXP '^[0-9]{5,12}$');

ALTER TABLE `statements`
  MODIFY `nipp` VARCHAR(12) NOT NULL,
  ADD CONSTRAINT `chk_statements_nipp_format`
  CHECK (`nipp` REGEXP '^[0-9]{5,12}$');

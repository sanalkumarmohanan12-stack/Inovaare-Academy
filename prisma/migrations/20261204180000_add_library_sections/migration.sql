-- CreateEnum
CREATE TYPE "LibrarySection" AS ENUM ('COMPLIANCE', 'PRODUCT');

-- AlterTable
ALTER TABLE "product" ADD COLUMN "section" "LibrarySection" NOT NULL DEFAULT 'PRODUCT';

-- The compliance trainings for employees
INSERT INTO "product" ("id", "slug", "name", "section", "order") VALUES
  ('hipaa', 'hipaa', 'HIPAA', 'COMPLIANCE', 1),
  ('fraud-waste-and-abuse', 'fraud-waste-and-abuse', 'Fraud, Waste and Abuse', 'COMPLIANCE', 2),
  ('information-security', 'information-security', 'Information Security', 'COMPLIANCE', 3),
  ('posh', 'posh', 'POSH', 'COMPLIANCE', 4),
  ('general-compliance', 'general-compliance', 'General Compliance', 'COMPLIANCE', 5),
  ('code-of-conduct', 'code-of-conduct', 'Code of Conduct', 'COMPLIANCE', 6),
  ('data-privacy', 'data-privacy', 'Data Privacy', 'COMPLIANCE', 7),
  ('anti-bribery', 'anti-bribery', 'Anti-Bribery', 'COMPLIANCE', 8),
  ('reporting-concerns', 'reporting-concerns', 'Reporting Concerns', 'COMPLIANCE', 9),
  ('responsible-use-of-ai', 'responsible-use-of-ai', 'Responsible Use of AI', 'COMPLIANCE', 10),
  ('business-continuity', 'business-continuity', 'Business Continuity', 'COMPLIANCE', 11),
  ('workplace-safety', 'workplace-safety', 'Workplace Safety', 'COMPLIANCE', 12);

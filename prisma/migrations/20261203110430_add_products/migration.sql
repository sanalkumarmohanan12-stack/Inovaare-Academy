-- CreateTable
CREATE TABLE "product" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "product_slug_key" ON "product"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "product_name_key" ON "product"("name");

-- The Inovaare products
INSERT INTO "product" ("id", "slug", "name", "order") VALUES
  ('delegation-oversight', 'delegation-oversight', 'Delegation Oversight', 1),
  ('policy-and-procedures', 'policy-and-procedures', 'Policy and Procedures', 2),
  ('regulatory-library', 'regulatory-library', 'Regulatory Library', 3),
  ('universe-management-system', 'universe-management-system', 'Universe Management System', 4),
  ('internal-audit', 'internal-audit', 'Internal Audit', 5),
  ('external-audit', 'external-audit', 'External Audit', 6),
  ('conflict-of-interest', 'conflict-of-interest', 'Conflict of Interest', 7),
  ('disaster-declaration', 'disaster-declaration', 'Disaster Declaration', 8),
  ('risk-management', 'risk-management', 'Risk Management', 9),
  ('kpi-monitoring', 'kpi-monitoring', 'KPI Monitoring', 10),
  ('calendar-central', 'calendar-central', 'Calendar Central', 11),
  ('designer-studio', 'designer-studio', 'Designer Studio', 12),
  ('pqi', 'pqi', 'PQI', 13),
  ('appeals-and-grievances', 'appeals-and-grievances', 'Appeals and Grievances', 14);

-- AlterTable: the only course so far is the Appeals and Grievances sample.
ALTER TABLE "course" ADD COLUMN "productId" TEXT;
UPDATE "course" SET "productId" = 'appeals-and-grievances'
WHERE "slug" = 'appeals-and-grievances-essentials';
ALTER TABLE "course" ALTER COLUMN "productId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "course_productId_idx" ON "course"("productId");

-- AddForeignKey
ALTER TABLE "course" ADD CONSTRAINT "course_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

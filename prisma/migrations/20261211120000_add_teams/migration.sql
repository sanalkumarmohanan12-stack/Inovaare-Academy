-- Teams: employees' departments, designations and managers. Admins edit the list of departments.
-- AlterTable
ALTER TABLE "user" ADD COLUMN     "departmentId" TEXT,
ADD COLUMN     "designation" TEXT,
ADD COLUMN     "isManager" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "managerEmail" TEXT,
ADD COLUMN     "managerId" TEXT,
ADD COLUMN     "teamSetAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "department" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "department_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "department_name_key" ON "department"("name");

-- CreateIndex
CREATE INDEX "user_managerId_idx" ON "user"("managerId");

-- CreateIndex
CREATE INDEX "user_managerEmail_idx" ON "user"("managerEmail");

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Inovaare's departments, to start with.
INSERT INTO "department" ("id", "name", "order") VALUES
  ('dept_development', 'Development', 1),
  ('dept_platform', 'Platform', 2),
  ('dept_implementation', 'Implementation', 3),
  ('dept_sales', 'Sales', 4),
  ('dept_marketing', 'Marketing', 5),
  ('dept_product', 'Product Management', 6),
  ('dept_support', 'Support and CSM', 7),
  ('dept_devops', 'DevOps', 8),
  ('dept_hr', 'HR', 9),
  ('dept_finance', 'Finance', 10);

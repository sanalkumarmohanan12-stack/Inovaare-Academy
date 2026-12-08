-- AlterTable
ALTER TABLE "product" ADD COLUMN     "cover" TEXT,
ADD COLUMN     "disabled" BOOLEAN NOT NULL DEFAULT false;


-- AlterEnum
ALTER TYPE "CourseKind" ADD VALUE 'ASSESSMENT';

-- AlterTable
ALTER TABLE "lesson" ADD COLUMN     "tries" INTEGER;

-- AlterTable
ALTER TABLE "training" ADD COLUMN     "signature" TEXT,
ADD COLUMN     "signer" TEXT,
ADD COLUMN     "signerTitle" TEXT;

-- CreateTable
CREATE TABLE "certificate" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "trainingId" TEXT,
    "learnerName" TEXT NOT NULL,
    "trainingName" TEXT NOT NULL,
    "correct" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "signer" TEXT,
    "signerTitle" TEXT,
    "signature" TEXT,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "certificate_userId_productId_key" ON "certificate"("userId", "productId");

-- AddForeignKey
ALTER TABLE "certificate" ADD CONSTRAINT "certificate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificate" ADD CONSTRAINT "certificate_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificate" ADD CONSTRAINT "certificate_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "training"("id") ON DELETE SET NULL ON UPDATE CASCADE;


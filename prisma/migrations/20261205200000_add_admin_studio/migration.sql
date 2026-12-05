-- CreateEnum
CREATE TYPE "StudioJobKind" AS ENUM ('PLAN', 'VOICE', 'ANIMATION', 'INSTRUCTOR');

-- CreateEnum
CREATE TYPE "StudioJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'DONE', 'FAILED');

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "hidden" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "icon" TEXT;

-- CreateTable
CREATE TABLE "training" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "draft" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "courseId" TEXT,
    "publishedVersion" INTEGER,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "training_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_release" (
    "id" TEXT NOT NULL,
    "trainingId" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "publishedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_release_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "studio_job" (
    "id" TEXT NOT NULL,
    "kind" "StudioJobKind" NOT NULL,
    "status" "StudioJobStatus" NOT NULL DEFAULT 'QUEUED',
    "trainingId" TEXT,
    "topicId" TEXT,
    "input" JSONB NOT NULL,
    "output" JSONB,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "externalId" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "beatAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "used" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "studio_job_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "training_productId_key" ON "training"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "training_courseId_key" ON "training"("courseId");

-- CreateIndex
CREATE INDEX "training_release_trainingId_createdAt_idx" ON "training_release"("trainingId", "createdAt");

-- CreateIndex
CREATE INDEX "studio_job_status_createdAt_idx" ON "studio_job"("status", "createdAt");

-- CreateIndex
CREATE INDEX "studio_job_trainingId_kind_idx" ON "studio_job"("trainingId", "kind");

-- AddForeignKey
ALTER TABLE "training" ADD CONSTRAINT "training_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training" ADD CONSTRAINT "training_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_release" ADD CONSTRAINT "training_release_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "training"("id") ON DELETE CASCADE ON UPDATE CASCADE;


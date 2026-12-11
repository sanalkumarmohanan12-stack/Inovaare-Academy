-- Notifications from the admin page: new trainings, and trainings assigned with a due date.
-- CreateEnum
CREATE TYPE "NoticeKind" AS ENUM ('LAUNCH', 'ASSIGNMENT');

-- CreateTable
CREATE TABLE "notice" (
    "id" TEXT NOT NULL,
    "kind" "NoticeKind" NOT NULL,
    "productId" TEXT NOT NULL,
    "message" TEXT,
    "dueAt" TIMESTAMP(3),
    "sentTo" TEXT NOT NULL,
    "sentById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notice_delivery" (
    "id" TEXT NOT NULL,
    "noticeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emailedAt" TIMESTAMP(3),
    "emailProblem" TEXT,
    "openedAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notice_delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignment" (
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "noticeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assignment_pkey" PRIMARY KEY ("userId","productId")
);

-- CreateIndex
CREATE INDEX "notice_createdAt_idx" ON "notice"("createdAt");

-- CreateIndex
CREATE INDEX "notice_delivery_userId_createdAt_idx" ON "notice_delivery"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "notice_delivery_noticeId_userId_key" ON "notice_delivery"("noticeId", "userId");

-- CreateIndex
CREATE INDEX "assignment_dueAt_idx" ON "assignment"("dueAt");

-- AddForeignKey
ALTER TABLE "notice" ADD CONSTRAINT "notice_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notice" ADD CONSTRAINT "notice_sentById_fkey" FOREIGN KEY ("sentById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notice_delivery" ADD CONSTRAINT "notice_delivery_noticeId_fkey" FOREIGN KEY ("noticeId") REFERENCES "notice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notice_delivery" ADD CONSTRAINT "notice_delivery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment" ADD CONSTRAINT "assignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment" ADD CONSTRAINT "assignment_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment" ADD CONSTRAINT "assignment_noticeId_fkey" FOREIGN KEY ("noticeId") REFERENCES "notice"("id") ON DELETE SET NULL ON UPDATE CASCADE;


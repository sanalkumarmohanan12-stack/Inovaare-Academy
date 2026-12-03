-- CreateTable
CREATE TABLE "novi_question" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "novi_question_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "novi_question_userId_createdAt_idx" ON "novi_question"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "novi_question" ADD CONSTRAINT "novi_question_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "novi_speech" (
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "characters" INTEGER NOT NULL,

    CONSTRAINT "novi_speech_pkey" PRIMARY KEY ("userId","day")
);

-- AddForeignKey
ALTER TABLE "novi_speech" ADD CONSTRAINT "novi_speech_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

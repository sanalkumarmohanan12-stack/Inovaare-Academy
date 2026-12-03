-- CreateEnum
CREATE TYPE "StepKind" AS ENUM ('CARD', 'LOOK', 'CLICK');

-- AlterTable
ALTER TABLE "lesson" ADD COLUMN     "role" TEXT;

-- AlterTable
ALTER TABLE "lesson_section" ADD COLUMN     "audio" TEXT,
ADD COLUMN     "audioMs" INTEGER,
ADD COLUMN     "bullets" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "image" TEXT,
ADD COLUMN     "imageHeight" INTEGER,
ADD COLUMN     "imageWidth" INTEGER,
ADD COLUMN     "kind" "StepKind" NOT NULL DEFAULT 'CARD',
ADD COLUMN     "note" TEXT,
ADD COLUMN     "target" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[];

-- NOVI teaches the product training. The recordings introduce the speaker as NOVI.
INSERT INTO "instructor" ("id", "slug", "name", "title", "persona", "language")
VALUES ('novi', 'novi', 'NOVI', 'Product Training Guide',
  'You are friendly, patient and clear. You explain Inovaare''s products one step at a time, in plain words, the way a helpful colleague would.',
  'en')
ON CONFLICT ("slug") DO NOTHING;

-- CreateEnum
CREATE TYPE "CourseKind" AS ENUM ('INTRODUCTION', 'WALKTHROUGH');

-- CreateEnum
CREATE TYPE "CardLayout" AS ENUM ('POINTS', 'CHAIN', 'CYCLE', 'GRID');

-- AlterTable
ALTER TABLE "course" ADD COLUMN     "kind" "CourseKind" NOT NULL DEFAULT 'WALKTHROUGH';

-- AlterTable
ALTER TABLE "lesson_section" ADD COLUMN     "layout" "CardLayout" NOT NULL DEFAULT 'POINTS';

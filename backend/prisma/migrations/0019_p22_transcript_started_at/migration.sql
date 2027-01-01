-- Additive: one nullable column, no backfill.
ALTER TABLE "Lecture" ADD COLUMN "transcriptStartedAt" TIMESTAMP(3);

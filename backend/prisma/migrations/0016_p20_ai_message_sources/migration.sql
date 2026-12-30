-- Additive: keep which model wrote a reply and what it cited.
ALTER TABLE "AiMessage" ADD COLUMN "citations" JSONB,
ADD COLUMN "model" TEXT;

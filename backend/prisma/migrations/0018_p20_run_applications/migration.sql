-- A learner's application for a course run. Additive: one enum, one new table.
-- CreateEnum
CREATE TYPE "RunApplicationStatus" AS ENUM ('PENDING', 'WAITLISTED', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "RunApplication" (
    "id" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "status" "RunApplicationStatus" NOT NULL,
    "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,

    CONSTRAINT "RunApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RunApplication_offeringId_status_queuedAt_idx" ON "RunApplication"("offeringId", "status", "queuedAt");

-- CreateIndex
CREATE UNIQUE INDEX "RunApplication_studentId_offeringId_key" ON "RunApplication"("studentId", "offeringId");

-- AddForeignKey
ALTER TABLE "RunApplication" ADD CONSTRAINT "RunApplication_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "CourseOffering"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RunApplication" ADD CONSTRAINT "RunApplication_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AlterTable
ALTER TABLE "AttendanceSession" ADD COLUMN     "courseSessionId" TEXT;

-- CreateTable
CREATE TABLE "CourseSession" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "facilityId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "room" TEXT,
    "link" TEXT,
    "topic" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CourseSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CourseSession_offeringId_startsAt_idx" ON "CourseSession"("offeringId", "startsAt");

-- CreateIndex
CREATE INDEX "CourseSession_trainerId_startsAt_idx" ON "CourseSession"("trainerId", "startsAt");

-- CreateIndex
CREATE INDEX "CourseSession_facilityId_startsAt_idx" ON "CourseSession"("facilityId", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "AttendanceSession_courseSessionId_key" ON "AttendanceSession"("courseSessionId");

-- AddForeignKey
ALTER TABLE "CourseSession" ADD CONSTRAINT "CourseSession_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseSession" ADD CONSTRAINT "CourseSession_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "CourseOffering"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseSession" ADD CONSTRAINT "CourseSession_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseSession" ADD CONSTRAINT "CourseSession_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "Facility"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceSession" ADD CONSTRAINT "AttendanceSession_courseSessionId_fkey" FOREIGN KEY ("courseSessionId") REFERENCES "CourseSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Written by hand (Prisma does not model these). btree_gist is already installed by 0004.
ALTER TABLE "CourseSession"
    ADD CONSTRAINT "CourseSession_interval_valid" CHECK ("endsAt" > "startsAt");

-- A trainer cannot be in two live sessions at once within one institution.
ALTER TABLE "CourseSession"
    ADD CONSTRAINT "CourseSession_trainer_no_overlap"
    EXCLUDE USING gist (
        "institutionId" WITH =,
        "trainerId" WITH =,
        tsrange("startsAt", "endsAt") WITH &&
    ) WHERE ("cancelledAt" IS NULL);

ALTER TABLE "CourseSession"
    ADD CONSTRAINT "CourseSession_facility_no_overlap"
    EXCLUDE USING gist (
        "facilityId" WITH =,
        tsrange("startsAt", "endsAt") WITH &&
    ) WHERE ("cancelledAt" IS NULL AND "facilityId" IS NOT NULL);

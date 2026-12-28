-- AlterTable
ALTER TABLE "CourseOffering" ADD COLUMN     "minAttendancePct" INTEGER;

-- CreateTable
CREATE TABLE "RunCertificate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "holderName" TEXT NOT NULL,
    "courseName" TEXT NOT NULL,
    "institutionName" TEXT NOT NULL,
    "runStartsAt" TIMESTAMP(3),
    "runEndsAt" TIMESTAMP(3),
    "attendancePct" INTEGER NOT NULL,
    "minAttendancePct" INTEGER NOT NULL,
    "sessionCount" INTEGER NOT NULL,
    "standing" JSONB NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuedById" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "revokedById" TEXT,
    "revokeReason" TEXT,

    CONSTRAINT "RunCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RunCertificate_code_key" ON "RunCertificate"("code");

-- CreateIndex
CREATE INDEX "RunCertificate_offeringId_studentId_idx" ON "RunCertificate"("offeringId", "studentId");

-- CreateIndex
CREATE INDEX "RunCertificate_studentId_idx" ON "RunCertificate"("studentId");

-- CreateIndex
CREATE INDEX "RunCertificate_institutionId_idx" ON "RunCertificate"("institutionId");

-- AddForeignKey
ALTER TABLE "RunCertificate" ADD CONSTRAINT "RunCertificate_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RunCertificate" ADD CONSTRAINT "RunCertificate_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "CourseOffering"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RunCertificate" ADD CONSTRAINT "RunCertificate_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- At most one certificate in force per run and student; a revoked one may be reissued.
CREATE UNIQUE INDEX "RunCertificate_active_key" ON "RunCertificate"("offeringId", "studentId") WHERE "revokedAt" IS NULL;

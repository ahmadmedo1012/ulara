-- P19: the platform owner's check of a recorded licence. Additive and nullable.
ALTER TABLE "OperationalLicense" ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ADD COLUMN     "verifiedById" TEXT;

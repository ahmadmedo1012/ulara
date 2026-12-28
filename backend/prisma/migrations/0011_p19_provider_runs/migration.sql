-- CreateEnum
CREATE TYPE "DeliveryMode" AS ENUM ('IN_PERSON', 'ONLINE', 'HYBRID');

-- CreateEnum
CREATE TYPE "RunVisibility" AS ENUM ('PRIVATE', 'UNLISTED', 'PUBLIC');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('DRAFT', 'OPEN', 'CLOSED', 'CANCELLED');

-- AlterTable
ALTER TABLE "TeacherProfile" ALTER COLUMN "departmentId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Course" ALTER COLUMN "departmentId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "CourseOffering" ADD COLUMN     "deliveryMode" "DeliveryMode",
ADD COLUMN     "endsAt" TIMESTAMP(3),
ADD COLUMN     "priceMillimes" INTEGER,
ADD COLUMN     "registrationClosesAt" TIMESTAMP(3),
ADD COLUMN     "registrationOpensAt" TIMESTAMP(3),
ADD COLUMN     "runStatus" "RunStatus",
ADD COLUMN     "startsAt" TIMESTAMP(3),
ADD COLUMN     "visibility" "RunVisibility" NOT NULL DEFAULT 'PRIVATE';


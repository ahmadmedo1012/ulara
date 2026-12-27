import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';
import { AUTO_ATTENDANCE_NOTE } from './risk.js';

export interface UnrecordedAbsences {
  sessionId: string;
  date: Date;
  count: number;
}

/**
 * The absences no AttendanceRecord row holds, per session: enrolled students
 * with no mark in a session that counts for them (the rule of
 * sessionCountsFor, in SQL). Course, institution and platform rollups add
 * these to their ABSENT counts so they agree with the roster.
 * `where` may use s (session), o (offering) and c (course).
 */
export function unrecordedAbsences(
  db: Pick<PrismaClient, '$queryRaw'>,
  where: Prisma.Sql = Prisma.sql`TRUE`,
): Promise<UnrecordedAbsences[]> {
  // Per session: enrolled minus enrolled-with-a-mark. An anti-join over every
  // (session, student) pair walks the whole record index, so its cost grows
  // with the platform rather than with the sessions asked for.
  return db.$queryRaw<UnrecordedAbsences[]>`
    WITH x AS (
      SELECT s."id", s."date", s."offeringId"
      FROM "AttendanceSession" s
      JOIN "CourseOffering" o ON o."id" = s."offeringId"
      JOIN "Course" c ON c."id" = o."courseId"
      WHERE ${where}
        AND (NOT EXISTS (SELECT 1 FROM "AttendanceRecord" r WHERE r."sessionId" = s."id")
          OR EXISTS (SELECT 1 FROM "AttendanceRecord" r
                     WHERE r."sessionId" = s."id" AND r."notes" IS DISTINCT FROM ${AUTO_ATTENDANCE_NOTE}))
    ), enrolled AS (
      SELECT "offeringId", COUNT(*) AS "total" FROM "Enrollment"
      WHERE "offeringId" IN (SELECT "offeringId" FROM x)
      GROUP BY "offeringId"
    ), marked AS (
      SELECT x."id", COUNT(*) AS "total"
      FROM x
      JOIN "AttendanceRecord" r ON r."sessionId" = x."id"
      JOIN "Enrollment" e ON e."offeringId" = x."offeringId" AND e."studentId" = r."studentId"
      GROUP BY x."id"
    )
    SELECT x."id" AS "sessionId", x."date" AS "date",
           (enrolled."total" - COALESCE(marked."total", 0))::int AS "count"
    FROM x
    JOIN enrolled ON enrolled."offeringId" = x."offeringId"
    LEFT JOIN marked ON marked."id" = x."id"
    WHERE enrolled."total" > COALESCE(marked."total", 0)`;
}

export function totalAbsences(rows: readonly UnrecordedAbsences[]): number {
  return rows.reduce((sum, row) => sum + row.count, 0);
}

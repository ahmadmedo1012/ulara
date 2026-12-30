/** Certificates of attendance: the learner's own list and the public code check. */
import { get } from "./client";

export interface MyRunCertificate {
  id: string;
  code: string;
  courseName: string;
  institutionName: string;
  issuedAt: string;
  revokedAt: string | null;
}

export interface CheckedCertificate {
  holderName: string;
  courseName: string;
  institutionName: string;
  runStartsAt: string | null;
  runEndsAt: string | null;
  issuedAt: string;
  revokedAt: string | null;
  status: "VALID" | "REVOKED";
  providerSuspended?: boolean;
  licenceVerifiedAtIssue?: boolean;
}

export const certificatesApi = {
  mine: () => get<MyRunCertificate[]>("/me/attendance-certificates"),
  verify: (code: string) => get<CheckedCertificate>(`/certificates/verify/${encodeURIComponent(code)}`),
};

export const formatCertificateCode = (code: string) => code.match(/.{1,4}/g)?.join("-") ?? code;
export const normalizeCertificateCode = (input: string) => input.replace(/[\s-]/g, "").toUpperCase();

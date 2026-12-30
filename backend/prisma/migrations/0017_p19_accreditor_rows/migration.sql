-- P19: two accreditor rows, approved by the owner on 2026-12-30 (Telegram 313546188).
-- Additive and repeatable. Names as each body publishes them (qacc.gov.ly, lqac.org.ly).
-- A registry entry says the body exists, not where its accreditation is valid.
INSERT INTO "RegulatoryAuthority" ("id", "code", "nameAr", "nameEn", "kind")
VALUES
  ('cp19authorityqacc', 'QACC', 'المركز الوطني لضمان الجودة والاعتماد', 'Quality Assurance & Professional Certification Center', 'NATIONAL_CENTER'),
  ('cp19authoritylibyancomm', 'LIBYAN_QA_COMMISSION', 'الهيئة الليبية لضمان الجودة واعتماد المؤسسات التعليمية والتدريبية', 'The Libyan Commission for Quality Assurance Education and Accreditation of Educational and Training Institutions', 'GOVERNMENTAL')
ON CONFLICT ("code") DO NOTHING;

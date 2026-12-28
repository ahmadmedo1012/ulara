-- P19: one catalog row, approved by the owner on 2026-12-28 (Telegram 291764884).
-- Additive and repeatable. No legal basis or licensing authority is recorded:
-- who licenses private training centres is not settled.
INSERT INTO "InstitutionType" ("id", "code", "sector", "nameAr", "nameEn", "isIndependentLegalPersonality")
VALUES ('cp19privatetrainingprovider', 'PRIVATE_TRAINING_PROVIDER', 'TECHNICAL_VOCATIONAL_PROFESSIONAL',
        'مزوّد تدريب خاص', 'Private training provider', true)
ON CONFLICT ("code") DO NOTHING;

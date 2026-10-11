ALTER TABLE "projects" ADD COLUMN "connections" JSONB;

UPDATE "projects"
SET "connections" = "design" -> 'connectionProfiles'
WHERE "design" IS NOT NULL
  AND "design" ? 'connectionProfiles';

UPDATE "projects"
SET "design" = "design" - 'connectionProfiles'
WHERE "design" IS NOT NULL
  AND "design" ? 'connectionProfiles';

-- The Elevate team's own department: its members can be given admin access.
INSERT INTO "department" ("id", "name", "order") VALUES ('dept_elevate', 'Elevate', 0)
ON CONFLICT ("name") DO UPDATE SET "id" = "department"."id";

-- The super admin, who gives and takes away admin access.
UPDATE "user" SET "role" = 'SUPER_ADMIN' WHERE lower("email") = 'sanal.mohanan@gmail.com';

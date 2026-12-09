-- An admin can remove a customer's access. Their progress and certificates stay.
ALTER TABLE "user" ADD COLUMN "accessRemovedAt" TIMESTAMP(3);

CREATE TABLE "EmbedAuthTransaction" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "challenge" TEXT NOT NULL,
  "site" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "userId" TEXT,
  "oauthApprovalHash" TEXT,
  "oauthApprovalUserId" TEXT,
  "registrationHash" TEXT,
  "registrationToken" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "EmbedAuthTransaction_expiresAt_idx" ON "EmbedAuthTransaction"("expiresAt");
CREATE TABLE "OAuthAttempt" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "proofHash" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "embedId" TEXT,
  "linkEmail" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "OAuthAttempt_expiresAt_idx" ON "OAuthAttempt"("expiresAt");

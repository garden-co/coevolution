import { acceptDeviceAccounts, createJazz, perBranch, vercel } from "jazz-tools/backend";
import { app } from "./jazz.generated";
import permissions from "./jazz.permissions.json" with { type: "json" };

// Everyone plays as a guest: a device account whose key lives in their browser.
export const jazz = createJazz({
  app,
  permissions,
  store: vercel({
    blobs: "sqlite",
    namespace: ({ environment, branch }) =>
      environment === "production" ? "production" : perBranch(branch),
    region: "iad1",
  }),
  authenticate: acceptDeviceAccounts,
  publicUrl: process.env.VERCEL
    ? [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL]
        .filter(Boolean)
        .map((host) => `https://${host}/jazz`)
    : undefined,
});

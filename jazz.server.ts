import { acceptDeviceAccounts, createJazz, files, sqlite } from "jazz-tools/backend";
import { app } from "./jazz.generated";
import permissions from "./jazz.permissions.json" with { type: "json" };

// Jazz runs inside the world server, with its data on the server's disk.
// Everyone plays as a guest: a device account whose key lives in their browser.
export const jazz = createJazz({
  app,
  permissions,
  store: sqlite({ path: `${process.env.DATA_DIR ?? "./data"}/jazz`, blobs: files() }),
  authenticate: acceptDeviceAccounts,
  publicUrl: process.env.PUBLIC_URL ? [`${process.env.PUBLIC_URL.replace(/\/$/, "")}/jazz`] : undefined,
});

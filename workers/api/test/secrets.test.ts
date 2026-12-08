/**
 * resolveEnv reports why an optional secret is unset, and the S3 presign error
 * names it. Run with `node --test test/secrets.test.ts`.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Bindings, Env } from "../src/core.ts";
import { resolveEnv } from "../src/secrets.ts";
import { presignPutUrl } from "../src/services.ts";

const store = (value: string | (() => never)): SecretsStoreSecret =>
  ({ get: async () => (typeof value === "function" ? value() : value) }) as unknown as SecretsStoreSecret;

function bindings(accessKey: SecretsStoreSecret, secretKey: SecretsStoreSecret): Bindings {
  const filler = store("x");
  return {
    ENVIRONMENT: "staging",
    S3_ENDPOINT: "https://abc.r2.cloudflarestorage.com",
    S3_REGION: "auto",
    S3_BUCKET_NAME: "elek-staging-assets",
    JWT_PRIVATE_KEY: filler,
    JWT_PUBLIC_KEY: filler,
    GOOGLE_CLIENT_ID: filler,
    APPLE_CLIENT_ID: filler,
    S3_ACCESS_KEY_ID: accessKey,
    S3_SECRET_ACCESS_KEY: secretKey,
    FCM_SERVICE_ACCOUNT_JSON: filler,
    MAILJET_API_KEY: filler,
    MAILJET_API_SECRET: filler,
    MAILJET_DEFAULT_FROM_EMAIL: filler,
    MAILJET_DEFAULT_FROM_NAME: filler,
  } as unknown as Bindings;
}

describe("secrets store", () => {
  it("presigns when both S3 secrets are set", async () => {
    const env: Env = await resolveEnv(bindings(store("AKID"), store("SECRET")));
    const url = await presignPutUrl(env, "user/u/i.jpg");
    assert.match(url, /X-Amz-Signature=/);
  });

  it("names the placeholder and a failed read in the 503", async () => {
    const env = await resolveEnv(
      bindings(store("unset"), store(() => {
        throw new Error("secret not found");
      })),
    );
    await assert.rejects(
      presignPutUrl(env, "user/u/i.jpg"),
      (error: Error) =>
        error.message.includes('S3_ACCESS_KEY_ID (the store holds the "unset" placeholder)') &&
        error.message.includes("S3_SECRET_ACCESS_KEY (reading the store failed: secret not found)"),
    );
  });
});

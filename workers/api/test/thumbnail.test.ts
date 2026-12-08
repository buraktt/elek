/**
 * Thumbnails of profile images: finalizing an upload reads the object from the
 * bucket, resizes it with the Images binding and writes `<name>_t.jpg` next to it.
 *
 * Run with `node --test test/thumbnail.test.ts`.
 */
import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { verifyAccessToken } from "../src/auth.ts";
import type { Env } from "../src/core.ts";
import { registerAuth } from "../src/routes/auth.ts";
import { registerUsers } from "../src/routes/users.ts";
import { thumbnailKey } from "../src/services.ts";
import { generateJwtKeys, installFetch, World } from "./fake-d1.ts";
import { TestRouter } from "./harness.ts";

const world = new World();
const keys = await generateJwtKeys();
const restore = installFetch(world);
after(() => restore());
beforeEach(() => world.reset());

/** A fake Images binding: the "thumbnail" is the input bytes prefixed with `thumb:`. */
function fakeImages(calls: unknown[]): ImagesBinding {
  return {
    input: (stream: ReadableStream<Uint8Array>) => ({
      transform: (options: unknown) => {
        calls.push(options);
        return {
          output: async () => {
            const original = new Uint8Array(await new Response(stream).arrayBuffer());
            const bytes = new Uint8Array([...new TextEncoder().encode("thumb:"), ...original]);
            return { response: () => new Response(bytes) };
          },
        };
      },
    }),
  } as unknown as ImagesBinding;
}

async function setup(images: ImagesBinding | undefined): Promise<{ app: TestRouter; userId: string }> {
  const env: Env = {
    ...world.env(),
    JWT_PRIVATE_KEY: keys.privateKey,
    JWT_PUBLIC_KEY: keys.publicKey,
    ...(images === undefined ? {} : { IMAGES: images }),
  };
  const app = new TestRouter(env);
  registerAuth(app.router);
  registerUsers(app.router);
  const answer = await app.call("POST", "/user/register", { body: { email: "thumb@example.test" } });
  const userId = await verifyAccessToken(env, (answer.body as { accessToken: string }).accessToken);
  return { app, userId };
}

describe("thumbnailKey", () => {
  it("inserts _t before the extension", () => {
    assert.equal(thumbnailKey("user/u1/abc.jpg"), "user/u1/abc_t.jpg");
    assert.equal(thumbnailKey("a.b/noext"), "a.b/noext_t");
  });
});

describe("POST /user/finalizeUploadImage: thumbnail", () => {
  it("writes the thumbnail object and records its path", async () => {
    const { app, userId } = await setup(fakeImages([]));
    const upload = await app.call("POST", "/user/uploadImage", { userId });
    const imageId = (upload.body as { id: string }).id;
    const key = `user/${userId}/${imageId}.jpg`;
    const objects = new Map<string, Uint8Array>([[key, new Uint8Array([1, 2, 3])]]);
    world.fetchHandler = ({ url, method, init }) => {
      const parsed = new URL(url);
      if (parsed.host !== "s3.example.com") return undefined;
      const name = decodeURIComponent(parsed.pathname.replace("/elek-uploads/", ""));
      if (method === "GET") {
        const found = objects.get(name);
        return found === undefined ? new Response("", { status: 404 }) : new Response(found as unknown as BodyInit);
      }
      if (method === "PUT") {
        const headers = new Headers(init?.headers);
        assert.match(headers.get("x-amz-content-sha256") ?? "", /^[0-9a-f]{64}$/);
        objects.set(name, new Uint8Array(init?.body as Uint8Array));
        return new Response(null, { status: 200 });
      }
      return undefined;
    };

    const answer = await app.call("POST", "/user/finalizeUploadImage", { userId, body: { imageId } });
    assert.equal(answer.status, 200);
    const thumbnail = objects.get(`user/${userId}/${imageId}_t.jpg`);
    assert.ok(thumbnail, "thumbnail object written");
    assert.equal(new TextDecoder().decode(thumbnail), "thumb:\u0001\u0002\u0003");
    const [image] = world.rows("images");
    assert.equal(image?.thumbnail_path, `user/${userId}/${imageId}_t.jpg`);
  });

  it("still succeeds without a thumbnail when the Images binding is missing", async () => {
    const { app, userId } = await setup(undefined);
    const upload = await app.call("POST", "/user/uploadImage", { userId });
    const imageId = (upload.body as { id: string }).id;
    const answer = await app.call("POST", "/user/finalizeUploadImage", { userId, body: { imageId } });
    assert.equal(answer.status, 200);
    assert.equal(world.rows("images")[0]?.thumbnail_path, "");
  });

  it("still succeeds when the object cannot be read", async () => {
    const { app, userId } = await setup(fakeImages([]));
    const upload = await app.call("POST", "/user/uploadImage", { userId });
    const imageId = (upload.body as { id: string }).id;
    world.fetchHandler = ({ url }) =>
      new URL(url).host === "s3.example.com" ? new Response("", { status: 404 }) : undefined;
    const answer = await app.call("POST", "/user/finalizeUploadImage", { userId, body: { imageId } });
    assert.equal(answer.status, 200);
    assert.equal(world.rows("images")[0]?.thumbnail_path, "");
  });
});

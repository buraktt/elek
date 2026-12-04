/**
 * Device routes, ported from cmd/api/handler/device/*.go,
 * pkg/service/device_token.go and pkg/data/device_token.go.
 *
 * | method | path                    | answer                                |
 * | ------ | ----------------------- | ------------------------------------- |
 * | GET    | /device/list            | []model.DeviceToken, `null` when there is none |
 * | POST   | /device/register        | 200 `{}`                              |
 * | POST   | /device/unregister      | 200 `{}`                              |
 *
 * The tokens live in the `device_tokens` table, so all three routes are one query
 * (plus one write) keyed by the caller; the chat notification of routes/chats.ts
 * reads the tokens of the other participants (`data/device-tokens.ts`).
 *
 * The Go handlers wrote `{}` as the body of register/unregister and answered 200;
 * the same bytes are written here. The stored token keeps the Go JSON tags:
 * `{id, user, device, token, platform?}` — `createdAt`/`updatedAt` were `json:"-"`.
 *
 * Rate limiting (Redis) and Sentry have no Worker equivalent and are not replaced.
 */
import { ApiError } from "../core.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { deleteDeviceToken, deviceTokensOf, upsertDeviceToken } from "../data/device-tokens.ts";
import { requestBody } from "./auth.ts";

/**
 * GET /device/list — the devices of the caller.
 *
 * Go `DeviceHandler.GetUserDevices`: 500 INTERNAL_SERVER_ERROR with the error
 * message on failure, otherwise the list; a user without devices answered `null`
 * (the repository's nil slice).
 */
async function list(ctx: Ctx): Promise<Response> {
  const devices = await deviceTokensOf(ctx.env, ctx.userId);
  if (devices.length === 0) {
    return json(null);
  }
  return json(devices);
}

/**
 * POST /device/register {deviceToken, device, platform}
 *
 * Go `DeviceHandler.Register`: 400 BAD_REQUEST "Invalid request body", "Device
 * token is required" and "Device is required" for the three bad cases, 500
 * INTERNAL_SERVER_ERROR with the error message when the upsert fails, and 200 with
 * `{}` on success. The upsert keys on the token first (see data/device-tokens.ts),
 * so re-registering the same installation refreshes its row.
 */
async function register(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ deviceToken?: unknown; device?: unknown; platform?: unknown }>(ctx);
  const deviceToken = typeof body.deviceToken === "string" ? body.deviceToken : "";
  const device = typeof body.device === "string" ? body.device : "";
  const platform = typeof body.platform === "string" ? body.platform : "";

  if (deviceToken.length === 0) {
    throw new ApiError(400, "Device token is required", { code: "BAD_REQUEST" });
  }
  if (device.length === 0) {
    throw new ApiError(400, "Device is required", { code: "BAD_REQUEST" });
  }

  try {
    await upsertDeviceToken(ctx.env, { userId: ctx.userId, device, token: deviceToken, platform });
  } catch (error) {
    throw new ApiError(500, error instanceof Error ? error.message : "device could not be registered", {
      code: "INTERNAL_SERVER_ERROR",
    });
  }
  return json({});
}

/**
 * POST /device/unregister {device}
 *
 * Go `DeviceHandler.UnregisterDevice`: 400 BAD_REQUEST "Invalid request body" and
 * "Device is required", 500 INTERNAL_SERVER_ERROR with the error message, 200 with
 * `{}`. A device that was never registered is not an error.
 */
async function unregister(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ device?: unknown }>(ctx);
  const device = typeof body.device === "string" ? body.device : "";
  if (device.length === 0) {
    throw new ApiError(400, "Device is required", { code: "BAD_REQUEST" });
  }

  try {
    await deleteDeviceToken(ctx.env, ctx.userId, device);
  } catch (error) {
    throw new ApiError(500, error instanceof Error ? error.message : "device could not be unregistered", {
      code: "INTERNAL_SERVER_ERROR",
    });
  }
  return json({});
}

export function registerDevices(router: Router): void {
  router.get("/device/list", list);
  router.post("/device/register", register);
  router.post("/device/unregister", unregister);
}

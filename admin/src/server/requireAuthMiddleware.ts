import { json } from "@tanstack/react-start";
import { requireAuth } from "./requireAuth";

type ServerHandler = (args: any) => Promise<any> | any;

/**
 * Wraps a server handler and ensures authentication.
 * If authenticated, calls the handler with an added `authUser` property on the args.
 */
export function withAuth(handler: ServerHandler): ServerHandler {
  return async (args: any) => {
    const { request } = args;
    const authUser = await requireAuth(request as Request);

    if (!authUser) {
      return json({ error: "Unauthorized" }, { status: 401 });
    }

    // Pass through existing args and add authUser
    return handler({ ...args, authUser });
  };
}

export default withAuth;

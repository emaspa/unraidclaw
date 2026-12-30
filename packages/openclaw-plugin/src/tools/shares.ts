// eslint-disable-next-line @typescript-eslint/no-explicit-any
import type { ClientResolver } from "../registry.js";
import { textResult, errorResult } from "./util.js";

const SHARE_FIELDS =
  "The 'free' and 'size' fields are in kilobytes (KB, 1000 bytes). " +
  "'cache' says whether the share uses a pool; null means unknown, not that it has no pool. " +
  "'useCache' is no (array only), only (pool only), yes (new files go to the pool, the mover moves them to the array) " +
  "or prefer (new files go to the pool, the mover moves them from the array to the pool). " +
  "'cachePool' is the pool, ignored when 'useCache' is no; 'cachePool2', when set, is a second pool used in place of the array. " +
  "'include' and 'exclude' list the array disks the share may and may not use; an empty 'include' means all disks.";

export function registerShareTools(api: any, getClient: ClientResolver): void {
  api.registerTool({
    name: "unraid_share_list",
    description: "List all user shares on the Unraid server with their settings and usage. " + SHARE_FIELDS,
    parameters: {
      type: "object",
      properties: {
        server: { type: "string", description: "Target server name (optional, uses default server)" },
      },
    },
    execute: async (_id: string, params: Record<string, unknown>) => {
      try {
        return textResult(await getClient(params.server as string | undefined).get("/api/shares"));
      } catch (err) {
        return errorResult(err);
      }
    },
  });

  api.registerTool({
    name: "unraid_share_details",
    description: "Get details for a specific user share by name. " + SHARE_FIELDS,
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Share name" },
        server: { type: "string", description: "Target server name (optional, uses default server)" },
      },
      required: ["name"],
    },
    execute: async (_id: string, params: Record<string, unknown>) => {
      try {
        return textResult(await getClient(params.server as string | undefined).get(`/api/shares/${params.name}`));
      } catch (err) {
        return errorResult(err);
      }
    },
  });

  api.registerTool({
    name: "unraid_share_update",
    description: "Update safe settings for a user share. Only affects metadata and future write behavior -- does not move existing data.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Share name to update" },
        comment: { type: "string", description: "Share description/comment" },
        allocator: { type: "string", description: "Disk allocation method: highwater, fill, or most-free" },
        floor: { type: "string", description: "Minimum free space per disk (e.g. '0' or '50000')" },
        splitLevel: { type: "string", description: "Split level for distributing files across disks" },
        server: { type: "string", description: "Target server name (optional, uses default server)" },
      },
      required: ["name"],
    },
    execute: async (_id: string, params: Record<string, unknown>) => {
      try {
        const { name, server, ...updates } = params;
        return textResult(await getClient(server as string | undefined).patch(`/api/shares/${name}`, updates));
      } catch (err) {
        return errorResult(err);
      }
    },
  });
}

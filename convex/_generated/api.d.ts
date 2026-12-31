/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as body from "../body.js";
import type * as climbs from "../climbs.js";
import type * as equipment from "../equipment.js";
import type * as exercises from "../exercises.js";
import type * as goals from "../goals.js";
import type * as http from "../http.js";
import type * as injuries from "../injuries.js";
import type * as lib_activity from "../lib/activity.js";
import type * as lib_args from "../lib/args.js";
import type * as lib_mcpTools from "../lib/mcpTools.js";
import type * as lib_owner from "../lib/owner.js";
import type * as lib_programs from "../lib/programs.js";
import type * as lib_redirects from "../lib/redirects.js";
import type * as mcp from "../mcp.js";
import type * as oauth from "../oauth.js";
import type * as ping from "../ping.js";
import type * as plans from "../plans.js";
import type * as programs from "../programs.js";
import type * as runs from "../runs.js";
import type * as seed from "../seed.js";
import type * as seedData from "../seedData.js";
import type * as sessions from "../sessions.js";
import type * as workouts from "../workouts.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  body: typeof body;
  climbs: typeof climbs;
  equipment: typeof equipment;
  exercises: typeof exercises;
  goals: typeof goals;
  http: typeof http;
  injuries: typeof injuries;
  "lib/activity": typeof lib_activity;
  "lib/args": typeof lib_args;
  "lib/mcpTools": typeof lib_mcpTools;
  "lib/owner": typeof lib_owner;
  "lib/programs": typeof lib_programs;
  "lib/redirects": typeof lib_redirects;
  mcp: typeof mcp;
  oauth: typeof oauth;
  ping: typeof ping;
  plans: typeof plans;
  programs: typeof programs;
  runs: typeof runs;
  seed: typeof seed;
  seedData: typeof seedData;
  sessions: typeof sessions;
  workouts: typeof workouts;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};

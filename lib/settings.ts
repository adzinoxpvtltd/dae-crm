import "server-only";
import { cache } from "react";
import { listSettings } from "./db";
import { resolveSettings, type Settings } from "./settings-core";

/** The current business settings. Read in the same batch as the page's other data. */
export const getSettings = cache(async (): Promise<Settings> => resolveSettings(await listSettings()));

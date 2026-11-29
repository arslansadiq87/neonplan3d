import "./air-purifier-manager.ts";
import { resolveAirPurifier } from "./air-purifier-config.ts";

// The viewer bundle calls this optional hook so purifier-specific resolution stays lazy.
if (typeof window !== "undefined") window.__tpAirPurifierResolve = resolveAirPurifier;


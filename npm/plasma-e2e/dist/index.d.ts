import type { Engine, EngineService } from "@e2e-dev/core/engine";
import type { PlasmaOptions } from "./types.ts";
export type * from "./types.ts";
export { findProgram } from "./program.ts";
export declare function plasma<Name extends string = string>(options: PlasmaOptions): Engine & EngineService<Name, {
    readonly url: string;
}>;

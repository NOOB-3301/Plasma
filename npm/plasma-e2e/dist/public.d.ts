import type { LocatorAction } from "@e2e-dev/core/engine";
export type { JsonValue, Locator, WebResponse } from "@e2e-dev/core/engine";
export interface ActionOptions {
    readonly timeout?: number;
}
export type ActionKind = LocatorAction["kind"];

import type { EngineCall } from "@e2e-dev/core/engine";
import type { Message, PageEvent } from "./program.ts";
import type { PageResponse, Pattern, WebRequest, WebRoute } from "./types.ts";
type Handler = (route: WebRoute) => void | Promise<void>;
/** `*` stays inside a path segment, `**` does not, `{a,b}` picks, `\\` escapes. A path is one of the app's. */
export declare function glob(pattern: string, base: string): RegExp;
export declare class Network {
    private readonly ask;
    private readonly base;
    private readonly failed;
    private routes;
    private running;
    private readonly seen;
    private watching;
    private readonly waiters;
    constructor(ask: (m: string, params?: Message, call?: EngineCall) => Promise<any>, base: string, failed: (error: unknown) => void);
    private matches;
    route(pattern: Pattern, handler: Handler, times: number | undefined, call: EngineCall): Promise<void>;
    unroute(pattern: Pattern | undefined, call: EngineCall): Promise<void>;
    asked(e: PageEvent): void;
    flush(): Promise<void>;
    private answer;
    private reply;
    private change;
    request(e: PageEvent): void;
    response(e: PageEvent): void;
    /** The next request, or answered request, that fits. */
    wait<T extends WebRequest | PageResponse>(what: "request" | "response", pattern: Pattern | ((item: T) => boolean | Promise<boolean>), call: EngineCall): Promise<T>;
}
export {};

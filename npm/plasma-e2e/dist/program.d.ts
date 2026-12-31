import type { EngineCall } from "@e2e-dev/core/engine";
/** Where the program is: the option, PLASMA_PATH, this package's bin/, the dist/ of a checkout, or PATH. */
export declare function findProgram(option: string | undefined, root?: string): string;
export type Message = Record<string, unknown>;
export type PageEvent = {
    type: string;
    tab?: number;
} & Record<string, any>;
export declare class Program {
    private readonly child;
    private readonly socket;
    private readonly dir;
    private last;
    private readonly waiting;
    private readonly listeners;
    private gone;
    private rest;
    private constructor();
    static start(file: string, signal: AbortSignal): Promise<Program>;
    private read;
    listen(ctx: number, tell: (event: PageEvent, first: number) => void): void;
    forget(ctx: number): void;
    /** One request. With a call, it ends at the call's deadline or when that is aborted. */
    ask<T = any>(m: string, params?: Message, call?: Pick<EngineCall, "signal" | "timeoutMs">): Promise<T>;
    private stop;
    close(): Promise<void>;
}

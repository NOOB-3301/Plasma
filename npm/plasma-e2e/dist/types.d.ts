import type { ActionOptions, JsonValue, Locator, WebResponse } from "./public.ts";
export interface PlasmaOptions {
    /** The app under test: a URL, or the name of a `server()` in the config's `services`. */
    readonly app: {
        readonly url: string;
        readonly service?: never;
    } | {
        readonly service: string;
        readonly url?: never;
    };
    /** The plasma program. Without it: PLASMA_PATH, this package's bin/, the dist/ of a checkout, then PATH. */
    readonly path?: string;
    readonly viewport?: {
        readonly width: number;
        readonly height: number;
    };
    /** Features Plasma lacks that pages may ask for without failing the test, such as `["canvas"]`. */
    readonly allowUnsupported?: readonly string[];
}
export type Pattern = string | RegExp | {
    readonly method: string;
    readonly url: string | RegExp;
};
export interface WebRequest {
    readonly url: string;
    readonly method: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly postData?: string;
}
export interface PageResponse extends WebResponse {
    readonly request: WebRequest;
}
export interface Fulfilment {
    status?: number;
    headers?: Record<string, string>;
    contentType?: string;
    json?: JsonValue;
    body?: string | Uint8Array;
    path?: string;
}
export interface Changes {
    url?: string;
    method?: string;
    headers?: Record<string, string | undefined>;
    postData?: string;
}
export interface WebRoute {
    readonly request: WebRequest;
    fetch(): Promise<WebResponse>;
    fulfill(response: Fulfilment): Promise<void>;
    continue(changes?: Changes): Promise<void>;
    fallback(): Promise<void>;
    abort(): Promise<void>;
}
export interface Cookie {
    name: string;
    value: string;
    url?: string;
    domain?: string;
    path?: string;
    expires?: number;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: "Strict" | "Lax" | "None";
}
export interface CookieFilter {
    name?: string | RegExp;
    domain?: string | RegExp;
    path?: string | RegExp;
}
export interface DownloadedFile {
    readonly path: string;
    readonly suggestedFilename: string;
}
export type ClockTime = number | string | Date;
export type { ActionOptions, JsonValue, Locator };

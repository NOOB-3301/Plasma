// Finds the plasma program and talks to it: JSON lines over a private Unix socket.
import { spawn, type ChildProcess } from "node:child_process";
import { accessSync, constants, existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer, type Socket } from "node:net";
import { arch, platform, tmpdir } from "node:os";
import { delimiter, isAbsolute, join, resolve } from "node:path";
import type { EngineCall } from "@e2e-dev/core/engine";
import { core } from "./core.ts";

const runs = (file: string) => { try { accessSync(file, constants.X_OK); return true; } catch { return false; } };

/** Where the program is: the option, PLASMA_PATH, this package's bin/, the dist/ of a checkout, or PATH. */
export function findProgram(option: string | undefined, root = process.cwd()): string {
  const name = `plasma-${platform()}-${arch()}`, here = import.meta.dirname;
  for (const [what, given] of [["the option `path`", option], ["PLASMA_PATH", process.env.PLASMA_PATH]] as const) {
    if (!given) continue;
    const file = isAbsolute(given) ? given : resolve(root, given);
    if (runs(file)) return file;
    throw new core.ConfigurationError("INVALID_CONFIG", `${what} names ${file}, which is not a program that can be run`);
  }
  const places = [join(here, "../bin", name), join(here, "../bin/plasma"), join(here, "../../../dist", name), join(here, "../../../dist/plasma")];
  for (const file of places) if (existsSync(file) && runs(file)) return file;
  for (const dir of (process.env.PATH ?? "").split(delimiter)) if (dir && runs(join(dir, "plasma"))) return join(dir, "plasma");
  throw new core.ConfigurationError("INVALID_CONFIG", `The plasma program for ${platform()} ${arch()} was not found. Pass plasma({ path }), set PLASMA_PATH, or build it with tools/build.sh in the Plasma checkout. Looked at: ${places.join(", ")} and PATH.`);
}

export type Message = Record<string, unknown>;
export type PageEvent = { type: string; tab?: number } & Record<string, any>;
type Waiting = { done(value: any): void; failed(error: Error): void };

const RUNNER_CODES = new Set(["INVALID_LOCATOR", "INVALID_ARGUMENT", "EVALUATE_FAILED"]);

export class Program {
  private last = 0;
  private readonly waiting = new Map<number, Waiting>();
  private readonly listeners = new Map<number, (event: PageEvent, first: number) => void>();
  private gone: Error | undefined;
  private rest = "";
  private constructor(private readonly child: ChildProcess, private readonly socket: Socket, private readonly dir: string) {
    socket.setEncoding("utf8");
    socket.on("data", (text: string) => this.read(text));
    socket.on("close", () => this.stop(new core.EngineError("ENGINE_FAILURE", "Plasma ended unexpectedly", { retryable: false })));
    socket.on("error", () => {});
  }

  static async start(file: string, signal: AbortSignal): Promise<Program> {
    const dir = mkdtempSync(join(tmpdir(), "plasma-"));
    const server = createServer();
    let child: ChildProcess | undefined;
    try {
      await new Promise<void>((done, failed) => { server.once("error", failed); server.listen(join(dir, "s"), done); });
      const socket = await new Promise<Socket>((done, failed) => {
        const no = (why: string) => failed(new core.EngineError("ENGINE_FAILURE", why, { retryable: false }));
        let said = "";
        server.once("connection", done);
        child = spawn(file, ["serve", "--connect", join(dir, "s")], { stdio: ["ignore", "pipe", "inherit"] });
        child.stdout!.on("data", (d) => (said += d));
        child.once("error", (e) => no(`can't run ${file}: ${e.message}`));
        child.once("exit", (code, by) => no(`${file} ended at once (${by ?? code}) ${said.trim()}`));
        signal.addEventListener("abort", () => no("the start was cancelled"), { once: true });
      });
      return new Program(child!, socket, dir);
    } catch (error) { child?.kill(); rmSync(dir, { recursive: true, force: true }); throw error; } finally { server.close(); }
  }

  private read(text: string) {
    const lines = (this.rest + text).split("\n");
    this.rest = lines.pop()!;
    for (const line of lines) {
      const m = JSON.parse(line);
      if (m.event) { this.listeners.get(m.ctx)?.(m.event, m.first); continue; }
      const to = this.waiting.get(m.id);
      this.waiting.delete(m.id);
      if (!to) continue;
      if ("ok" in m) to.done(m.ok);
      else if (RUNNER_CODES.has(m.error.code)) to.failed(new core.TestError(m.error.code, m.error.message));
      else to.failed(new core.EngineError(m.error.code, m.error.message, { retryable: m.error.retryable }));
    }
  }

  listen(ctx: number, tell: (event: PageEvent, first: number) => void) { this.listeners.set(ctx, tell); }
  forget(ctx: number) { this.listeners.delete(ctx); }

  /** One request. With a call, it ends at the call's deadline or when that is aborted. */
  ask<T = any>(m: string, params: Message = {}, call?: Pick<EngineCall, "signal" | "timeoutMs">): Promise<T> {
    if (this.gone) return Promise.reject(this.gone);
    const id = ++this.last;
    return new Promise<T>((done, failed) => {
      const signal = call?.signal;
      const abort = () => {
        this.waiting.delete(id);
        if (!this.gone) this.socket.write(JSON.stringify({ m: "cancel", job: id }) + "\n");
        failed(core.isTimeoutReason(signal!.reason) ? new core.EngineError("OPERATION_TIMEOUT", `${m} took too long`, { retryable: false, cause: signal!.reason }) : new core.EngineError("CANCELLED", `${m} was cancelled`, { retryable: false, cause: signal!.reason }));
      };
      if (signal?.aborted) return abort();
      signal?.addEventListener("abort", abort, { once: true });
      const over = <A>(then: (value: A) => void) => (value: A) => { signal?.removeEventListener("abort", abort); then(value); };
      this.waiting.set(id, { done: over(done), failed: over(failed) });
      // A little before the runner's own deadline, so that the reason arrives and not just "timed out".
      const t = call ? Math.max(1, Math.floor(call.timeoutMs - Math.min(60, call.timeoutMs / 10))) : 30_000;
      this.socket.write(JSON.stringify({ id, m, t, ...params }) + "\n");
    });
  }

  private stop(why: Error) { this.gone ??= why; for (const w of this.waiting.values()) w.failed(this.gone); this.waiting.clear(); }

  async close(): Promise<void> {
    if (this.child.exitCode === null && this.child.signalCode === null) {
      const ended = new Promise((done) => this.child.once("exit", done));
      this.gone ??= new core.EngineError("ENGINE_FAILURE", "Plasma was closed", { retryable: false });
      this.socket.end();
      const late = setTimeout(() => this.child.kill("SIGKILL"), 2000);
      await ended;
      clearTimeout(late);
    }
    rmSync(this.dir, { recursive: true, force: true });
  }
}

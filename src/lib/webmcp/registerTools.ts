/**
 * WebMCP (https://webmachinelearning.github.io/webmcp/) lets the browser's AI agent call tools
 * exposed by the page. The API is experimental and has changed between drafts, so this module
 * only talks to it through feature detection:
 *
 * - Current draft (Draft CG Report, 14 December 2026): `window.toolManager.registerTool(tool,
 *   { signal })`, with the text fields under `naturalLanguageProperties`; aborting the signal
 *   unregisters the tool.
 * - Chrome's early preview: `navigator.modelContext.registerTool(tool)`, with `description` and
 *   `inputSchema` at the top level, unregistered with `unregisterTool(name)` (or the returned
 *   handle's `unregister()`).
 *
 * Without either API (most browsers, and always during SSR) nothing is registered and nothing is
 * logged: the app behaves exactly as before.
 */

/** JSON Schema subset used by the tools' `inputSchema`/`outputSchema`. */
export type JsonSchema = Record<string, unknown>;

export type WebMcpTool = {
    name: string;
    title: string;
    /** Spanish and English, so the agent understands it whatever the user's language. */
    description: string;
    inputSchema: JsonSchema;
    readOnly: boolean;
    /** The result is serialized to JSON by the browser; errors are returned, not thrown. */
    execute: (input: Record<string, unknown>) => Promise<unknown>;
};

type DraftToolManager = {
    registerTool: (tool: unknown, options?: { signal?: AbortSignal }) => Promise<void> | void;
};

type PreviewModelContext = {
    registerTool: (tool: unknown) => { unregister?: () => void } | void | Promise<unknown>;
    unregisterTool?: (name: string) => void;
};

const OUTPUT_SCHEMA: JsonSchema = { type: "object" };

function draftToolManager(): DraftToolManager | undefined {
    if (typeof window === "undefined") return undefined;
    const manager = (window as unknown as { toolManager?: DraftToolManager }).toolManager;
    return typeof manager?.registerTool === "function" ? manager : undefined;
}

function previewModelContext(): PreviewModelContext | undefined {
    if (typeof navigator === "undefined") return undefined;
    const context = (navigator as unknown as { modelContext?: PreviewModelContext }).modelContext;
    return typeof context?.registerTool === "function" ? context : undefined;
}

/** `true` when the browser exposes some version of the WebMCP API. */
export function isWebMcpSupported(): boolean {
    return Boolean(draftToolManager() ?? previewModelContext());
}

/** Never lets an exception escape to the agent: failures become `{ ok: false, error }`. */
async function safeExecute(tool: WebMcpTool, input: unknown): Promise<unknown> {
    try {
        return await tool.execute((input && typeof input === "object" ? input : {}) as Record<string, unknown>);
    } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
}

/**
 * Registers `tools` and returns a function that unregisters them. Safe to call anywhere: it is a
 * no-op (returning a no-op) when WebMCP is not available.
 */
export function registerTools(tools: WebMcpTool[]): () => void {
    const manager = draftToolManager();
    if (manager) {
        const controller = new AbortController();
        for (const tool of tools) {
            const registration = {
                name: tool.name,
                naturalLanguageProperties: {
                    title: tool.title,
                    description: tool.description,
                    inputSchema: tool.inputSchema,
                    outputSchema: OUTPUT_SCHEMA,
                    annotations: { readOnlyHint: tool.readOnly, consequentialHint: !tool.readOnly },
                },
                execute: (input: unknown) => safeExecute(tool, input),
            };
            Promise.resolve()
                .then(() => manager.registerTool(registration, { signal: controller.signal }))
                .catch(() => { /* Unsupported tool shape in this browser build: skip it silently. */ });
        }
        return () => controller.abort();
    }

    const context = previewModelContext();
    if (context) {
        const handles: Array<{ unregister?: () => void } | undefined> = [];
        for (const tool of tools) {
            try {
                const handle = context.registerTool({
                    name: tool.name,
                    title: tool.title,
                    description: tool.description,
                    inputSchema: tool.inputSchema,
                    annotations: { readOnlyHint: tool.readOnly },
                    execute: (input: unknown) => safeExecute(tool, input),
                });
                handles.push(handle && typeof handle === "object" && "unregister" in handle ? handle : undefined);
            } catch {
                handles.push(undefined);
            }
        }
        return () => {
            tools.forEach((tool, index) => {
                try {
                    if (handles[index]?.unregister) handles[index]!.unregister!();
                    else context.unregisterTool?.(tool.name);
                } catch {
                    // Already gone.
                }
            });
        };
    }

    return () => {};
}

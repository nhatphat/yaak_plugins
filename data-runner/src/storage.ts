import { Context } from "@yaakapp/api";
import { DataRunnerConfig, StoredData, DEFAULT_CONFIG } from "./types";

const STORAGE_KEY_PREFIX = {
    DATA: 'dataRunner:data:',
    CONFIG: 'dataRunner:config:',
} as const;

function getDataKey(requestId: string): string {
    return `${STORAGE_KEY_PREFIX.DATA}${requestId}`;
}

function getConfigKey(requestId: string): string {
    return `${STORAGE_KEY_PREFIX.CONFIG}${requestId}`;
}

export async function saveData(ctx: Context, requestId: string, data: StoredData): Promise<void> {
    await ctx.store.set(getDataKey(requestId), data);
}

export async function loadData(ctx: Context, requestId: string): Promise<StoredData | null> {
    const data = await ctx.store.get<StoredData>(getDataKey(requestId));
    return data ?? null;
}

export async function clearData(ctx: Context, requestId: string): Promise<void> {
    await ctx.store.delete(getDataKey(requestId));
}

export async function saveConfig(ctx: Context, requestId: string, config: DataRunnerConfig): Promise<void> {
    await ctx.store.set(getConfigKey(requestId), config);
}

export async function loadConfig(ctx: Context, requestId: string): Promise<DataRunnerConfig> {
    const config = await ctx.store.get<DataRunnerConfig>(getConfigKey(requestId));
    return config ?? DEFAULT_CONFIG;
}

export async function hasData(ctx: Context, requestId: string): Promise<boolean> {
    const data = await loadData(ctx, requestId);
    return data !== null && data.rows.length > 0;
}

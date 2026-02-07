import { Context } from "@yaakapp/api";
import { DataRunnerConfig, StoredFilePath, DEFAULT_CONFIG } from "./types";

const STORAGE_KEY_PREFIX = {
    FILE_PATH: 'dataRunner:filePath:',
    CONFIG: 'dataRunner:config:',
} as const;

function getFilePathKey(requestId: string): string {
    return `${STORAGE_KEY_PREFIX.FILE_PATH}${requestId}`;
}

function getConfigKey(requestId: string): string {
    return `${STORAGE_KEY_PREFIX.CONFIG}${requestId}`;
}

export async function saveFilePath(ctx: Context, requestId: string, filePath: string): Promise<void> {
    const data: StoredFilePath = {
        filePath,
        savedAt: new Date().toISOString(),
    };
    await ctx.store.set(getFilePathKey(requestId), data);
}

export async function loadFilePath(ctx: Context, requestId: string): Promise<string | null> {
    const data = await ctx.store.get<StoredFilePath>(getFilePathKey(requestId));
    return data?.filePath ?? null;
}

export async function clearFilePath(ctx: Context, requestId: string): Promise<void> {
    await ctx.store.delete(getFilePathKey(requestId));
}

export async function saveConfig(ctx: Context, requestId: string, config: DataRunnerConfig): Promise<void> {
    await ctx.store.set(getConfigKey(requestId), config);
}

export async function loadConfig(ctx: Context, requestId: string): Promise<DataRunnerConfig> {
    const config = await ctx.store.get<DataRunnerConfig>(getConfigKey(requestId));
    return config ?? DEFAULT_CONFIG;
}

export async function hasFilePath(ctx: Context, requestId: string): Promise<boolean> {
    const filePath = await loadFilePath(ctx, requestId);
    return filePath !== null && filePath.length > 0;
}

import { Context } from "@yaakapp/api";
import { DataRunnerConfig, StoredData, DEFAULT_CONFIG } from "./types";

const STORAGE_KEYS = {
    DATA: 'dataRunner:data',
    CONFIG: 'dataRunner:config',
} as const;

export async function saveData(ctx: Context, data: StoredData): Promise<void> {
    await ctx.store.set(STORAGE_KEYS.DATA, data);
}

export async function loadData(ctx: Context): Promise<StoredData | null> {
    const data = await ctx.store.get<StoredData>(STORAGE_KEYS.DATA);
    return data ?? null;
}

export async function clearData(ctx: Context): Promise<void> {
    await ctx.store.delete(STORAGE_KEYS.DATA);
}

export async function saveConfig(ctx: Context, config: DataRunnerConfig): Promise<void> {
    await ctx.store.set(STORAGE_KEYS.CONFIG, config);
}

export async function loadConfig(ctx: Context): Promise<DataRunnerConfig> {
    const config = await ctx.store.get<DataRunnerConfig>(STORAGE_KEYS.CONFIG);
    return config ?? DEFAULT_CONFIG;
}

export async function hasData(ctx: Context): Promise<boolean> {
    const data = await loadData(ctx);
    return data !== null && data.rows.length > 0;
}

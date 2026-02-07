export interface DataRow {
    [key: string]: string | number | boolean | null;
}

export interface DataRunnerConfig {
    maxConcurrency: number;
    delayBetweenBatches: number;
    stopOnError: boolean;
}

export interface StoredData {
    rows: DataRow[];
    columns: string[];
    fileName: string;
    filePath: string;
    loadedAt: string;
}

export interface StoredFilePath {
    filePath: string;
    savedAt: string;
}

export interface ExecutionResult {
    rowIndex: number;
    rowData: DataRow;
    success: boolean;
    statusCode?: number;
    error?: string;
    duration: number;
}

export interface ExecutionSummary {
    total: number;
    successful: number;
    failed: number;
    duration: number;
    errors: Array<{
        rowIndex: number;
        error: string;
    }>;
}

export interface CurrentRowContext {
    rowData: DataRow | null;
    rowIndex: number;
}

export const DEFAULT_CONFIG: DataRunnerConfig = {
    maxConcurrency: 10,
    delayBetweenBatches: 0,
    stopOnError: false,
};

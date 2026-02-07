import * as fs from 'fs';
import * as path from 'path';
import Papa from 'papaparse';
import { DataRow, StoredData } from './types';

export interface ParseResult {
    success: boolean;
    data?: StoredData;
    error?: string;
}

export async function parseFile(filePath: string): Promise<ParseResult> {
    try {
        // Check if file exists
        if (!fs.existsSync(filePath)) {
            return {
                success: false,
                error: `File not found: ${filePath}`,
            };
        }

        const ext = path.extname(filePath).toLowerCase();
        const fileName = path.basename(filePath);

        if (ext === '.csv') {
            return await parseCSV(filePath, fileName);
        } else if (ext === '.json') {
            return await parseJSON(filePath, fileName);
        } else {
            return {
                success: false,
                error: `Unsupported file type: ${ext}. Only .csv and .json files are supported.`,
            };
        }
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : String(error),
        };
    }
}

async function parseCSV(filePath: string, fileName: string): Promise<ParseResult> {
    return new Promise((resolve) => {
        const fileContent = fs.readFileSync(filePath, 'utf-8');

        Papa.parse(fileContent, {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: true,
            complete: (results) => {
                if (results.errors.length > 0) {
                    resolve({
                        success: false,
                        error: `CSV parsing errors: ${results.errors.map(e => e.message).join(', ')}`,
                    });
                    return;
                }

                const rows = results.data as DataRow[];
                
                if (rows.length === 0) {
                    resolve({
                        success: false,
                        error: 'CSV file is empty or contains no valid data rows',
                    });
                    return;
                }

                const columns = Object.keys(rows[0] ?? {});

                resolve({
                    success: true,
                    data: {
                        rows,
                        columns,
                        fileName,
                        filePath,
                        loadedAt: new Date().toISOString(),
                    },
                });
            },
            error: (error) => {
                resolve({
                    success: false,
                    error: `CSV parsing error: ${error.message}`,
                });
            },
        });
    });
}

async function parseJSON(filePath: string, fileName: string): Promise<ParseResult> {
    try {
        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(fileContent);

        let rows: DataRow[];

        // Handle both array of objects and single object
        if (Array.isArray(parsed)) {
            rows = parsed;
        } else if (typeof parsed === 'object' && parsed !== null) {
            rows = [parsed];
        } else {
            return {
                success: false,
                error: 'JSON must be an object or an array of objects',
            };
        }

        if (rows.length === 0) {
            return {
                success: false,
                error: 'JSON file contains no data',
            };
        }

        // Collect all unique keys across all objects
        const columnSet = new Set<string>();
        rows.forEach(row => {
            Object.keys(row).forEach(key => columnSet.add(key));
        });
        const columns = Array.from(columnSet);

        return {
            success: true,
            data: {
                rows,
                columns,
                fileName,
                filePath,
                loadedAt: new Date().toISOString(),
            },
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : String(error),
        };
    }
}

export function formatDataPreview(data: StoredData, maxRows: number = 5): string {
    const previewRows = data.rows.slice(0, maxRows);
    const hasMore = data.rows.length > maxRows;

    let preview = `**File:** ${data.fileName}\n`;
    preview += `**Rows:** ${data.rows.length}\n`;
    preview += `**Columns:** ${data.columns.join(', ')}\n\n`;
    preview += `**Preview (first ${maxRows} rows):**\n`;

    previewRows.forEach((row, idx) => {
        preview += `\n**Row ${idx + 1}:**\n`;
        data.columns.forEach(col => {
            const value = row[col];
            preview += `  • ${col}: ${value}\n`;
        });
    });

    if (hasMore) {
        preview += `\n... and ${data.rows.length - maxRows} more rows`;
    }

    return preview;
}

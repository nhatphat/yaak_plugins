import { Context } from "@yaakapp/api";
import type { HttpRequest } from "@yaakapp/api/lib/bindings/gen_models";
import { DataRow, DataRunnerConfig, ExecutionResult, ExecutionSummary, StoredData } from "./types";
import { log, logError } from "./logger";

export async function executeWithData(
    ctx: Context,
    httpRequest: HttpRequest,
    data: StoredData,
    config: DataRunnerConfig
): Promise<ExecutionSummary> {
    log('Executing with data', { rows: data.rows.length, concurrency: config.maxConcurrency });
    
    const startTime = Date.now();
    const results: ExecutionResult[] = [];
    const rows = data.rows;

    // Execute requests with concurrency control
    for (let i = 0; i < rows.length; i += config.maxConcurrency) {
        const batch = rows.slice(i, i + config.maxConcurrency);
        const batchStartIndex = i;

        const batchResults = await Promise.allSettled(
            batch.map(async (row, batchIndex) => {
                const rowIndex = batchStartIndex + batchIndex;
                return executeRequest(ctx, httpRequest, row, rowIndex);
            })
        );

        // Process batch results
        for (let j = 0; j < batchResults.length; j++) {
            const result = batchResults[j];
            const rowIndex = batchStartIndex + j;
            const row = batch[j];

            if (result?.status === 'fulfilled' && result.value) {
                results.push(result.value);
            } else if (result?.status === 'rejected') {
                const error = result.reason instanceof Error ? result.reason.message : String(result.reason);
                logError(`Row ${rowIndex} rejected`, result.reason);
                results.push({
                    rowIndex,
                    rowData: row!,
                    success: false,
                    error,
                    duration: 0,
                });
            }
        }

        // Check if we should stop on error
        if (config.stopOnError && results.some(r => !r.success)) {
            log('Stopping execution - stopOnError enabled');
            break;
        }

        // Add delay between batches if configured and there are more batches to process
        const hasMoreBatches = i + config.maxConcurrency < rows.length;
        if (config.delayBetweenBatches > 0 && hasMoreBatches) {
            log(`Waiting ${config.delayBetweenBatches}ms before next batch...`);
            await sleep(config.delayBetweenBatches);
        }
    }

    const duration = Date.now() - startTime;
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;
    const errors = results
        .filter(r => !r.success)
        .map(r => ({
            rowIndex: r.rowIndex,
            error: r.error ?? 'Unknown error',
        }));

    const summary = {
        total: results.length,
        successful,
        failed,
        duration,
        errors,
    };
    
    log('Execution completed', { successful, failed, duration: `${duration}ms` });

    return summary;
}

/**
 * Replace placeholders in a string with actual values from rowData
 * Supports: 
 * - {{columnName}} syntax
 * - runner.columnName syntax
 * - ${[ runner(column='columnName') ]} syntax (Yaak internal format)
 * - URL-encoded placeholders: %7B%7BcolumnName%7D%7D
 */
function replacePlaceholders(str: string, rowData: DataRow): string {
    let result = str;
    
    // Replace {{columnName}}, runner.columnName, and Yaak template syntax with actual values
    for (const [key, value] of Object.entries(rowData)) {
        const placeholder = `{{${key}}}`;
        const runnerPlaceholder = `runner.${key}`;
        const yaakTemplatePlaceholder = `\${[ runner(column='${key}') ]}`;
        const urlEncodedPlaceholder = encodeURIComponent(placeholder); // %7B%7BcolumnName%7D%7D
        const replacement = value === null || value === undefined ? '' : String(value);
        
        // Replace all placeholder formats
        result = result.split(placeholder).join(replacement);
        result = result.split(runnerPlaceholder).join(replacement);
        result = result.split(yaakTemplatePlaceholder).join(replacement);
        result = result.split(urlEncodedPlaceholder).join(replacement);
    }
    
    return result;
}

/**
 * Deep clone and replace placeholders in the HTTP request
 */
function cloneAndReplaceRequest(httpRequest: HttpRequest, rowData: DataRow): HttpRequest {
    // Create a deep clone to avoid mutating the original
    const cloned: HttpRequest = JSON.parse(JSON.stringify(httpRequest));
    
    // Replace in URL
    if (cloned.url) {
        cloned.url = replacePlaceholders(cloned.url, rowData);
    }
    
    // Replace in body
    if (cloned.body) {
        if (typeof cloned.body === 'string') {
            cloned.body = replacePlaceholders(cloned.body, rowData);
        } else if (typeof cloned.body === 'object') {
            // Convert to string, replace placeholders, then parse back to object
            const bodyStr = JSON.stringify(cloned.body);
            const replacedStr = replacePlaceholders(bodyStr, rowData);
            
            try {
                // Parse back to object to maintain proper structure
                cloned.body = JSON.parse(replacedStr);
            } catch (error) {
                // If parse fails, keep as string
                log('Failed to parse replaced body, keeping as string:', replacedStr);
                cloned.body = replacedStr;
            }
        }
    }
    
    // Replace in headers
    if (cloned.headers && Array.isArray(cloned.headers)) {
        cloned.headers = cloned.headers.map(header => ({
            ...header,
            name: replacePlaceholders(header.name || '', rowData),
            value: replacePlaceholders(header.value || '', rowData),
        }));
    }
    
    // Replace in URL parameters (path parameters like :path)
    if (cloned.urlParameters && Array.isArray(cloned.urlParameters)) {
        cloned.urlParameters = cloned.urlParameters.map(param => ({
            ...param,
            name: replacePlaceholders(param.name || '', rowData),
            value: replacePlaceholders(param.value || '', rowData),
        }));
    }
    
    // Replace in query parameters
    if (cloned.parameters && Array.isArray(cloned.parameters)) {
        cloned.parameters = cloned.parameters.map(param => ({
            ...param,
            name: replacePlaceholders(param.name || '', rowData),
            value: replacePlaceholders(param.value || '', rowData),
        }));
    }
    
    return cloned;
}

async function executeRequest(
    ctx: Context,
    httpRequest: HttpRequest,
    rowData: DataRow,
    rowIndex: number
): Promise<ExecutionResult> {
    const startTime = Date.now();

    try {
        // Clone and replace placeholders
        const processedRequest = cloneAndReplaceRequest(httpRequest, rowData);

        // Send the request
        const response = await ctx.httpRequest.send({
            httpRequest: processedRequest,
        });

        const duration = Date.now() - startTime;
        
        // Handle undefined response
        if (!response) {
            return {
                rowIndex,
                rowData,
                success: false,
                error: 'Response is undefined - request may have been rejected by Yaak',
                duration,
            };
        }
        
        const status = (response as any).status || 0;
        const success = status >= 200 && status < 300;
        
        if (!success) {
            log(`Request failed for row ${rowIndex}`, { status, duration: `${duration}ms` });
        }

        return {
            rowIndex,
            rowData,
            success,
            statusCode: status,
            duration,
        };
    } catch (error) {
        const duration = Date.now() - startTime;
        const errorMsg = error instanceof Error ? error.message : String(error);
        logError(`Request error for row ${rowIndex}`, error);
        
        return {
            rowIndex,
            rowData,
            success: false,
            error: errorMsg,
            duration,
        };
    }
}

function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export function formatExecutionSummary(summary: ExecutionSummary): string {
    const successRate = summary.total > 0 
        ? ((summary.successful / summary.total) * 100).toFixed(1) 
        : '0.0';

    let message = `**Execution Complete**\n\n`;
    message += `**Total Requests:** ${summary.total}\n`;
    message += `**Successful:** ${summary.successful} (${successRate}%)\n`;
    message += `**Failed:** ${summary.failed}\n`;
    message += `**Duration:** ${(summary.duration / 1000).toFixed(2)}s\n`;

    if (summary.errors.length > 0) {
        message += `\n**Errors (first 5):**\n`;
        const errorPreview = summary.errors.slice(0, 5);
        errorPreview.forEach(err => {
            message += `  • Row ${err.rowIndex + 1}: ${err.error}\n`;
        });
        
        if (summary.errors.length > 5) {
            message += `  ... and ${summary.errors.length - 5} more errors\n`;
        }
    }

    return message;
}

import { TemplateFunctionPlugin, Context } from "@yaakapp/api";
import type { CallTemplateFunctionArgs } from "@yaakapp/api/lib/bindings/gen_events";
import { logError, log } from "./logger";
import { loadColumns } from "./storage";

/**
 * Get column names for the current request's loaded data file
 * Uses ctx.window.requestId() to get the active request
 */
async function getAvailableColumns(ctx: Context): Promise<string[]> {
    try {
        // Get the current request ID from the window context
        const requestId = await ctx.window.requestId();
        
        log('Template function - ctx.window.requestId():', requestId);
        
        if (!requestId) {
            log('Template function - No requestId from ctx.window.requestId()');
            return [];
        }
        
        // Load columns stored for this specific request
        const columns = await loadColumns(ctx, requestId);
        log('Template function - loaded columns for request', requestId, ':', columns);
        return columns;
    } catch (error) {
        logError('Failed to get available columns', error);
        return [];
    }
}

/**
 * Update the global column registry
 * @deprecated - No longer used. Columns are now stored per-request via saveColumns()
 */
export async function updateColumnRegistry(ctx: Context, columns: string[]): Promise<void> {
    // No longer used - keeping for backward compatibility
}

/**
 * Runner template function - provides autocomplete for CSV/JSON columns
 * 
 * Usage: Select runner function then choose a column from the dropdown
 * 
 * The template function returns {{columnName}} which gets replaced during execution
 * by the dataRunner's replacePlaceholders() function
 */
export const runnerTemplateFunction: TemplateFunctionPlugin = {
    name: "runner",
    description: "Access column values from loaded CSV/JSON data files",
    previewType: "none",
    args: [
        {
            type: "select",
            name: "column",
            label: "Column Name",
            optional: false,
            options: [],
            dynamic: async (ctx: Context, args: CallTemplateFunctionArgs) => {
                const columns = await getAvailableColumns(ctx);
                
                if (columns.length === 0) {
                    return {
                        options: [
                            {
                                label: "No data file loaded for this request",
                                value: ""
                            }
                        ]
                    };
                }
                
                return {
                    options: columns.map(col => ({
                        label: col,
                        value: col
                    }))
                };
            }
        }
    ],
    async onRender(ctx: Context, args: CallTemplateFunctionArgs): Promise<string | null> {
        const columnName = args.values.column as string | undefined;
        
        if (!columnName) {
            return null;
        }
        
        // Return the placeholder format
        // This will be replaced by data-runner's replacePlaceholders() during execution
        return `{{${columnName}}}`;
    }
};

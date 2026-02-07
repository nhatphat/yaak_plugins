import { PluginDefinition } from "@yaakapp/api";
import { parseFile, formatDataPreview } from "./fileReader";
import { saveFilePath, loadFilePath, saveConfig, loadConfig, hasFilePath, saveColumns } from "./storage";
import { executeWithData, formatExecutionSummary } from "./dataRunner";
import { DEFAULT_CONFIG } from "./types";
import { log, clearLog, getLogFilePath, logError } from "./logger";
import { runnerTemplateFunction } from "./templateFunction";

export const plugin: PluginDefinition = {
    async init(ctx) {
        clearLog();
        log('Data Runner Plugin v2.0.0 initialized');
        log('Log file:', getLogFilePath());
    },
    
    httpRequestActions: [
        {
            label: "Load Data File",
            icon: "info",
            async onSelect(ctx, args) {
                try {
                    const requestId = args.httpRequest.id;
                    
                    // Check if file path already saved to pre-fill
                    const existingFilePath = await loadFilePath(ctx, requestId);
                    const defaultFilePath = existingFilePath || "";
                    
                    // Prompt for file path
                    const filePath = await ctx.prompt.text({
                        id: "load-data-file",
                        title: "Load Data File",
                        label: "Enter the absolute path to your CSV or JSON file:",
                        placeholder: "/path/to/your/data.csv",
                        defaultValue: defaultFilePath,
                        description: "Supports .csv and .json files. Path will be saved and file read when running.",
                        required: true,
                    });

                    if (!filePath) {
                        await ctx.toast.show({
                            message: "File loading cancelled",
                            color: "info",
                        });
                        return;
                    }

                    log('Validating file:', filePath, 'for request:', requestId);

                    // Show loading toast
                    await ctx.toast.show({
                        message: "Validating file...",
                        color: "info",
                        timeout: 2000,
                    });

                    // Parse the file to validate it
                    const result = await parseFile(filePath);

                    if (!result.success || !result.data) {
                        log('File validation failed:', result.error);
                        await ctx.toast.show({
                            message: `Failed to validate file: ${result.error}`,
                            color: "danger",
                            timeout: 8000,
                        });
                        return;
                    }

                    // Save only the file path for this specific request
                    await saveFilePath(ctx, requestId, filePath);
                    
                    // Save columns for this specific request (for autocomplete)
                    await saveColumns(ctx, requestId, result.data.columns);
                    
                    log('File path saved for request', requestId, { filePath, rows: result.data.rows.length, columns: result.data.columns });

                    // Show success with preview
                    const preview = formatDataPreview(result.data, 3);
                    await ctx.toast.show({
                        message: `File path saved successfully!\n\n${preview}`,
                        color: "success",
                        timeout: 10000,
                    });
                } catch (error) {
                    logError('Load Data File error', error);
                    await ctx.toast.show({
                        message: `Error: ${error instanceof Error ? error.message : String(error)}`,
                        color: "danger",
                        timeout: 8000,
                    });
                }
            },
        },
        {
            label: "Configure Data Runner",
            icon: "info",
            async onSelect(ctx, args) {
                try {
                    const requestId = args.httpRequest.id;
                    const currentConfig = await loadConfig(ctx, requestId);

                    // Build default value string from current config
                    const defaultValue = `max_concurrency=${currentConfig.maxConcurrency};delay_time=${currentConfig.delayBetweenBatches};stop_on_error=${currentConfig.stopOnError ? 'yes' : 'no'}`;

                    // Single prompt for all config
                    const configStr = await ctx.prompt.text({
                        id: "config-all",
                        title: "Configure Data Runner",
                        label: "Enter configuration (key=value format):",
                        placeholder: "max_concurrency=10;delay_time=0;stop_on_error=no",
                        defaultValue: defaultValue,
                        description: "max_concurrency: parallel requests (1-100) | delay_time: ms wait after each batch | stop_on_error: yes/no to stop if request fails",
                        required: true,
                    });

                    if (!configStr) return;

                    // Parse the config string
                    const config: any = {};
                    const pairs = configStr.split(';').map(s => s.trim()).filter(s => s);
                    
                    for (const pair of pairs) {
                        const [key, value] = pair.split('=').map(s => s.trim());
                        if (key && value !== undefined) {
                            config[key] = value;
                        }
                    }

                    // Validate and extract values
                    const maxConcurrency = parseInt(config.max_concurrency || '10', 10);
                    if (isNaN(maxConcurrency) || maxConcurrency < 1 || maxConcurrency > 100) {
                        await ctx.toast.show({
                            message: "max_concurrency must be between 1 and 100",
                            color: "danger",
                        });
                        return;
                    }

                    const delay = parseInt(config.delay_time || '0', 10);
                    if (isNaN(delay) || delay < 0) {
                        await ctx.toast.show({
                            message: "delay_time must be 0 or greater",
                            color: "danger",
                        });
                        return;
                    }

                    const stopOnErrorStr = (config.stop_on_error || 'no').toLowerCase();
                    const stopOnError = stopOnErrorStr === 'yes' || stopOnErrorStr === 'y';

                    // Save configuration for this specific request
                    await saveConfig(ctx, requestId, {
                        maxConcurrency,
                        delayBetweenBatches: delay,
                        stopOnError,
                    });

                    log('Config updated for request', requestId, { maxConcurrency, delay, stopOnError });

                    await ctx.toast.show({
                        message: `Configuration saved for this request!\n\nMax Concurrency: ${maxConcurrency}\nDelay: ${delay}ms\nStop on Error: ${stopOnError ? 'Yes' : 'No'}`,
                        color: "success",
                        timeout: 5000,
                    });
                } catch (error) {
                    logError('Configure Data Runner error', error);
                    await ctx.toast.show({
                        message: `Error: ${error instanceof Error ? error.message : String(error)}`,
                        color: "danger",
                        timeout: 8000,
                    });
                }
            },
        },
        {
            label: "Run with Data",
            icon: "check",
            async onSelect(ctx, args) {
                try {
                    const requestId = args.httpRequest.id;
                    log('Run with Data - started for request:', requestId);
                    
                    // Check if file path is saved for this request
                    const filePath = await loadFilePath(ctx, requestId);
                    
                    if (!filePath) {
                        log('No file path saved for request - aborting', requestId);
                        await ctx.toast.show({
                            message: "No file path saved for this request. Please use 'Load Data File' action first.",
                            color: "warning",
                            timeout: 5000,
                        });
                        return;
                    }

                    // Load config for this specific request
                    const config = await loadConfig(ctx, requestId);

                    log('Loading file from path:', filePath);

                    // Show loading toast
                    await ctx.toast.show({
                        message: "Reading data file...",
                        color: "info",
                        timeout: 2000,
                    });

                    // Read and parse the file
                    const result = await parseFile(filePath);

                    if (!result.success || !result.data) {
                        log('File reading failed:', result.error);
                        await ctx.toast.show({
                            message: `Failed to read file: ${result.error}`,
                            color: "danger",
                            timeout: 8000,
                        });
                        return;
                    }

                    const data = result.data;
                    log('Executing with data for request', requestId, { rows: data.rows.length, config });

                    // Confirm execution
                    const confirmMessage = `Execute request with ${data.rows.length} rows?\n\nFile: ${data.fileName}\nPath: ${filePath}\nConcurrency: ${config.maxConcurrency}`;
                    
                    await ctx.toast.show({
                        message: confirmMessage,
                        color: "info",
                        timeout: 3000,
                    });

                    // Show starting toast
                    await ctx.toast.show({
                        message: `Starting execution of ${data.rows.length} requests...`,
                        color: "info",
                        timeout: 3000,
                    });

                    // Execute requests
                    const summary = await executeWithData(ctx, args.httpRequest, data, config);
                    log('Execution completed for request', requestId, summary);

                    // Show results
                    const resultMessage = formatExecutionSummary(summary);
                    await ctx.toast.show({
                        message: resultMessage,
                        color: summary.failed === 0 ? "success" : "warning",
                        timeout: 15000,
                    });
                } catch (error) {
                    logError('Run with Data error', error);
                    await ctx.toast.show({
                        message: `Error: ${error instanceof Error ? error.message : String(error)}`,
                        color: "danger",
                        timeout: 8000,
                    });
                }
            },
        },
    ],
    
    templateFunctions: [runnerTemplateFunction],
};

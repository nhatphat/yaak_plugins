import { PluginDefinition } from "@yaakapp/api";
import { parseFile, formatDataPreview } from "./fileReader";
import { saveData, loadData, saveConfig, loadConfig, hasData } from "./storage";
import { executeWithData, formatExecutionSummary } from "./dataRunner";
import { DEFAULT_CONFIG } from "./types";
import { log, clearLog, getLogFilePath, logError } from "./logger";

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
                    
                    // Check if data is already loaded for this request to pre-fill the path
                    const existingData = await loadData(ctx, requestId);
                    const defaultFilePath = existingData?.filePath || "";
                    
                    // Prompt for file path
                    const filePath = await ctx.prompt.text({
                        id: "load-data-file",
                        title: "Load Data File",
                        label: "Enter the absolute path to your CSV or JSON file:",
                        placeholder: "/path/to/your/data.csv",
                        defaultValue: defaultFilePath,
                        description: "Supports .csv and .json files",
                        required: true,
                    });

                    if (!filePath) {
                        await ctx.toast.show({
                            message: "File loading cancelled",
                            color: "info",
                        });
                        return;
                    }

                    log('Loading file:', filePath, 'for request:', requestId);

                    // Show loading toast
                    await ctx.toast.show({
                        message: "Loading file...",
                        color: "info",
                        timeout: 2000,
                    });

                    // Parse the file
                    const result = await parseFile(filePath);

                    if (!result.success || !result.data) {
                        log('File parsing failed:', result.error);
                        await ctx.toast.show({
                            message: `Failed to load file: ${result.error}`,
                            color: "danger",
                            timeout: 8000,
                        });
                        return;
                    }

                    // Save the data for this specific request
                    await saveData(ctx, requestId, result.data);
                    log('Data loaded for request', requestId, { rows: result.data.rows.length, columns: result.data.columns });

                    // Show success with preview
                    const preview = formatDataPreview(result.data, 3);
                    await ctx.toast.show({
                        message: `Data loaded successfully for this request!\n\n${preview}`,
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
                    
                    // Check if data is loaded for this request
                    const hasLoadedData = await hasData(ctx, requestId);
                    
                    if (!hasLoadedData) {
                        log('No data loaded for request - aborting', requestId);
                        await ctx.toast.show({
                            message: "No data loaded for this request. Please use 'Load Data File' action first.",
                            color: "warning",
                            timeout: 5000,
                        });
                        return;
                    }

                    // Load data and config for this specific request
                    const data = await loadData(ctx, requestId);
                    const config = await loadConfig(ctx, requestId);

                    if (!data) {
                        log('Failed to load data from storage for request', requestId);
                        await ctx.toast.show({
                            message: "Failed to load data. Please reload your data file.",
                            color: "danger",
                        });
                        return;
                    }

                    log('Executing with data for request', requestId, { rows: data.rows.length, config });

                    // Confirm execution
                    const confirmMessage = `Execute request with ${data.rows.length} rows?\n\nFile: ${data.fileName}\nPath: ${data.filePath}\nConcurrency: ${config.maxConcurrency}`;
                    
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
};

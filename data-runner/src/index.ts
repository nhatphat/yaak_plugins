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
                    // Prompt for file path
                    const filePath = await ctx.prompt.text({
                        id: "load-data-file",
                        title: "Load Data File",
                        label: "Enter the absolute path to your CSV or JSON file:",
                        placeholder: "/path/to/your/data.csv",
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

                    log('Loading file:', filePath);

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

                    // Save the data
                    await saveData(ctx, result.data);
                    log('Data loaded', { rows: result.data.rows.length, columns: result.data.columns });

                    // Show success with preview
                    const preview = formatDataPreview(result.data, 3);
                    await ctx.toast.show({
                        message: `Data loaded successfully!\n\n${preview}`,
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
            async onSelect(ctx) {
                try {
                    const currentConfig = await loadConfig(ctx);

                    // Prompt for max concurrency
                    const maxConcurrencyStr = await ctx.prompt.text({
                        id: "config-max-concurrency",
                        title: "Configure Data Runner",
                        label: "Maximum concurrent requests:",
                        placeholder: "10",
                        defaultValue: String(currentConfig.maxConcurrency),
                        description: "How many requests to send in parallel (1-100)",
                        required: true,
                    });

                    if (!maxConcurrencyStr) return;

                    const maxConcurrency = parseInt(maxConcurrencyStr, 10);
                    if (isNaN(maxConcurrency) || maxConcurrency < 1 || maxConcurrency > 100) {
                        await ctx.toast.show({
                            message: "Max concurrency must be between 1 and 100",
                            color: "danger",
                        });
                        return;
                    }

                    // Prompt for delay between batches
                    const delayStr = await ctx.prompt.text({
                        id: "config-delay",
                        title: "Configure Data Runner",
                        label: "Delay between batches (milliseconds):",
                        placeholder: "0",
                        defaultValue: String(currentConfig.delayBetweenBatches),
                        description: "Optional delay to avoid overwhelming servers (0 for no delay)",
                        required: true,
                    });

                    if (!delayStr) return;

                    const delay = parseInt(delayStr, 10);
                    if (isNaN(delay) || delay < 0) {
                        await ctx.toast.show({
                            message: "Delay must be 0 or greater",
                            color: "danger",
                        });
                        return;
                    }

                    // Prompt for stop on error
                    const stopOnErrorStr = await ctx.prompt.text({
                        id: "config-stop-on-error",
                        title: "Configure Data Runner",
                        label: "Stop on first error? (yes/no):",
                        placeholder: "no",
                        defaultValue: currentConfig.stopOnError ? "yes" : "no",
                        description: "Whether to stop execution if a request fails",
                        required: true,
                    });

                    if (!stopOnErrorStr) return;

                    const stopOnError = stopOnErrorStr.toLowerCase() === 'yes' || stopOnErrorStr.toLowerCase() === 'y';

                    // Save configuration
                    await saveConfig(ctx, {
                        maxConcurrency,
                        delayBetweenBatches: delay,
                        stopOnError,
                    });

                    log('Config updated:', { maxConcurrency, delay, stopOnError });

                    await ctx.toast.show({
                        message: `Configuration saved!\n\nMax Concurrency: ${maxConcurrency}\nDelay: ${delay}ms\nStop on Error: ${stopOnError ? 'Yes' : 'No'}`,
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
                    log('Run with Data - started');
                    
                    // Check if data is loaded
                    const hasLoadedData = await hasData(ctx);
                    
                    if (!hasLoadedData) {
                        log('No data loaded - aborting');
                        await ctx.toast.show({
                            message: "No data loaded. Please use 'Load Data File' action first.",
                            color: "warning",
                            timeout: 5000,
                        });
                        return;
                    }

                    // Load data and config
                    const data = await loadData(ctx);
                    const config = await loadConfig(ctx);

                    if (!data) {
                        log('Failed to load data from storage');
                        await ctx.toast.show({
                            message: "Failed to load data. Please reload your data file.",
                            color: "danger",
                        });
                        return;
                    }

                    log('Executing with data:', { rows: data.rows.length, config });

                    // Confirm execution
                    const confirmMessage = `Execute request with ${data.rows.length} rows?\n\nFile: ${data.fileName}\nConcurrency: ${config.maxConcurrency}`;
                    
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
                    log('Execution completed:', summary);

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

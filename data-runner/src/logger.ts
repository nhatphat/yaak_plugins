import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

// Log file in user's home directory so it's easy to find
const LOG_FILE = path.join(os.homedir(), 'yaak-data-runner-debug.log');

/**
 * Log a message to the debug file
 * @param message - The message to log
 * @param data - Optional data to include (will be JSON stringified)
 */
export function log(message: string, data?: any): void {
    const timestamp = new Date().toISOString();
    let logMessage = `[${timestamp}] ${message}`;
    
    if (data !== undefined) {
        try {
            logMessage += ` | DATA: ${JSON.stringify(data, null, 2)}`;
        } catch (e) {
            logMessage += ` | DATA: [Could not stringify: ${String(e)}]`;
        }
    }
    
    logMessage += '\n';
    
    try {
        fs.appendFileSync(LOG_FILE, logMessage, { encoding: 'utf8' });
    } catch (error) {
        // Silently fail if we can't write to log
        // Can't do anything about it without console access
    }
}

/**
 * Log an error with full details
 * @param message - Description of what failed
 * @param error - The error object
 */
export function logError(message: string, error: any): void {
    log(`ERROR: ${message}`, {
        message: error?.message || String(error),
        stack: error?.stack,
        name: error?.name,
        fullError: String(error)
    });
}

/**
 * Clear the log file and start a new session
 */
export function clearLog(): void {
    try {
        if (fs.existsSync(LOG_FILE)) {
            fs.unlinkSync(LOG_FILE);
        }
        log('============================================================');
        log('=== NEW DATA RUNNER PLUGIN SESSION STARTED ===');
        log('============================================================');
        log('Log file location', LOG_FILE);
    } catch (e) {
        // If we can't clear, at least try to log the new session
        log('============================================================');
        log('=== NEW DATA RUNNER PLUGIN SESSION STARTED ===');
        log('============================================================');
    }
}

/**
 * Get the log file path (useful for telling users where to find it)
 */
export function getLogFilePath(): string {
    return LOG_FILE;
}

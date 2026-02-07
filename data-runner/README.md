# Data Runner Plugin for Yaak

A powerful Yaak plugin that enables data-driven API testing by executing HTTP requests with data from CSV or JSON files. Perfect for batch testing, load testing, and parameterized requests.

## Features

- **📁 Multi-Format Support** - Load data from CSV or JSON files
- **🔄 Per-Request Configuration** - Each HTTP request remembers its own data file and settings
- **⚡ Parallel Execution** - Configurable concurrency (1-100 parallel requests)
- **🎯 Smart Template Function** - Autocomplete dropdown for column selection with per-request context
- **⏱️ Rate Limiting** - Control request timing with configurable delays between batches
- **🛑 Error Handling** - Optional stop-on-error to halt execution on first failure
- **📊 Detailed Reports** - Execution summaries with success/failure counts and error details
- **🔍 Debug Logging** - Comprehensive logs written to `~/yaak-data-runner-debug.log`

## Installation

1. Build the plugin:
   ```bash
   npm install
   npm run build
   ```

2. In Yaak, go to **Settings → Plugins → Install Plugin**
3. Point to the `build/index.js` file

## Quick Start Guide

### Step 1: Load Your Data File

1. Open or create an HTTP request in Yaak
2. Right-click on the request
3. Select **"Load Data File"** from the actions menu
4. Enter the absolute path to your CSV or JSON file (e.g., `/Users/yourname/data.csv`)
5. The plugin validates and shows a preview of your data

**Each request stores its own data file path** - you can have different files for different requests!

### Step 2: Use the Template Function (Recommended)

1. In your request (URL, headers, body, params), click to insert a template function
2. Select **"runner"** from the template functions list
3. A dropdown appears showing **only the columns from this request's loaded file**
4. Select the column you want to use
5. The template function `runner(column='columnName')` is inserted

**Alternative:** You can also manually type `{{columnName}}` directly in your request

### Step 3: Configure Execution (Optional)

1. Right-click on the request
2. Select **"Configure Data Runner"**
3. Enter configuration in the format: `max_concurrency=10;delay_time=500;stop_on_error=no`

**Configuration Options:**
- `max_concurrency` (1-100): Parallel requests (default: 10)
- `delay_time` (milliseconds): Wait time between batches (default: 0)
- `stop_on_error` (yes/no): Stop if request fails (default: no)

### Step 4: Run with Data

1. Right-click on the request
2. Select **"Run with Data"**
3. Confirm the execution
4. Watch the progress and view the summary when complete!

## Supported File Formats

### CSV Files (`.csv`)

**Requirements:**
- Must have headers in the first row
- Comma-separated values
- Supports quoted values with commas

**Example:**
```csv
name,email,age,city
Alice,alice@example.com,28,New York
Bob,bob@example.com,35,San Francisco
Charlie,charlie@example.com,42,Seattle
```

### JSON Files (`.json`)

**Supported formats:**
1. Array of objects (most common)
2. Single object (treated as one row)

**Example:**
```json
[
  {"name": "Alice", "email": "alice@example.com", "age": 28, "city": "New York"},
  {"name": "Bob", "email": "bob@example.com", "age": 35, "city": "San Francisco"},
  {"name": "Charlie", "email": "charlie@example.com", "age": 42, "city": "Seattle"}
]
```

## Template Variable Syntax

The plugin supports multiple placeholder formats that get replaced with actual data:

### 1. Simple Placeholder (Manual)
```
{{columnName}}
```

### 2. Runner Template Function (Recommended)
```
runner(column='columnName')
```
- Provides autocomplete dropdown
- Shows only columns from the current request's file
- Per-request context awareness

### 3. Dot Notation (Alternative)
```
runner.columnName
```

### Where Can You Use Templates?

✅ **URL Path**: `https://api.example.com/users/{{userId}}`  
✅ **Query Parameters**: `?email={{email}}&city={{city}}`  
✅ **Headers**: `Authorization: Bearer {{token}}`  
✅ **Request Body** (JSON):
```json
{
  "name": "{{name}}",
  "email": "{{email}}",
  "age": {{age}}
}
```
✅ **Request Body** (form-data, text, etc.)

## Complete Example

### Data File: `users.csv`
```csv
userId,name,email,role
101,Alice,alice@example.com,admin
102,Bob,bob@example.com,user
103,Charlie,charlie@example.com,moderator
```

### HTTP Request Setup
```
Method: POST
URL: https://api.example.com/users/{{userId}}/profile

Headers:
  Content-Type: application/json
  X-User-Role: {{role}}

Body:
{
  "name": "{{name}}",
  "email": "{{email}}",
  "updatedAt": "2024-01-15"
}
```

### Execution Result
The plugin sends 3 requests:

**Request 1:**
```
POST https://api.example.com/users/101/profile
Headers: X-User-Role: admin
Body: {"name": "Alice", "email": "alice@example.com", "updatedAt": "2024-01-15"}
```

**Request 2:**
```
POST https://api.example.com/users/102/profile
Headers: X-User-Role: user
Body: {"name": "Bob", "email": "bob@example.com", "updatedAt": "2024-01-15"}
```

**Request 3:**
```
POST https://api.example.com/users/103/profile
Headers: X-User-Role: moderator
Body: {"name": "Charlie", "email": "charlie@example.com", "updatedAt": "2024-01-15"}
```

## Advanced Features

### Per-Request Storage

Each HTTP request maintains its own:
- ✅ Data file path
- ✅ Column list (for autocomplete)
- ✅ Configuration settings

This means you can have:
- Request A using `users.csv` with columns `userId`, `name`, `email`
- Request B using `products.json` with columns `productId`, `price`, `category`
- Request C using `orders.csv` with columns `orderId`, `total`, `status`

**The template function autocomplete shows only the columns relevant to each request!**

### Batch Execution with Concurrency Control

The plugin processes data in batches based on your concurrency setting:

**Example with 10 rows and `max_concurrency=3`:**
```
Batch 1: Rows 1, 2, 3 (parallel)
  [wait for batch to complete]
Batch 2: Rows 4, 5, 6 (parallel)
  [wait for batch to complete]
Batch 3: Rows 7, 8, 9 (parallel)
  [wait for batch to complete]
Batch 4: Row 10
```

**With `delay_time=500`:**
```
Batch 1 → [500ms delay] → Batch 2 → [500ms delay] → Batch 3 → etc.
```

### Error Handling Strategies

**Option 1: Continue on Error (default)**
```
stop_on_error=no
```
- Executes all requests regardless of failures
- Best for: Data collection, bulk operations where some failures are acceptable

**Option 2: Stop on First Error**
```
stop_on_error=yes
```
- Stops immediately if any request fails
- Best for: Sequential operations, testing critical workflows

## Execution Summary

After running, you'll see a detailed summary:

```
✓ Execution Complete!

Total: 100 requests
Successful: 98 (98%)
Failed: 2 (2%)
Duration: 12.5s

Errors:
• Row 15: 404 Not Found - User not found
• Row 47: 500 Internal Server Error - Database connection failed
```

## Tips & Best Practices

### 🎯 Testing Strategy
1. **Start small** - Test with 2-3 rows first to verify your template works
2. **Check one request** - Send a single request manually before batch execution
3. **Use the preview** - The file load shows a data preview to verify parsing

### ⚡ Performance Optimization
1. **Adjust concurrency** - Start with 10, increase for faster execution (if server allows)
2. **Monitor rate limits** - Add delays if you hit API rate limits
3. **Use appropriate delays** - 100-500ms delay can prevent overwhelming servers

### 🛡️ Error Prevention
1. **Validate data files** - Ensure CSV headers match your template variables
2. **Test error handling** - Try both `stop_on_error` modes to see what fits your use case
3. **Check logs** - Review `~/yaak-data-runner-debug.log` for detailed execution info

### 📝 Workflow Tips
1. **Absolute paths** - Always use full file paths like `/Users/name/data.csv`
2. **Column names** - Use descriptive, consistent column names across files
3. **Template function** - Prefer using the `runner` template function for autocomplete
4. **One file per request** - Keep data files focused on specific test scenarios

## Troubleshooting

### "No data file loaded for this request"

**Problem:** Template function dropdown shows this message

**Solutions:**
- Run "Load Data File" action first
- Verify you're on the correct request (each request has its own file)
- Reload the plugin and try again

### "No file path saved for this request"

**Problem:** "Run with Data" shows this warning

**Solutions:**
- Load a data file using "Load Data File" action
- Check the file path was saved (should show preview toast)

### File Loading Errors

**CSV Parsing Issues:**
- Ensure first row has headers
- Check for proper comma separation
- Verify no empty rows at the beginning

**JSON Parsing Issues:**
- Validate JSON syntax (use [jsonlint.com](https://jsonlint.com))
- Ensure it's an array of objects: `[{...}, {...}]`
- Check for trailing commas or syntax errors

### Template Variables Not Replaced

**Debugging steps:**
1. Check column names match exactly (case-sensitive)
2. Verify file was loaded successfully (check preview toast)
3. Ensure using correct syntax: `{{columnName}}` or `runner(column='columnName')`
4. Check logs: `tail -f ~/yaak-data-runner-debug.log`

### Autocomplete Not Showing Columns

**Solutions:**
1. Reload the plugin (disable/enable in Settings)
2. Load the data file again
3. Check logs to see if columns were saved
4. Ensure you're in the correct request context

## Debug Logging

The plugin writes detailed logs to help troubleshoot issues:

**Log Location:** `~/yaak-data-runner-debug.log`

**View logs in real-time:**
```bash
tail -f ~/yaak-data-runner-debug.log
```

**What's logged:**
- Plugin initialization
- File loading and validation
- Column storage operations
- Template function calls with request IDs
- Request execution details
- Errors and warnings

## Known Limitations

1. **Manual file path entry** - No file picker yet (Yaak API limitation)
2. **Template function display** - Shows as `runner(...)` in editor (Yaak UI behavior)
3. **No response extraction** - Cannot extract values from responses for subsequent requests
4. **No conditional execution** - All rows are processed (no filtering)


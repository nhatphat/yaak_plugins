# Data Runner Plugin for Yaak

A Yaak plugin that allows you to run HTTP requests multiple times with data from CSV or JSON files. This is useful for testing APIs with multiple data sets without manually creating individual requests.

## Features

- **Load CSV and JSON files** - Parse data files and store them for batch execution
- **Configurable execution** - Control concurrency, delays, and error handling
- **Parallel execution** - Send multiple requests simultaneously for faster execution
- **Simple template syntax** - Access row data using `{{columnName}}` syntax
- **Detailed execution reports** - View success/failure counts and error details

## Installation

1. Build the plugin:
   ```bash
   npm install
   npm run build
   ```

2. Load the plugin in Yaak by pointing to the `build/index.js` file

## Usage

### Step 1: Load Data File

1. Right-click on any HTTP request
2. Select **"Load Data File"** from the actions menu
3. Enter the absolute path to your CSV or JSON file
4. The plugin will parse the file and show a preview

**Supported file formats:**
- **CSV files** (`.csv`) - Must have headers in the first row
- **JSON files** (`.json`) - Can be an array of objects or a single object

**Example CSV:**
```csv
userId,email,name
1,alice@example.com,Alice
2,bob@example.com,Bob
3,charlie@example.com,Charlie
```

**Example JSON:**
```json
[
  {"userId": 1, "email": "alice@example.com", "name": "Alice"},
  {"userId": 2, "email": "bob@example.com", "name": "Bob"},
  {"userId": 3, "email": "charlie@example.com", "name": "Charlie"}
]
```

### Step 2: Configure Data Runner (Optional)

1. Right-click on any HTTP request
2. Select **"Configure Data Runner"** from the actions menu
3. Configure the following options:
   - **Max Concurrency** (1-100): How many requests to send in parallel
   - **Delay Between Batches** (milliseconds): Optional delay to avoid overwhelming servers
   - **Stop on Error** (yes/no): Whether to stop execution if a request fails

**Default configuration:**
- Max Concurrency: 10
- Delay: 0ms
- Stop on Error: No

### Step 3: Run with Data

1. Create an HTTP request with template variables referencing your data
2. Use the syntax `{{columnName}}` to access data from the current row
3. Right-click on the request
4. Select **"Run with Data"** from the actions menu
5. The plugin will execute the request once for each row in your data file
6. View the execution summary in the toast notification

**Example Request:**

```
URL: https://api.example.com/users/{{userId}}

Headers:
  Content-Type: application/json

Body:
{
  "email": "{{email}}",
  "name": "{{name}}"
}
```

When executed with the example data above, this will send 3 requests:
1. `GET https://api.example.com/users/1` with body `{"email": "alice@example.com", "name": "Alice"}`
2. `GET https://api.example.com/users/2` with body `{"email": "bob@example.com", "name": "Bob"}`
3. `GET https://api.example.com/users/3` with body `{"email": "charlie@example.com", "name": "Charlie"}`

## Template Variables

The plugin uses a simple template syntax to access row data:

- **Syntax:** `{{dataRunner.columnName}}`
- **Syntax:** `{{columnName}}` where `columnName` matches a column in your data file
- **Available in:** URL, headers, query parameters, and request body
- **Auto-replacement:** The plugin automatically replaces all occurrences before sending

**Example usages:**
- URL path: `/users/{{id}}/posts`
- Query parameter: `?email={{email}}`
- Header: `X-User-ID: {{userId}}`
- JSON body: `{"name": "{{name}}"}`

## Execution Summary

After running requests, the plugin displays a summary including:
- Total number of requests executed
- Number of successful requests (2xx status codes)
- Number of failed requests
- Total execution duration
- Error details for failed requests (first 5 shown)

## Tips

1. **Test with small datasets first** - Start with a few rows to verify your request template works correctly
2. **Use appropriate concurrency** - Higher concurrency is faster but may overwhelm servers or trigger rate limits
3. **Add delays if needed** - Use the delay configuration to space out requests and avoid rate limiting
4. **Absolute paths work best** - Use full file paths (e.g., `/Users/yourname/data.csv`) to avoid path resolution issues

## Troubleshooting

**"No data loaded" error:**
- Make sure you've run "Load Data File" action first
- Verify the file was loaded successfully (check the preview in the toast)

**"File not found" error:**
- Double-check the file path is correct and absolute
- Ensure the file exists and you have read permissions

**Parsing errors:**
- CSV: Ensure the first row contains column headers
- JSON: Verify the JSON is valid (use a JSON validator)
- Check that the file contains actual data rows

**Template variables not replaced:**
- Verify you're using the correct syntax: `{{columnName}}`
- Check that the column name matches exactly (case-sensitive)
- Ensure the data was loaded successfully

**Debug log file:**
- The plugin writes detailed logs to `~/yaak-data-runner-debug.log`
- Check this file if you encounter issues to see what's happening

## Limitations

- File picker API is not yet available - must enter file paths manually
- Template rendering may have limitations depending on Yaak's template engine

## Contributing

This plugin follows the approach suggested by Team Yaak for data runner functionality using request actions and the dialog API. As the Yaak plugin API evolves, this plugin may be updated to use new features like file pickers and custom UI extensions.

## License

This plugin is provided as-is for use with Yaak.

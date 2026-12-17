import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(path.join(__dirname, 'company.db'), { readOnly: true });

const server = new Server(
  { name: 'voxquery-mcp', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'query_company_db',
      description: 'Run a read-only SQLite SELECT query on company.db. Tables: employees(id, name, department, role, salary), sales(id, product, revenue, quarter).',
      inputSchema: {
        type: 'object',
        properties: {
          sql: { type: 'string', description: 'Valid SQLite SELECT query' }
        },
        required: ['sql']
      }
    },
    {
      name: 'web_search',
      description: 'Search external web information for general knowledge, news, or live facts not in the company database.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' }
        },
        required: ['query']
      }
    }
  ]
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === 'query_company_db') {
    const sql = (args.sql || '').trim();
    if (!sql.toLowerCase().startsWith('select')) {
      return { content: [{ type: 'text', text: 'Error: Only SELECT queries are allowed.' }], isError: true };
    }
    try {
      const rows = db.prepare(sql).all();
      return { content: [{ type: 'text', text: JSON.stringify(rows, null, 2) }] };
    } catch (err) {
      return { content: [{ type: 'text', text: `SQL Error: ${err.message}` }], isError: true };
    }
  }

  if (name === 'web_search') {
    try {
      const res = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(args.query)}&format=json&no_html=1`);
      const data = await res.json();
      const summary = data.AbstractText || data.RelatedTopics?.slice(0, 3).map(t => t.Text).join(' | ') || 'No instant summary found.';
      return { content: [{ type: 'text', text: summary }] };
    } catch (err) {
      return { content: [{ type: 'text', text: `Search Error: ${err.message}` }], isError: true };
    }
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
import express from 'express';
import cors from 'cors';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const app = express();
app.use(cors());
app.use(express.json());

const OLLAMA_URL = 'http://127.0.0.1:11434/api/chat';
const OLLAMA_MODEL = 'llama3.1'; // Ensure you have run: ollama pull llama3.1

// Connect to local MCP Server
const transport = new StdioClientTransport({
  command: 'node',
  args: ['../mcp-server/index.js']
});
const mcpClient = new Client({ name: 'voxquery-backend', version: '1.0.0' }, { capabilities: {} });
await mcpClient.connect(transport);

const { tools: mcpTools } = await mcpClient.listTools();
const ollamaTools = mcpTools.map((t) => ({
  type: 'function',
  function: {
    name: t.name,
    description: t.description,
    parameters: t.inputSchema
  }
}));

app.post('/api/ask', async (req, res) => {
  const { prompt } = req.body;
  const messages = [
    {
      role: 'system',
      content: 'You are VoxQuery, a concise voice assistant. Use query_company_db for internal employee/sales data and web_search for external facts. Keep answers clear and natural for text-to-speech.'
    },
    { role: 'user', content: prompt }
  ];

  try {
    let response = await fetch(OLLAMA_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: OLLAMA_MODEL, messages, tools: ollamaTools, stream: false })
    });
    let data = await response.json();
    let msg = data.message;
    let sourceUsed = 'LLM Direct';

    // Handle MCP Tool Calls
    if (msg.tool_calls && msg.tool_calls.length > 0) {
      messages.push(msg);

      for (const toolCall of msg.tool_calls) {
        const toolName = toolCall.function.name;
        const toolArgs = toolCall.function.arguments;
        sourceUsed = toolName === 'query_company_db' ? 'SQLite Database (MCP)' : 'Web Search (MCP)';

        const mcpResult = await mcpClient.callTool({ name: toolName, arguments: toolArgs });
        messages.push({
          role: 'tool',
          content: mcpResult.content[0].text
        });
      }

      // Second pass to synthesize final spoken response
      response = await fetch(OLLAMA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: OLLAMA_MODEL, messages, stream: false })
      });
      data = await response.json();
      msg = data.message;
    }

    res.json({ answer: msg.content, source: sourceUsed });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to process voice query. Is Ollama running?' });
  }
});

app.listen(5000, () => console.log('VoxQuery Backend running on http://localhost:5000'));
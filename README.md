# BKND Agent

Node.js agent using Gemini AI and MCP tools.

## Setup

```bash
npm install
export GEMINI_API_KEY=your_api_key_here
npm start
```

## Usage

The agent can connect to MCP servers and use their tools:

```javascript
// Connect to an MCP server
await agent.connectMCP('filesystem', 'mcp-server-filesystem');

// Call MCP tools
const result = await agent.callTool('filesystem', 'read_file', { path: '/path/to/file' });

// Chat with Gemini
const response = await agent.chat('Your message here');
```

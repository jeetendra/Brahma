import 'dotenv/config';
import { GoogleGenAI, mcpToTool } from '@google/genai';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import readline from 'readline';

class Agent {
  constructor(apiKey) {
    this.genai = new GoogleGenAI(apiKey);
    this.mcpClients = new Map();
  }

  async connectMCP(serverName, command, args = []) {
    const transport = new StdioClientTransport({
      command,
      args
    });
    
    const client = new Client({
      name: 'bknd-agent',
      version: '1.0.0'
    }, {
      capabilities: {}
    });

    await client.connect(transport);
    this.mcpClients.set(serverName, client);
    return client;
  }

  async callTool(serverName, toolName, args = {}) {
    const client = this.mcpClients.get(serverName);
    if (!client) throw new Error(`MCP server ${serverName} not connected`);
    
    return await client.callTool({ name: toolName, arguments: args });
  }

  async chat(message) {

    const result = await this.genai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: [{ parts: [{ text: message }] }],
      config: {
        tools: [mcpToTool(this.mcpClients.get("filesystem")), mcpToTool(this.mcpClients.get("nextjs-atomica"))],
      },
    });
    
    return result.candidates[0].content.parts[0].text;
  }

  async startConversation() {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    console.log('Chat started! Type "exit" to quit.\n');

    const askQuestion = () => {
      rl.question('You: ', async (input) => {
        if (input.toLowerCase() === 'exit') {
          rl.close();
          return;
        }

        try {
          const response = await this.chat(input);
          console.log('Agent:', response, '\n');
        } catch (error) {
          console.log('Error:', error.message, '\n');
        }

        askQuestion();
      });
    };

    askQuestion();
  }

  async run() {
    console.log('Agent started. Loading API key from .env file.');
    
    // Connect to file system MCP server
    try {
      await this.connectMCP('filesystem', 'npx', ['-y', '@modelcontextprotocol/server-filesystem', '/Users/jeetendra.2.singh']);
      console.log('Connected to filesystem MCP server');
      
      const fsClient = this.mcpClients.get('filesystem');
      const fsTools = await fsClient.listTools();
      console.log('Filesystem tools:', fsTools.tools.map(t => t.name));
      
    } catch (error) {
      console.log('Could not connect to filesystem MCP server:', error.message);
    }
    
    // Connect to nextjs-atomica-mcp-server
    try {
      await this.connectMCP('nextjs-atomica', 'node', ['/Users/jeetendra.2.singh/nextjs-atomica-mcp-server/index.js']);
      console.log('Connected to nextjs-atomica-mcp-server');
      
      // List available tools
      const client = this.mcpClients.get('nextjs-atomica');
      const tools = await client.listTools();
      console.log('NextJS Atomica tools:', tools.tools.map(t => t.name));
      
    } catch (error) {
      console.log('Could not connect to nextjs-atomica-mcp-server:', error.message);
    }
    
    // Start interactive conversation
    await this.startConversation();
  }
}

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Please set GEMINI_API_KEY environment variable');
  process.exit(1);
}

const agent = new Agent(apiKey);
agent.run().catch(console.error);

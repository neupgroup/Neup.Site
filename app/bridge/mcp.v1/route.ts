/*
::neup.documentation::bridge-mcp-v1
::api POST /bridge/mcp.v1

MCP entry point for Neup.Sites projects and tools.

::end
*/

import { NextRequest, NextResponse } from 'next/server';

const MCP_PROTOCOL_VERSION = '2025-03-26';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

/*
 * Creates a JSON-RPC response with the request identifier.
 */
function createJsonRpcResponse(id: JsonRpcRequest['id'], result: unknown) {
  return NextResponse.json({ jsonrpc: '2.0', id: id ?? null, result });
}

/*
 * Creates a JSON-RPC error response.
 */
function createJsonRpcError(id: JsonRpcRequest['id'], code: number, message: string) {
  return NextResponse.json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
}

/*
 * Handles the initial MCP protocol handshake.
 */
function handleInitialize(id: JsonRpcRequest['id']) {
  return createJsonRpcResponse(id, {
    protocolVersion: MCP_PROTOCOL_VERSION,
    capabilities: { tools: { listChanged: false } },
    serverInfo: { name: 'neup-sites', version: '1.0.0' },
  });
}

/*
 * Lists the tools exposed by the Neup.Sites MCP server.
 */
function handleToolsList(id: JsonRpcRequest['id']) {
  return createJsonRpcResponse(id, {
    tools: [
      {
        name: 'projects_list',
        title: 'List Neup.Sites projects',
        description: 'View all Neup.Sites projects available to the authenticated account.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      },
    ],
  });
}

/*
 * Routes MCP JSON-RPC requests to the supported discovery handlers.
 */
export async function POST(request: NextRequest) {
  let payload: JsonRpcRequest;

  try {
    payload = await request.json() as JsonRpcRequest;
  } catch {
    return createJsonRpcError(null, -32700, 'Parse error.');
  }

  if (payload.jsonrpc !== '2.0' || typeof payload.method !== 'string') {
    return createJsonRpcError(payload.id, -32600, 'Invalid request.');
  }

  if (payload.method === 'initialize') return handleInitialize(payload.id);
  if (payload.method === 'notifications/initialized') return new NextResponse(null, { status: 202 });
  if (payload.method === 'ping') return createJsonRpcResponse(payload.id, {});
  if (payload.method === 'tools/list') return handleToolsList(payload.id);

  if (payload.method === 'tools/call') {
    const name = payload.params?.name;
    if (name === 'projects_list') {
      return createJsonRpcError(payload.id, -32001, 'Use /bridge/mcp.v1/projects/list to call this tool.');
    }
    return createJsonRpcError(payload.id, -32602, 'Unknown tool.');
  }

  return createJsonRpcError(payload.id, -32601, 'Method not found.');
}

/*
 * Advertises the MCP server endpoint to clients that probe it with GET.
 */
export async function GET() {
  return NextResponse.json({
    name: 'neup-sites',
    protocolVersion: MCP_PROTOCOL_VERSION,
    endpoint: '/bridge/mcp.v1',
    tools: ['/bridge/mcp.v1/projects/list'],
  });
}

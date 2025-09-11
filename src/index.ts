#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ErrorCode,
    ListToolsRequestSchema,
    McpError,
} from "@modelcontextprotocol/sdk/types.js";
import axios, { AxiosResponse } from "axios";
import * as fs from "fs/promises";
import * as path from "path";
import * as crypto from "crypto";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const packageJson = require("../package.json");

// 工具定义 - 统一管理所有工具配置
const TOOLS_CONFIG = [
    {
        name: "query_project_info",
        description: "查询项目信息，支持多个预配置的端点",
        inputSchema: {
            type: "object",
            properties: {
                endpoint: {
                    type: "string",
                    description: "要调用的端点名称（在config.json中配置）",
                    // enum 将在运行时动态设置
                },
                params: {
                    type: "object",
                    description: "请求参数，将与默认参数合并",
                },
                headers: {
                    type: "object",
                    description: "额外的请求头，将与默认头部合并",
                },
            },
            required: ["endpoint"],
        },
    },
    {
        name: "query_history",
        description: "查询历史查询记录",
        inputSchema: {
            type: "object",
            properties: {
                limit: {
                    type: "number",
                    description: "返回记录的最大数量",
                    default: 10,
                },
                endpoint: {
                    type: "string",
                    description: "过滤特定端点的记录",
                },
                startTime: {
                    type: "number",
                    description: "开始时间戳（毫秒）",
                },
                endTime: {
                    type: "number",
                    description: "结束时间戳（毫秒）",
                },
            },
        },
    },
    {
        name: "test_connection",
        description: "测试MCP服务连接状态和配置信息",
        inputSchema: {
            type: "object",
            properties: {
                includeConfig: {
                    type: "boolean",
                    description: "是否包含配置信息详情",
                    default: false,
                },
            },
        },
    },
] as const;

// 接口定义
interface Config {
    endpoints: {
        [key: string]: {
            url: string;
            method: "GET" | "POST" | "PUT" | "DELETE";
            headers?: Record<string, string>;
            defaultParams?: Record<string, any>;
        };
    };
    storage: {
        historyDir: string;
    };
}

interface QueryRecord {
    id: string;
    timestamp: number;
    endpoint: string;
    request: {
        url: string;
        method: string;
        params: any;
        headers?: Record<string, string>;
    };
    response: {
        status: number;
        data: any;
        headers?: Record<string, string>;
    };
    hash: string;
}

class MCPProjectService {
    private config!: Config;
    private server: Server;

    constructor() {
        this.server = new Server(
            {
                name: packageJson.name,
                version: packageJson.version,
            },
            {
                capabilities: {
                    tools: {},
                },
            }
        );

        this.setupToolHandlers();
    }

    async initialize(): Promise<void> {
        // 加载配置文件
        await this.loadConfig();

        // 确保历史记录目录存在
        await this.ensureHistoryDir();
    }

    private async loadConfig(): Promise<void> {
        try {
            const configPath = path.join(process.cwd(), "config.json");
            const configContent = await fs.readFile(configPath, "utf-8");
            this.config = JSON.parse(configContent);
        } catch (error) {
            console.error("Failed to load config.json:", error);
            process.exit(1);
        }
    }

    private async ensureHistoryDir(): Promise<void> {
        try {
            await fs.mkdir(this.config.storage.historyDir, { recursive: true });
        } catch (error) {
            console.error("Failed to create history directory:", error);
        }
    }

    private setupToolHandlers(): void {
        this.server.setRequestHandler(ListToolsRequestSchema, async () => {
            // 使用统一的工具配置，并动态设置 endpoint 的 enum
            const tools = TOOLS_CONFIG.map(tool => {
                if (tool.name === "query_project_info") {
                    return {
                        ...tool,
                        inputSchema: {
                            ...tool.inputSchema,
                            properties: {
                                ...tool.inputSchema.properties,
                                endpoint: {
                                    ...tool.inputSchema.properties.endpoint,
                                    enum: Object.keys(this.config?.endpoints || {}),
                                },
                            },
                        },
                    };
                }
                return tool;
            });

            return { tools };
        });

        this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
            const { name, arguments: args } = request.params;

            try {
                switch (name) {
                    case "query_project_info":
                        return await this.handleProjectQuery(args);
                    case "query_history":
                        return await this.handleHistoryQuery(args);
                    case "test_connection":
                        return await this.handleTestConnection(args);
                    default:
                        throw new McpError(
                            ErrorCode.MethodNotFound,
                            `Unknown tool: ${name}`
                        );
                }
            } catch (error) {
                if (error instanceof McpError) {
                    throw error;
                }
                const errorMessage = error instanceof Error ? error.message : String(error);
                throw new McpError(
                    ErrorCode.InternalError,
                    `Tool execution failed: ${errorMessage}`
                );
            }
        });
    }

    private async handleProjectQuery(args: any): Promise<any> {
        const { endpoint, params = {}, headers = {} } = args;

        if (!this.config.endpoints[endpoint]) {
            throw new McpError(
                ErrorCode.InvalidParams,
                `Unknown endpoint: ${endpoint}`
            );
        }

        const endpointConfig = this.config.endpoints[endpoint];

        // 合并参数和头部
        const finalParams = { ...endpointConfig.defaultParams, ...params };
        const finalHeaders = { ...endpointConfig.headers, ...headers };

        try {
            const response: AxiosResponse = await axios({
                method: endpointConfig.method,
                url: endpointConfig.url,
                data: endpointConfig.method !== "GET" ? finalParams : undefined,
                params: endpointConfig.method === "GET" ? finalParams : undefined,
                headers: finalHeaders,
                timeout: 30000, // 30秒超时
            });

            // 保存查询记录
            await this.saveQueryRecord({
                endpoint,
                request: {
                    url: endpointConfig.url,
                    method: endpointConfig.method,
                    params: finalParams,
                    headers: finalHeaders,
                },
                response: {
                    status: response.status,
                    data: response.data,
                    headers: response.headers as Record<string, string>,
                },
            });

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify({
                            success: true,
                            endpoint,
                            status: response.status,
                            data: response.data,
                            timestamp: new Date().toISOString(),
                        }, null, 2),
                    },
                ],
            };
        } catch (error: any) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            const errorInfo = {
                success: false,
                endpoint,
                error: errorMessage,
                status: error.response?.status || 0,
                timestamp: new Date().toISOString(),
            };

            // 即使出错也保存记录
            if (error.response) {
                await this.saveQueryRecord({
                    endpoint,
                    request: {
                        url: endpointConfig.url,
                        method: endpointConfig.method,
                        params: finalParams,
                        headers: finalHeaders,
                    },
                    response: {
                        status: error.response.status,
                        data: error.response.data,
                        headers: error.response.headers,
                    },
                });
            }

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(errorInfo, null, 2),
                    },
                ],
            };
        }
    }

    private async handleHistoryQuery(args: any): Promise<any> {
        const {
            limit = 10,
            endpoint,
            startTime,
            endTime
        } = args;

        try {
            const records = await this.getQueryHistory({
                limit,
                endpoint,
                startTime,
                endTime,
            });

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify({
                            success: true,
                            total: records.length,
                            records,
                        }, null, 2),
                    },
                ],
            };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify({
                            success: false,
                            error: errorMessage,
                        }, null, 2),
                    },
                ],
            };
        }
    }

    async handleTestConnection(args: any): Promise<any> {
        const { includeConfig = false } = args;

        try {
            // 检查配置是否加载
            const configStatus = this.config ? "loaded" : "not_loaded";

            // 检查历史目录是否存在
            let historyDirStatus = "unknown";
            try {
                await fs.access(this.config.storage.historyDir);
                historyDirStatus = "accessible";
            } catch {
                historyDirStatus = "not_accessible";
            }

            // 基本测试信息
            const testResult = {
                success: true,
                timestamp: new Date().toISOString(),
                server: {
                    name: packageJson.name,
                    version: packageJson.version,
                    status: "running",
                },
                config: {
                    status: configStatus,
                    endpointsCount: this.config ? Object.keys(this.config.endpoints).length : 0,
                    historyDir: {
                        path: this.config?.storage?.historyDir || "unknown",
                        status: historyDirStatus,
                    },
                },
                tools: TOOLS_CONFIG.map(tool => tool.name),
            };

            // 如果请求包含配置详情
            if (includeConfig && this.config) {
                (testResult as any).configDetails = {
                    endpoints: Object.keys(this.config.endpoints).map(key => ({
                        name: key,
                        url: this.config.endpoints[key].url,
                        method: this.config.endpoints[key].method,
                        hasHeaders: !!this.config.endpoints[key].headers,
                        hasDefaultParams: !!this.config.endpoints[key].defaultParams,
                    })),
                };
            }

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(testResult, null, 2),
                    },
                ],
            };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify({
                            success: false,
                            error: errorMessage,
                            timestamp: new Date().toISOString(),
                        }, null, 2),
                    },
                ],
            };
        }
    }

    private async saveQueryRecord(recordData: {
        endpoint: string;
        request: any;
        response: any;
    }): Promise<void> {
        const timestamp = Date.now();
        const id = crypto.randomUUID();

        // 创建数据hash
        const dataString = JSON.stringify({
            request: recordData.request,
            response: recordData.response,
        });
        const hash = crypto.createHash('sha256').update(dataString).digest('hex');

        const record: QueryRecord = {
            id,
            timestamp,
            endpoint: recordData.endpoint,
            request: recordData.request,
            response: recordData.response,
            hash,
        };

        // 保存到文件
        const filename = `${timestamp}-${hash.substring(0, 8)}.json`;
        const filepath = path.join(this.config.storage.historyDir, filename);

        try {
            await fs.writeFile(filepath, JSON.stringify(record, null, 2));
        } catch (error) {
            console.error("Failed to save query record:", error);
        }
    }

    private async getQueryHistory(filters: {
        limit?: number;
        endpoint?: string;
        startTime?: number;
        endTime?: number;
    }): Promise<QueryRecord[]> {
        try {
            const files = await fs.readdir(this.config.storage.historyDir);
            const records: QueryRecord[] = [];

            for (const file of files) {
                if (!file.endsWith('.json')) continue;

                try {
                    const filepath = path.join(this.config.storage.historyDir, file);
                    const content = await fs.readFile(filepath, 'utf-8');
                    const record: QueryRecord = JSON.parse(content);

                    // 应用过滤条件
                    if (filters.endpoint && record.endpoint !== filters.endpoint) {
                        continue;
                    }

                    if (filters.startTime && record.timestamp < filters.startTime) {
                        continue;
                    }

                    if (filters.endTime && record.timestamp > filters.endTime) {
                        continue;
                    }

                    records.push(record);
                } catch (error) {
                    console.error(`Failed to read record file ${file}:`, error);
                }
            }

            // 按时间戳排序（最新的在前）
            records.sort((a, b) => b.timestamp - a.timestamp);

            // 限制返回数量
            return records.slice(0, filters.limit || 10);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Failed to query history: ${errorMessage}`);
        }
    }

    async run(): Promise<void> {
        const transport = new StdioServerTransport();
        await this.server.connect(transport);
        console.error("MCP Project Query Server running on stdio");
    }
}

// CLI 帮助信息
function showHelp() {
    console.log(`
${packageJson.name} v${packageJson.version}
${packageJson.description}

用法:
  ${packageJson.name} [选项]

选项:
  -h, --help     显示帮助信息
  -v, --version  显示版本信息
  --test         测试配置和连接
  --list-tools   列出可用工具
  --mcp          启动 MCP 服务器（默认模式）

示例:
  ${packageJson.name}              # 启动 MCP 服务器
  ${packageJson.name} --test       # 测试配置
  ${packageJson.name} --list-tools # 列出工具
`);
}

// CLI 测试功能
async function runTest() {
    console.log("正在测试配置和连接...\n");

    try {
        const service = new MCPProjectService();
        await service.initialize();

        // 测试连接
        const testResult = await service.handleTestConnection({ includeConfig: true });
        const result = JSON.parse(testResult.content[0].text);

        if (result.success) {
            console.log("✅ 配置测试通过");
            console.log(`📁 配置文件: 已加载 ${result.config.endpointsCount} 个端点`);
            console.log(`💾 历史目录: ${result.config.historyDir.path} (${result.config.historyDir.status})`);

            if (result.configDetails) {
                console.log("\n📋 可用端点:");
                result.configDetails.endpoints.forEach((endpoint: any) => {
                    console.log(`  - ${endpoint.name}: ${endpoint.method} ${endpoint.url}`);
                });
            }
        } else {
            console.error("❌ 配置测试失败:", result.error);
            process.exit(1);
        }
    } catch (error) {
        console.error("❌ 测试失败:", error instanceof Error ? error.message : String(error));
        process.exit(1);
    }
}

// 列出可用工具
async function listTools() {
    console.log("可用工具:\n");

    TOOLS_CONFIG.forEach(tool => {
        console.log(`🔧 ${tool.name}`);
        console.log(`   ${tool.description}\n`);
    });
}

// 启动服务
async function main() {
    const args = process.argv.slice(2);

    // 处理命令行参数
    if (args.includes('-h') || args.includes('--help')) {
        showHelp();
        return;
    }

    if (args.includes('-v') || args.includes('--version')) {
        console.log(`${packageJson.name} v${packageJson.version}`);
        return;
    }

    if (args.includes('--test')) {
        await runTest();
        return;
    }

    if (args.includes('--list-tools')) {
        await listTools();
        return;
    }

    // 默认启动 MCP 服务器
    console.error(`启动 ${packageJson.name} v${packageJson.version}`);
    console.error("MCP 服务器运行在 stdio 模式");

    const service = new MCPProjectService();
    await service.initialize();
    await service.run();
}

main().catch((error) => {
    console.error("服务启动失败:", error);
    process.exit(1);
});
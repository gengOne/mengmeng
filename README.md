# MCP 项目查询服务

这是一个基于 Model Context Protocol (MCP) 的服务器，用于处理项目信息查询请求。服务器支持多个预配置的 API 端点，并自动记录所有查询历史。

## 功能特性

- 🔧 **可配置的 API 端点**：通过 `config.json` 管理多个 API 端点
- 📝 **自动历史记录**：每次查询都会生成带时间戳和哈希的历史记录
- 🔍 **历史查询功能**：支持按时间、端点等条件查询历史记录
- 🚀 **高性能**：使用 TypeScript 和现代 Node.js 特性
- 🛡️ **错误处理**：完整的错误处理和日志记录

## 安装设置

### 1. 安装依赖

```bash
npm install
```

### 2. 配置端点

编辑 `config.json` 文件，配置你的 API 端点：

```json
{
  "endpoints": {
    "your_endpoint_name": {
      "url": "https://your-api.com/endpoint",
      "method": "POST",
      "headers": {
        "Content-Type": "application/json",
        "Authorization": "Bearer YOUR_TOKEN"
      },
      "defaultParams": {
        "param1": "default_value"
      }
    }
  },
  "storage": {
    "historyDir": "./query_history"
  }
}
```

### 3. 构建项目

```bash
npm run build
```

### 4. 启动服务

#### MCP 服务器模式

```bash
npm start
```

或者在开发模式下运行：

```bash
npm run dev
```

#### CLI 命令行模式

项目支持多种 CLI 调用方式：

```bash
# 显示帮助信息
npx project-query-mcp --help

# 显示版本信息
npx project-query-mcp --version

# 测试配置和连接
npx project-query-mcp --test

# 列出可用工具
npx project-query-mcp --list-tools

# 启动 MCP 服务器（默认模式）
npx project-query-mcp
```

**本地开发时使用：**

```bash
# 构建后直接运行
node dist/index.js --help
node dist/index.js --test
node dist/index.js --list-tools
```

**全局安装后使用：**

```bash
# 全局安装
npm install -g .

# 直接使用命令
project-query-mcp --help
project-query-mcp --test
project-query-mcp --list-tools
```

## MCP 配置

### CLI 模式 vs MCP 服务器模式

项目支持两种运行模式：

- **CLI 模式**：用于测试、调试和独立使用，支持 `--test`、`--list-tools` 等命令
- **MCP 服务器模式**：用于与 Kiro IDE 等 MCP 客户端集成，提供持续的服务

### 在 Kiro IDE 中配置

要在 Kiro IDE 中使用此 MCP 服务器，推荐使用 Node.js 环境运行。需要在 MCP 配置文件中添加服务器配置。

#### 推荐配置（Node.js 环境）

在项目根目录创建或编辑 `.kiro/settings/mcp.json` 文件：

```json
{
  "mcpServers": {
    "project-query-mcp": {
      "command": "node",
      "args": ["dist/index.js"],
      "cwd": "/path/to/your/project-query-mcp",
      "env": {
        "NODE_ENV": "production"
      },
      "disabled": false,
      "autoApprove": [
        "test_connection"
      ]
    }
  }
}
```

#### 全局安装配置

如果已全局安装包，可以在用户级别配置文件 `~/.kiro/settings/mcp.json` 中添加：

```json
{
  "mcpServers": {
    "project-query-mcp": {
      "command": "npx",
      "args": ["project-query-mcp"],
      "disabled": false,
      "autoApprove": [
        "test_connection"
      ]
    }
  }
}
```

### 配置参数说明

- **command**: 启动服务器的命令（推荐使用 `node`）
- **args**: 命令参数数组，指向编译后的 `dist/index.js`
- **cwd**: 工作目录，必须指向项目根目录
- **env**: 环境变量（可选）
- **disabled**: 是否禁用此服务器
- **autoApprove**: 自动批准的工具列表

### 配置前准备

在配置 MCP 之前，确保完成以下步骤：

1. **安装依赖**：`npm install`
2. **构建项目**：`npm run build`
3. **测试配置**：`node dist/index.js --test` 验证配置文件正确
4. **测试运行**：`node dist/index.js` 验证服务器可以正常启动

### 验证配置

配置完成后，可以通过以下方式验证：

1. **命令行测试**：
   ```bash
   # 在项目目录下测试
   node dist/index.js --test
   ```

2. **重启 Kiro IDE** 或使用命令面板中的 "MCP: Reconnect Servers"

3. **测试连接**：在 Kiro 中调用 `test_connection` 工具

4. **查看 MCP 面板**：确认服务器状态为 "Connected"

5. **查看工具列表**：确认三个工具都可用：
   - `query_project_info`
   - `query_history` 
   - `test_connection`

### 其他运行方式

#### 使用 npx 运行（全局安装后）

如果已经全局安装了包，也可以使用 npx 来运行：

```json
{
  "mcpServers": {
    "project-query-mcp": {
      "command": "npx",
      "args": ["project-query-mcp"],
      "disabled": false,
      "autoApprove": [
        "test_connection"
      ]
    }
  }
}
```

### 故障排除

#### 服务器连接失败

1. **检查路径**：确保 `cwd` 路径正确，且包含编译后的 `dist/index.js` 文件
2. **检查依赖**：运行 `npm install` 确保所有依赖已安装
3. **检查构建**：运行 `npm run build` 确保项目已正确编译
4. **查看日志**：在 Kiro 的 MCP 面板中查看详细错误信息

#### 工具不可用

1. **检查配置文件**：确保 `config.json` 文件存在且格式正确
2. **检查权限**：确保历史记录目录有写权限
3. **重新连接**：使用 "MCP: Reconnect Servers" 命令

## 配置说明

### endpoints 配置

每个端点包含以下字段：

- `url`: API 端点的完整 URL
- `method`: HTTP 方法（GET, POST, PUT, DELETE）
- `headers`: 默认请求头（可选）
- `defaultParams`: 默认请求参数（可选）

### storage 配置

- `historyDir`: 历史记录文件保存目录

## CLI 使用说明

### 命令行选项

| 选项            | 说明                        |
| --------------- | --------------------------- |
| `-h, --help`    | 显示帮助信息                |
| `-v, --version` | 显示版本信息                |
| `--test`        | 测试配置文件和连接状态      |
| `--list-tools`  | 列出所有可用的 MCP 工具     |
| `--mcp`         | 启动 MCP 服务器（默认模式） |

### 使用示例

#### 测试配置

在配置 MCP 之前，建议先测试配置文件是否正确：

```bash
# 测试配置和连接
npx project-query-mcp --test
```

输出示例：
```
正在测试配置和连接...

✅ 配置测试通过
📁 配置文件: 已加载 2 个端点
💾 历史目录: ./query_history (accessible)

📋 可用端点:
  - project_info: POST https://api.example.com/project/info
  - user_stats: GET https://api.example.com/users/stats
```

#### 查看可用工具

```bash
# 列出所有工具
npx project-query-mcp --list-tools
```

输出示例：
```
可用工具:

🔧 query_project_info
   查询项目信息，支持多个预配置的端点

🔧 query_history
   查询历史查询记录

🔧 test_connection
   测试MCP服务连接状态和配置信息
```

#### 调试和开发

```bash
# 本地开发时直接运行
node dist/index.js --test

# 查看版本信息
node dist/index.js --version

# 显示帮助
node dist/index.js --help
```

## 可用工具

### 1. query_project_info

查询项目信息的主要工具。

**参数：**
- `endpoint` (必需): 要调用的端点名称
- `params` (可选): 请求参数，会与默认参数合并
- `headers` (可选): 额外的请求头，会与默认头部合并

**示例：**
```json
{
  "endpoint": "project_info",
  "params": {
    "project_id": "12345",
    "include_metrics": true
  },
  "headers": {
    "X-Custom-Header": "value"
  }
}
```

### 2. query_history

查询历史查询记录。

**参数：**
- `limit` (可选): 返回记录的最大数量，默认 10
- `endpoint` (可选): 过滤特定端点的记录
- `startTime` (可选): 开始时间戳（毫秒）
- `endTime` (可选): 结束时间戳（毫秒）

**示例：**
```json
{
  "limit": 20,
  "endpoint": "project_info",
  "startTime": 1703980800000
}
```

## 历史记录格式

每个查询都会生成一个 JSON 文件，包含以下信息：

```json
{
  "id": "uuid",
  "timestamp": 1703980800000,
  "endpoint": "project_info",
  "request": {
    "url": "https://api.example.com/project/info",
    "method": "POST",
    "params": {...},
    "headers": {...}
  },
  "response": {
    "status": 200,
    "data": {...},
    "headers": {...}
  },
  "hash": "sha256_hash"
}
```

## 文件结构

```
mcp-project-query-server/
├── src/
│   └── index.ts              # 主服务文件
├── dist/                     # 编译输出目录
├── query_history/            # 历史记录存储目录
├── config.json               # 配置文件
├── package.json
├── tsconfig.json
└── README.md
```

## 开发指南

### 添加新的端点

1. 在 `config.json` 中添加新的端点配置
2. 重启服务器
3. 新端点将自动在工具列表中可用

### 自定义历史记录处理

历史记录保存在 `config.storage.historyDir` 指定的目录中。每个文件名格式为：`{timestamp}-{hash}.json`

### 错误处理

服务器包含完整的错误处理机制：
- 网络请求超时（30秒）
- 配置文件错误
- API 响应错误
- 文件系统错误

## 使用场景

1. **项目监控**：定期查询项目健康状态和统计信息
2. **用户管理**：查询和管理用户信息
3. **数据分析**：收集和分析 API 调用历史
4. **系统集成**：作为中间层连接不同的系统

## 注意事项

- 确保 API 端点的认证信息正确配置
- 历史记录目录需要有写权限
- 建议定期清理历史记录文件以避免磁盘空间不足
- 在生产环境中使用时，注意保护敏感的配置信息

## 故障排除

### 常见问题

1. **配置文件加载失败**
   - 检查 `config.json` 文件是否存在且格式正确
   - 确保文件编码为 UTF-8

2. **历史记录保存失败**
   - 检查历史记录目录权限
   - 确保磁盘空间充足

3. **API 请求失败**
   - 检查网络连接
   - 验证 API 端点和认证信息
   - 查看错误日志获取详细信息

## 许可证

MIT License
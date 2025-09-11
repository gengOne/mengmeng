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

```bash
npm start
```

或者在开发模式下运行：

```bash
npm run dev
```

## 配置说明

### endpoints 配置

每个端点包含以下字段：

- `url`: API 端点的完整 URL
- `method`: HTTP 方法（GET, POST, PUT, DELETE）
- `headers`: 默认请求头（可选）
- `defaultParams`: 默认请求参数（可选）

### storage 配置

- `historyDir`: 历史记录文件保存目录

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
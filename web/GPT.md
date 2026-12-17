# 用 GPT 操作寻星

电脑上的 Node.js 进程负责调用 [OpenAI Responses API](https://developers.openai.com/api/docs/guides/function-calling)，星图只接收白名单内的函数名和 JSON 参数。普通启动不调用模型，也不开放远程控制端口。

## 本地启动

使用 Node.js 24 和 Google Chrome。在仓库根目录执行以下命令。密钥由终端隐藏输入，也可以通过自己的密钥管理器注入。

```bash
npm install --no-save --package-lock=false playwright-core@1.62.1
read -rsp 'OpenAI API Key ' OPENAI_API_KEY && echo
export OPENAI_API_KEY
read -rp '支持函数调用的模型 ID ' OPENAI_MODEL
export OPENAI_MODEL
node scripts/fieldsky-gpt.cjs
```

电脑会打开一个独立的临时星图窗口。在终端输入「暂停时间，找到天狼星并居中，打开夜视」。每行是独立请求，共用当前星图状态，可在同一行连续操作。输入 `/quit` 退出。初次使用请在星图中设置观测地点。居中地平线以下的对象并不表示当地可见。

请求会将指令、工具定义和调用结果发送给 OpenAI，可能产生费用。结果含观测时间、视角、目标等，不含观测经纬度。不要在指令中输入密钥。单次请求最多 10 轮，失败前已完成的动作不会回滚。

## Android 调试版

用 `./dev build` 打包，在已授权 USB 调试的设备上安装并打开调试版，保持星图在前台。确认 ADB 服务已启动且 WebView 支持调试，然后运行 `node scripts/fieldsky-gpt.cjs --android`。多设备时设置 ANDROID_SERIAL。脚本只连接 org.fieldsky.app，不会自动安装或覆盖应用。手机上视角、夜视等变化沿用原有偏好保存规则。

旧配置如果缺少下列段落，用 `./dev config get` 导出配置，补全后用 `./dev config put` 从标准输入导入。关闭或删除该段并重启可停用页面接口。无需在手机上保存密钥。

```toml
[features.skyTools]
enabled = true
```

## 离线检查与复用

运行 `node scripts/test-sky-tools.cjs` 测试浏览器及模拟模型调用。运行 `node scripts/fieldsky-gpt.cjs --offline` 可直接逐行输入以下 JSON，也可加 `--android`。

```json
["sky_state",{}]
["sky_search",{"query":"天狼星"}]
["sky_center",{"id":"HIP 32349"}]
["sky_view",{"azimuth":180,"altitude":30,"fov":45}]
["sky_night",{"on":true}]
["sky_speed",{"rate":0}]
["sky_live",{}]
```

已有 Node.js 服务可从 `scripts/fieldsky-gpt.cjs` 导入 skyTools 作为 Responses 的 tools 参数。用 `const execute = await connect(page)` 绑定受信任的 Playwright 星图页面。对 function_call 调用 `await execute(call.name, JSON.parse(call.arguments))`，将返回值序列化为 function_call_output 并保留原 call_id。完整循环见同文件的 ask 函数。禁止将模型文本当作脚本执行。

搜索返回 matches 数组，空数组表示无结果。其他成功调用返回 state。失败返回 error，如 unknown_target、invalid_arguments、invalid_fov、feature_disabled、page_hidden。搜索和居中受 search 开关约束，夜视、倍速和恢复现在分别受 night、speed、time 开关约束。

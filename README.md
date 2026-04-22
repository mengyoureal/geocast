# Location Podcast (位置播客)

一个基于 AI 的位置感应播客生成器。在地图上点击任何位置，系统都会自动生成一段关于该地历史、文化、美食和趣闻的二人对话式播客。

## 核心技术
- **地图展示**: Google Maps JavaScript API
- **内容生成**: Gemini 3 Flash (生成对话剧本)
- **语音合成**: Gemini 3.1 Flash TTS (多角色语音合成，支持 Alex 和 Sam 两个声音)
- **前端框架**: React + TypeScript + Tailwind CSS
- **动画效果**: Framer Motion (motion/react)
- **后端服务**: Express (支持静态文件托管与 API 扩展)

## 功能流程
1. **地图交互**: 用户在精美的暗色地图上点击感兴趣的点。
2. **剧本创作**: Gemini 根据坐标识别地理位置，并创作 Alex 与 Sam 之间的 1 分钟对谈剧本。
3. **音频合成**: 使用最新的 Gemini TTS 模型，将剧本转化为具有情感色彩的双人音频流。
4. **沉浸式播放**: 用户通过玻璃拟态风格的播放器收听，伴有实时波动动画。

## 关键修复：ApiProjectMapError
如果你在预览时看到此错误，请按照以下步骤操作：
1. 访问 [Google Cloud Console API Library](https://console.cloud.google.com/google/maps-apis/library/maps-backend.googleapis.com)。
2. 确保在页面顶部选择了你正在使用的项目。
3. 点击 **"ENABLE" (启用)** 按钮。
4. 启用后可能需要等待 1-2 分钟生效，然后刷新应用即可。

## 所需 API Key 清单
为了运行此应用，你需要在 Secrets 或 `.env` 中配置以下 Key：

1. **GEMINI_API_KEY**:
   - 获取地址: [Google AI Studio](https://aistudio.google.com/)
   - 用途: 核心生成逻辑与语音合成。

2. **VITE_GOOGLE_MAPS_API_KEY**:
   - 获取地址: [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/)
   - 权限: 需要启用 `Maps JavaScript API`。
   - 用途: 地图渲染与交互。

## 部署说明
1. 安装依赖: `npm install`
2. 配置环境变量 (参考 `.env.example`)
3. 启动开发服务器: `npm run dev`
4. 访问 `http://localhost:3000`

## 注意事项
- 本应用遵循 "Gemini on Frontend" 原则，确保 AI 调用的高性能与稳定性。
- 语音播放使用 Web Audio API 处理返回的 24kHz PCM 原始音频流。
- 推荐使用现代浏览器（Chrome/Edge/Safari）以获得最佳交互体验。

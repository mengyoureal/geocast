/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { GoogleMap, useJsApiLoader, Autocomplete } from '@react-google-maps/api';
import { GoogleGenAI, Modality } from "@google/genai";
import { 
  AudioLines, 
  MapPin, 
  Navigation, 
  X, 
  Play, 
  Pause, 
  Loader2,
  Mic2,
  Music4,
  Search,
  Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
interface LocationData {
  lat: number;
  lng: number;
  name?: string;
  description?: string;
}

interface PodcastState {
  status: 'idle' | 'generating' | 'ready' | 'error';
  audioUrl?: string;
  transcript?: string;
  error?: string;
}

// --- Constants ---
const mapContainerStyle = {
  width: '100vw',
  height: '100vh'
};

const center = {
  lat: 39.9042, // Beijing
  lng: 116.4074
};

const libraries: any[] = ['places'];

const darkMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#d59563" }],
  },
  {
    featureType: "poi",
    elementType: "labels.text.fill",
    stylers: [{ color: "#d59563" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#38414e" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#212a37" }],
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#9ca5b3" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#17263c" }],
  },
];

export default function App() {
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
  const [apiStatus, setApiStatus] = useState<{ maps?: string; gemini?: string }>({});
  const [hasInteracted, setHasInteracted] = useState(false);
  const [podcast, setPodcast] = useState<PodcastState>({ status: 'idle' });
  const podcastRef = useRef<PodcastState>({ status: 'idle' });
  const [isPlaying, setIsPlaying] = useState(false);
  const [mapBaseType, setMapBaseType] = useState<'roadmap' | 'hybrid'>('roadmap');
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBufferSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Keep ref in sync for callbacks to avoid stale closures
  useEffect(() => {
    podcastRef.current = podcast;
  }, [podcast]);

  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || "",
    libraries: libraries,
    language: 'zh-CN',
    region: 'CN'
  });

  // 监控 Google Maps API 状态
  const mapRef = useRef<google.maps.Map | null>(null);
  const onMapLoad = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    setApiStatus(prev => ({ ...prev, maps: '成功连接' }));
  }, []);

  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);

  const onPlaceChanged = useCallback(() => {
    if (autocompleteRef.current !== null) {
      const place = autocompleteRef.current.getPlace();
      if (place && place.geometry && place.geometry.location) {
        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();
        
        handleInteraction();
        
        if (mapRef.current) {
          mapRef.current.panTo({ lat, lng });
          mapRef.current.setZoom(17);
          mapRef.current.setTilt(45);
        }

        // 如果播客正在生成或者播放中，我们要让用户能“边听边逛”，所以直接中断退出，不要重置原有的状态面板
        if (podcastRef.current.status !== 'idle') {
          return;
        }
        
        setSelectedLocation({ lat, lng, name: place.formatted_address || place.name || "正在解析..." });
        setPodcast({ status: 'idle' });
        
        if (audioBufferSourceRef.current) {
          try { audioBufferSourceRef.current.stop(); } catch(e){}
          setIsPlaying(false);
        }
      } else {
        console.warn("Autocomplete did not return a valid place with geometry.");
      }
    }
  }, []);

  const handleInteraction = () => {
    if (!hasInteracted) setHasInteracted(true);
  };

  if (loadError) {
    return (
      <div className="w-full h-screen bg-neutral-900 flex flex-col items-center justify-center p-8 text-center">
        <div className="glass-panel p-10 max-w-lg">
          <div className="bg-red-500/20 w-16 h-16 rounded-full flex items-center justify-center mb-6 mx-auto">
            <X className="text-red-500 w-8 h-8" />
          </div>
          <h1 className="text-2xl font-serif font-black italic mb-4">Map Configuration Error</h1>
          <p className="text-white/60 mb-8 leading-relaxed">
            The Google Maps API returned a project error. This usually means the <strong>Maps JavaScript API</strong> is not enabled in your Google Cloud Console.
          </p>
          <div className="space-y-4 text-sm">
            <a 
              href="https://console.cloud.google.com/google/maps-apis/library/maps-backend.googleapis.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="block bg-white text-black py-3 rounded-full font-bold hover:bg-orange-400 hover:text-white transition-all"
            >
              Enable Maps JavaScript API
            </a>
            <p className="text-[10px] opacity-40 uppercase tracking-widest">
              Error code: {loadError.message || "ApiProjectMapError"}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const onMapClick = useCallback((e: google.maps.MapMouseEvent) => {
    handleInteraction();
    if (e.latLng) {
      const lat = e.latLng.lat();
      const lng = e.latLng.lng();
      
      if (mapRef.current) {
        mapRef.current.panTo({ lat, lng });
        mapRef.current.setZoom(17);
        mapRef.current.setTilt(45);
      }

      // 如果播客正在生成或者播放中，我们要让用户能“边听边逛”，所以直接中断退出，不要重置原有的状态面板
      if (podcastRef.current.status !== 'idle') {
        return;
      }

      setSelectedLocation({ lat, lng, name: "解析具体地址中..." });
      setPodcast({ status: 'idle' });
      
      // Stop any current audio
      if (audioBufferSourceRef.current) {
        try { audioBufferSourceRef.current.stop(); } catch(e){}
        setIsPlaying(false);
      }

      // Live Geocoding for precise address mapping
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ location: { lat, lng } }, (results, status) => {
        if (status === "OK" && results && results[0]) {
          // get the most specific address possible
          const address = results[0].formatted_address;
          setSelectedLocation(prev => prev && prev.lat === lat && prev.lng === lng 
            ? { ...prev, name: address } 
            : prev
          );
        } else {
          if (status === "REQUEST_DENIED" || status === "OVER_QUERY_LIMIT") {
            console.error("Geocoding failed:", status);
            // 提示用户需要在 Google Cloud Console 开启 Geocoding API
            setApiStatus(prev => ({ ...prev, maps: "请在 Google Cloud 开启 Geocoding API 以获取准确地名" }));
          }
          setSelectedLocation(prev => prev && prev.lat === lat && prev.lng === lng 
            ? { ...prev, name: `${lat.toFixed(4)}, ${lng.toFixed(4)}` } 
            : prev
          );
        }
      });
    }
  }, []);

  const generateWithRetry = async (ai: GoogleGenAI, config: any, retries = 3) => {
    for (let i = 0; i < retries; i++) {
      try {
        return await ai.models.generateContent(config);
      } catch (err: any) {
        const errStr = typeof err === 'object' ? JSON.stringify(err, Object.getOwnPropertyNames(err)) : String(err);
        if (i < retries - 1 && (errStr.includes("503") || errStr.includes("UNAVAILABLE") || errStr.includes("high demand") || errStr.includes("429"))) {
          console.warn(`API queue 503/429. Retry ${i + 1}/${retries}...`);
          setApiStatus(prev => ({ ...prev, gemini: prev.gemini ? prev.gemini.replace(/ \(自动重试中...\)$/, '') + ' (自动重试中...)' : '自动重试中...' }));
          await new Promise(r => setTimeout(r, 2000 * (i + 1))); // Exp delay: 2s, 4s...
          continue;
        }
        throw err;
      }
    }
    throw new Error("Generation failed after retries");
  };

  const handleGeneratePodcast = async () => {
    if (!selectedLocation) return;
    
    setPodcast({ status: 'generating' });
    setApiStatus(prev => ({ ...prev, gemini: '正在启动 AI 引擎...' }));

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      let locationInfo = "";
      
      // 动态获取当前的缩放比例，指导大模型的生成颗粒度
      const zoomLevel = mapRef.current?.getZoom() || 12;
      let zoomContext = "";
      let zoomInstruction = "";

      if (zoomLevel >= 15) {
        zoomContext = "当前地图处于极度放大的【街景/建筑级别】细节视角。";
        zoomInstruction = "必须像用放大镜一样，极度聚焦在这个具体的坐标点、门牌号、眼前这栋建筑的细节、相邻的店铺，甚至小街道的氛围。极简略地带过大城市背景。";
      } else if (zoomLevel >= 10) {
        zoomContext = "当前地图处于中等放大的【城市/街区级别】视角。";
        zoomInstruction = "开场一句话点明国家和城市即可，然后花大部分时间介绍这个大区、商圈、或者坐标点周围几公里的整体风貌、著名景点和人文特色。";
      } else {
        zoomContext = "当前地图处于缩小的【国家/省份宏观级别】大比例视角。";
        zoomInstruction = "重点以宏观视角大开大合地介绍这个城市、省份甚至国家的整体特色、地理环境、大区风土人情以及历史渊源。千万不要拘泥于某一条具体的微小街道，要讲大格局。";
      }
      
      // 1. 尝试使用搜索工具获取极其精确的信息
      try {
        setApiStatus(prev => ({ ...prev, gemini: '正在联网调研区域特征...' }));
        const addressQuery = selectedLocation.name && !selectedLocation.name.includes("解析中") 
          ? selectedLocation.name 
          : `坐标(${selectedLocation.lat}, ${selectedLocation.lng})`;
          
        const searchResponse = await generateWithRetry(ai, {
          model: "gemini-3-flash-preview",
          contents: `请详细调研【${addressQuery}】这个具体位置的信息。
          ${zoomContext}
          
          调研发规范：
          1. 重点调研这个层级视角下的真正相关地理人文特色。
          2. 【严禁幻觉】：如果你在搜索中找不到这根具体街道或坐标点的特定信息，千万不要自行编造，也不要移花接木去介绍距离这个坐标很远的其他著名景点（比如搜了韩国，不要去讲北京故宫）。如果是普通的马路，就老老实实讲这是该城市的哪条马路即可，并介绍该地块所在城市大物理区位的宏观风情。
          3. 请以中文精准总结。`,
          config: {
            tools: [{ googleSearch: {} }],
            systemInstruction: "你是一个极其严谨的地理学家和区域风土人情研究员。你从不说谎或编造地理数据。"
          }
        }, 3);
        locationInfo = searchResponse.text || "未能获取详细描述";
      } catch (searchErr) {
        console.warn("Search failed, fallback to knowledge base.");
        setApiStatus(prev => ({ ...prev, gemini: '正在调用备用知识库...' }));
        const fallbackResponse = await generateWithRetry(ai, {
          model: "gemini-3-flash-preview",
          contents: `${zoomContext} \n请根据你的知识储备介绍一下地理坐标 (${selectedLocation.lat}, ${selectedLocation.lng}) 或地址【${selectedLocation.name}】周边的具体特征与历史。如果不够知名，请介绍它所在城市或省份/大区的宏观风情。中文回答。严禁张冠李戴。`,
          config: {
            systemInstruction: "你是一个极其严谨的地理学家。如果不知道某个具体坐标，就介绍该坐标所在的城市大宏观背景，绝不捏造无关景点。"
          }
        }, 2);
        locationInfo = fallbackResponse.text || "暂无该地区的详细记录";
      }
      
      setSelectedLocation(prev => prev ? { ...prev, description: locationInfo } : null);

      setApiStatus(prev => ({ ...prev, gemini: '正在生成分角色对谈剧本...' }));

      // 2. 编写双人对谈剧本 - 强调真实地名与严格格式指令
      const scriptResponse = await generateWithRetry(ai, {
        model: "gemini-3-flash-preview",
        contents: `我们当前降落的准确目的地是：${selectedLocation.name}。
        刚才获得的深度地理调研背景如下：
        ---
        ${locationInfo}
        ---
        
        ${zoomContext}
        请结合上述事实调研背景，根据【视角颗粒度要求：${zoomInstruction}】，现在为我生成一段播客对谈文本。
        `,
        config: {
          systemInstruction: `你是一个专业的真人双人播客剧本编审。你的工作是把冰冷的地点研究资料转换为轻松有趣、令人身临其境的中文双人对谈广播。

          强制格式与人设要求：
          - 只能有两位主持人：Alex (稳重男声，负责宏观背景和知识抛出) 和 Sam (活泼女声，负责情绪价值、提问、细节发现)。
          - 剧本的绝大部分笔墨必须围绕用户指定的【真实降落目的地】展开，绝不允许生搬硬套到其他无关的著名景点。
          - 强制规则：对话的每一行必须严格以英文的 "Alex: " 或 "Sam: " 开头（必须带冒号和半角空格），绝不允许将名字翻译成“亚历克斯”或“萨姆”等中文，因为这会破坏语音合成 TTS 系统的角色解析路由！
          
          标准剧本正确输出范例：
          Alex: 大家好，我是 Alex。今天我们的坐标降落在了地球上的这个特定地点。
          Sam: 哇哦，没错，我是 Sam！我看了一下地图和周围的环境，这里的氛围真的很独特呢。
          Alex: 根据刚才的调研资料显示...`
        }
      }, 3);

      // 清洗脚本确保前缀完全合规
      let script = scriptResponse.text || "";
      script = script.replace(/亚历克斯/g, "Alex").replace(/萨姆/g, "Sam");
      
      setApiStatus(prev => ({ ...prev, gemini: '正在唤醒真人音频合成...' }));

      // 3. 生成双声语音 - 处理 TTS 服务器拥堵的情况
      let base64Audio = "";
      try {
        const audioResponse = await generateWithRetry(ai, {
          model: "gemini-3.1-flash-tts-preview", // 仍旧尝试调用，因为只有这个模型支持TTS
          contents: [{ parts: [{ text: script }] }],
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: 'Alex',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
                  },
                  {
                    speaker: 'Sam',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } }
                  }
                ]
              }
            }
          }
        }, 2); // 允许1次重试即可，因为有完善的fallback护航
        base64Audio = audioResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || "";
        if (!base64Audio) throw new Error("TTS_FAILED");
      } catch (ttsErr: any) {
        console.warn("TTS Generation failed:", ttsErr);
        // 如果语音合成失败（如 503），我们不希望整个应用崩溃。
        // 由于浏览器端没有备用的免费多发声人合成 API，我们向用户提示仅提供文字版
        setPodcast({
           status: 'ready',
           transcript: script + "\n\n(系统提示：由于全球体验用户过多，语音合成服务器已挤爆离线。先为您送上播客文本，请阅读体验！)",
           audioUrl: undefined // 没有音频
        });
        setApiStatus(prev => ({ ...prev, gemini: '文本已生成 (语音因拥堵掉线)' }));
        return; // 提前退出
      }

      setApiStatus(prev => ({ ...prev, gemini: '播客制作完成' }));
      setPodcast({
        status: 'ready',
        transcript: script,
        audioUrl: base64Audio
      });

    } catch (err: any) {
      console.error("Podcast Generation Error:", err);
      let errorMessage = "生成受阻，请重试。";
      const errStr = typeof err === 'object' ? JSON.stringify(err, Object.getOwnPropertyNames(err)) : String(err);
      
      if (errStr.includes('503') || errStr.includes('high demand') || errStr.includes('UNAVAILABLE')) {
        errorMessage = "实在抱歉，模型服务器此刻极度拥挤 (503)，自动排队重试无效。请稍等一阵子再试！";
      } else if (errStr.includes('API_KEY_INVALID')) {
        errorMessage = "错误：API 密钥错误配置，请检查。";
      } else if (errStr.includes('quota') || errStr.includes('429')) {
        errorMessage = "错误：当前账号调用配额已满，请稍后再试。";
      } else {
        try {
          const parsed = JSON.parse(err.message);
          errorMessage = parsed.error?.message ? `异常: ${parsed.error.message}` : `异常: ${err.message}`;
        } catch {
          errorMessage = `异常: ${err.message || "未知错误"}`;
        }
      }

      setPodcast({ status: 'error', error: errorMessage });
    }
  };

  const playAudio = async () => {
    if (!podcast.audioUrl) return;

    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }

      // If already playing, stop
      if (isPlaying && audioBufferSourceRef.current) {
        audioBufferSourceRef.current.stop();
        setIsPlaying(false);
        return;
      }

      const binaryString = atob(podcast.audioUrl);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // PCM 16-bit format (Little Endian)
      const buffer = audioContextRef.current.createBuffer(1, bytes.length / 2, 24000);
      const channelData = buffer.getChannelData(0);
      const dataView = new DataView(bytes.buffer);

      for (let i = 0; i < channelData.length; i++) {
        channelData[i] = dataView.getInt16(i * 2, true) / 32768; // Convert to float
      }

      const source = audioContextRef.current.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContextRef.current.destination);
      source.onended = () => setIsPlaying(false);
      
      audioBufferSourceRef.current = source;
      source.start();
      setIsPlaying(true);
    } catch (err) {
      console.error("Playback error:", err);
    }
  };

  return (
    <div className="relative w-full h-screen overflow-hidden font-sans">
      {/* Search/Header Overlay */}
      <div className="absolute top-6 left-6 z-10 flex flex-col gap-4">
        <div className="glass-panel px-6 py-4 flex items-center gap-4 shadow-2xl">
          <Navigation className="text-orange-400 w-6 h-6" />
          <div>
            <h1 className="font-serif text-2xl font-black italic tracking-tight">GeoCast (地平线之声)</h1>
            <p className="text-xs opacity-60 uppercase tracking-widest">用耳朵探索世界的角落</p>
          </div>
        </div>

        {isLoaded && (
          <div className="flex flex-col gap-3">
            <div className="glass-panel px-4 py-3 flex items-center gap-3 shadow-lg w-full max-w-md bg-black/40 hover:bg-black/60 transition-colors border border-white/10 group pointer-events-auto">
              <Search className="w-5 h-5 text-white/50 group-focus-within:text-orange-400 transition-colors" />
              <Autocomplete 
                onLoad={(autocomplete) => autocompleteRef.current = autocomplete}
                onPlaceChanged={onPlaceChanged}
                className="w-full flex-1"
              >
                <input
                  type="text"
                  placeholder="飞往世界任意点，搜索地点..."
                  className="w-full bg-transparent border-none outline-none text-sm text-white placeholder-white/40 font-medium"
                  onChange={handleInteraction}
                />
              </Autocomplete>
            </div>
            
            <button 
              onClick={() => {
                setMapBaseType(prev => prev === 'roadmap' ? 'hybrid' : 'roadmap');
                handleInteraction();
              }}
              className="self-start glass-panel px-4 py-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide hover:bg-white/10 transition-colors"
            >
              <Layers className="w-4 h-4 text-orange-400" />
              {mapBaseType === 'roadmap' ? '切换至真实卫星/3D视角' : '切换回暗黑数据地图'}
            </button>
          </div>
        )}
      </div>

      {/* Map Implementation */}
      {isLoaded ? (
        <GoogleMap
          mapContainerStyle={mapContainerStyle}
          center={center}
          zoom={12}
          onLoad={onMapLoad}
          onClick={onMapClick}
          onDragStart={handleInteraction}
          onZoomChanged={handleInteraction}
          options={{
            styles: mapBaseType === 'roadmap' ? darkMapStyle : undefined,
            disableDefaultUI: true,
            zoomControl: true,
            tiltControl: true,
            mapTypeId: mapBaseType,
            scrollwheel: true, // 启用鼠标滑轮缩放
          }}
        >
          {selectedLocation && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="bg-orange-500 rounded-full w-4 h-4 shadow-[0_0_20px_rgba(249,115,22,0.8)] border-2 border-white"
            />
          )}
        </GoogleMap>
      ) : (
        <div className="w-full h-full bg-neutral-900 flex items-center justify-center">
          <Loader2 className="animate-spin text-white opacity-20 w-12 h-12" />
        </div>
      )}

      {/* Interaction Panel */}
      <AnimatePresence>
        {selectedLocation && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 20, stiffness: 100 }}
            className="absolute bottom-8 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-20"
          >
            <div className="glass-panel p-8 shadow-[0_-20px_50px_rgba(0,0,0,0.5)]">
              <button 
                onClick={() => {
                  setSelectedLocation(null);
                  setPodcast({ status: 'idle' });
                  if (audioBufferSourceRef.current) {
                    try { audioBufferSourceRef.current.stop(); } catch(e){}
                    setIsPlaying(false);
                  }
                }}
                className="absolute top-4 right-4 text-white/50 hover:text-white transition-colors"
                title="关闭播客并结束浏览"
              >
                <X className="w-5 h-5" />
              </button>

          <div className="flex flex-col md:flex-row items-center gap-8">
                {/* Visual Section */}
                <div className="flex-shrink-0 w-32 h-32 rounded-2xl bg-gradient-to-br from-orange-400 to-rose-600 flex items-center justify-center p-6 relative overflow-hidden shadow-xl">
                  <div className="absolute inset-0 bg-white/10 opacity-20 pattern-dots" />
                  <Mic2 className="w-12 h-12 text-white relative z-10" />
                </div>

                {/* Content Section */}
                <div className="flex-1 text-center md:text-left">
                  <div className="flex items-center justify-center md:justify-start gap-2 mb-2 text-orange-400">
                    <MapPin className="w-4 h-4" />
                    <span className="text-xs font-semibold tracking-widest uppercase">
                      GEOCAST LOCATION
                    </span>
                  </div>
                  <h2 className="text-2xl font-serif font-black italic mb-2">
                    {selectedLocation.name || `${selectedLocation.lat.toFixed(4)}, ${selectedLocation.lng.toFixed(4)}`}
                  </h2>
                  <div className="text-sm text-white/60 mb-6 max-h-24 overflow-y-auto pr-2">
                    {podcast.status === 'idle' && (selectedLocation.description || "点击下方按钮，我们将为您深入挖掘该位置的建筑、历史与美食详情。")}
                    {podcast.status === 'generating' && (
                      <div className="space-y-1">
                        <p>正在连接 API 引擎...</p>
                        <p className="text-orange-400 text-xs">{apiStatus.gemini}</p>
                      </div>
                    )}
                    {podcast.status === 'ready' && "播客已准备好！包含周边地标与深度人文调研。"}
                    {podcast.status === 'error' && <span className="text-red-400">{podcast.error}</span>}
                  </div>

                  <div className="flex items-center justify-center md:justify-start gap-4">
                    {podcast.status === 'idle' && (
                      <button
                        onClick={handleGeneratePodcast}
                        className="bg-white text-black px-8 py-3 rounded-full font-bold hover:bg-orange-400 hover:text-white transition-all transform hover:scale-105 flex items-center gap-2"
                      >
                        <AudioLines className="w-5 h-5" />
                        生成播客内容
                      </button>
                    )}

                    {podcast.status === 'generating' && (
                      <div className="flex items-center gap-3 text-orange-400 font-medium">
                        <Loader2 className="animate-spin w-5 h-5" />
                        <span>正在创作中...</span>
                      </div>
                    )}

                    {podcast.status === 'ready' && (
                      <div className="flex items-center gap-6">
                        <button
                          onClick={playAudio}
                          className="w-16 h-16 rounded-full bg-orange-500 flex items-center justify-center shadow-lg hover:bg-orange-400 transition-colors"
                        >
                          {isPlaying ? (
                            <Pause className="w-8 h-8 fill-current" />
                          ) : (
                            <Play className="w-8 h-8 fill-current ml-1" />
                          )}
                        </button>

                        <div className={`flex gap-1 items-end h-8 ${isPlaying ? 'playing' : ''}`}>
                          <div className="bar" />
                          <div className="bar" />
                          <div className="bar" />
                          <div className="bar" />
                          <div className="bar" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Transcript Preview */}
              {podcast.status === 'ready' && podcast.transcript && (
                <div className="mt-8 pt-8 border-t border-white/10">
                  <div className="flex items-center gap-2 mb-4 text-white/40">
                    <Music4 className="w-4 h-4" />
                    <span className="text-[10px] uppercase tracking-widest font-bold">播客剧本预览</span>
                  </div>
                  <div className="max-h-32 overflow-y-auto text-xs text-white/50 leading-relaxed font-mono">
                    {podcast.transcript.split('\n').map((line, i) => (
                      <p key={i} className="mb-2">{line}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instructions Backdrop */}
      {!hasInteracted && !selectedLocation && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="bg-black/40 backdrop-blur-sm px-6 py-3 rounded-full border border-white/10 text-sm tracking-wide text-white/70">
            在地图上点击任何地方，开启您的声音之旅
          </div>
        </div>
      )}
    </div>
  );
}

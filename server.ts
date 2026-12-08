import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality } from '@google/genai';
import {
  isValidLiveTranslateLanguage,
  normalizeLiveTranslateLanguage,
} from './src/lib/live-translate-audio.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LIVE_TRANSLATE_MODEL = 'gemini-3.5-live-translate-preview';
const MAX_AUDIO_BASE64_LENGTH = 256 * 1024;

function resolveServerPort(): number {
  const portFlagIdx = process.argv.findIndex((arg) => arg === '--port' || arg === '-p');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const parsed = Number(process.argv[portFlagIdx + 1]);
    if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
      return parsed;
    }
  }
  const inlineFlag = process.argv.find((arg) => arg.startsWith('--port='));
  if (inlineFlag) {
    const parsed = Number(inlineFlag.slice('--port='.length));
    if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
      return parsed;
    }
  }
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort > 0 && envPort < 65536) {
    return envPort;
  }
  return 3000;
}

const PORT = resolveServerPort();
const DIST_DIR = path.resolve(__dirname, 'dist');
// Never treat AI Studio dev preview (NODE_ENV=development + K_SERVICE=ais-dev-*) as production
const IS_DEV = process.env.NODE_ENV === 'development';
const IS_PRODUCTION =
  !IS_DEV &&
  (process.env.NODE_ENV === 'production' ||
    Boolean(process.env.K_SERVICE) ||
    fs.existsSync(path.join(DIST_DIR, 'index.html')));

const STATIC_ASSET_EXT_RE = /\.(?:js|mjs|cjs|ts|tsx|css|map|json|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|eot|webmanifest|xml|txt)$/i;

// Module-scope Gemini Live API client (v1beta required for gemini-3.5-live-translate-preview)
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
const liveAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

function safeSendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Lightweight availability check for the Live Translate modal
  app.get('/api/live-translate/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      available: Boolean(liveAi),
      model: LIVE_TRANSLATE_MODEL,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });

  server.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || `localhost:${PORT}`;
      const url = new URL(request.url || '/', `http://${host}`);
      if (url.pathname !== '/api/live-translate') {
        if (IS_PRODUCTION) {
          socket.destroy();
        }
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request, url);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket, _request: http.IncomingMessage, url: URL) => {
    if (!liveAi) {
      safeSendJson(clientWs, {
        type: 'error',
        message: 'Dịch vụ phiên dịch trực tiếp chưa được cấu hình khóa API phía máy chủ.',
      });
      clientWs.close(1011, 'Server translation service not configured');
      return;
    }

    const requestedLang = url.searchParams.get('targetLang') || 'en';
    if (!isValidLiveTranslateLanguage(requestedLang)) {
      safeSendJson(clientWs, {
        type: 'error',
        message: 'Ngôn ngữ đích không được hỗ trợ.',
      });
      clientWs.close(1008, 'Unsupported target language');
      return;
    }
    const targetLanguageCode = normalizeLiveTranslateLanguage(requestedLang, 'en');

    let geminiSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;

    const cleanupSession = () => {
      if (isClosing) return;
      isClosing = true;
      try {
        geminiSession?.close();
      } catch {
        // Ignore close errors during teardown
      }
      geminiSession = null;
    };

    try {
      geminiSession = await liveAi.live.connect({
        model: LIVE_TRANSLATE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
        },
        callbacks: {
          onopen: () => {
            safeSendJson(clientWs, { type: 'ready', targetLang: targetLanguageCode });
          },
          onmessage: (message) => {
            const sc = message.serverContent;
            if (!sc) return;

            if (sc.interrupted) {
              safeSendJson(clientWs, { type: 'interrupted' });
            }

            if (sc.inputTranscription?.text) {
              safeSendJson(clientWs, {
                type: 'input_transcript',
                text: sc.inputTranscription.text,
              });
            }

            if (sc.outputTranscription?.text) {
              safeSendJson(clientWs, {
                type: 'output_transcript',
                text: sc.outputTranscription.text,
              });
            }

            const parts = sc.modelTurn?.parts;
            if (Array.isArray(parts)) {
              for (const part of parts) {
                const inline = part.inlineData;
                if (inline?.data && typeof inline.data === 'string') {
                  safeSendJson(clientWs, {
                    type: 'audio',
                    data: inline.data,
                    mimeType: inline.mimeType || 'audio/pcm;rate=24000',
                  });
                }
              }
            }

            if (sc.turnComplete) {
              safeSendJson(clientWs, { type: 'turn_complete' });
            }
          },
          onerror: (err: unknown) => {
            const msg =
              err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
                ? err.message
                : 'Kết nối phiên dịch trực tiếp gặp sự cố.';
            safeSendJson(clientWs, { type: 'error', message: msg });
          },
          onclose: (ev: { reason?: string } | undefined) => {
            safeSendJson(clientWs, {
              type: 'closed',
              reason: ev?.reason || 'Session closed',
            });
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close(1000, 'Upstream closed');
            }
          },
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Không thể khởi tạo phiên phiên dịch: ${err.message}`
          : 'Không thể kết nối tới dịch vụ phiên dịch trực tiếp.';
      safeSendJson(clientWs, { type: 'error', message: msg });
      clientWs.close(1011, 'Failed to connect upstream');
      return;
    }

    clientWs.on('message', (rawData) => {
      if (!geminiSession || isClosing) return;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        const payload = JSON.parse(text) as { type?: unknown; data?: unknown };
        if (payload.type === 'audio' && typeof payload.data === 'string') {
          if (payload.data.length === 0 || payload.data.length > MAX_AUDIO_BASE64_LENGTH) {
            return;
          }
          geminiSession.sendRealtimeInput({
            audio: {
              data: payload.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (payload.type === 'audio_end') {
          geminiSession.sendRealtimeInput({ audioStreamEnd: true });
        }
      } catch {
        // Ignore malformed client audio packets
      }
    });

    clientWs.on('close', cleanupSession);
    clientWs.on('error', cleanupSession);
  });

  if (!IS_PRODUCTION) {
    // In dev mode, neutralize any stale production /sw.js left behind in the browser
    app.get('/sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.send(
        'self.addEventListener("install",()=>self.skipWaiting());self.addEventListener("activate",e=>{e.waitUntil((async()=>{const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)));await self.registration.unregister();const cs=await self.clients.matchAll({type:"window"});cs.forEach(c=>c.navigate(c.url));})());});'
      );
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(DIST_DIR, {
        index: false,
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest'
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );

    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/src/') ||
        STATIC_ASSET_EXT_RE.test(req.path)
      ) {
        res.status(404).end();
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[server] Phung Vu Vinh Son (${IS_PRODUCTION ? 'production' : 'development'}) listening on http://0.0.0.0:${PORT}`
    );
  });
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});

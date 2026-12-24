import './config/env';
import express from 'express';
import cors from 'cors';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { bearerToCookie, sessionMiddleware } from './middleware/session';
import routes from './routes';

export const appProxy = process.env.APP_PROXY || 'http://127.0.0.1:8081';

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(bearerToCookie);
app.use(sessionMiddleware);

app.use(routes);

// Any other URL is the Expo web app (running on port 8081).
app.use(createProxyMiddleware({
  target: appProxy,
  changeOrigin: true,
  ws: true,
  on: {
    error(_err, _req, res) {
      if (!res || !('writeHead' in res)) return;
      const response = res as { headersSent?: boolean; writeHead: (code: number, headers: Record<string, string>) => void; end: (body: string) => void };
      if (response.headersSent) return;
      response.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end('<p>Depo Tela Gas Station API is up. The app is still starting — wait a few seconds and refresh.</p>');
    },
  },
}));

export default app;

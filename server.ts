import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import { google } from 'googleapis';
import cookieSession from 'cookie-session';
import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const app = express();
const PORT = 3000;

// Required for secure cookies behind a proxy (Cloud Run)
app.set('trust proxy', 1);

// Ensure temp_uploads directory exists
const TEMP_UPLOADS_DIR = path.join(process.cwd(), 'temp_uploads');
if (!fs.existsSync(TEMP_UPLOADS_DIR)) {
  fs.mkdirSync(TEMP_UPLOADS_DIR);
}

// Google OAuth Setup
const getRedirectUri = () => {
  if (!process.env.APP_URL) {
    console.warn('WARNING: APP_URL environment variable is missing. OAuth redirect will fail.');
  } else if (!process.env.APP_URL.startsWith('https://')) {
    console.warn('WARNING: APP_URL should start with https:// for secure cookies to work.');
  }
  const baseUrl = process.env.APP_URL?.replace(/\/$/, '') || '';
  return `${baseUrl}/auth/callback`;
};

const getOAuth2Client = () => {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    getRedirectUri()
  );
};

app.use(cookieSession({
  name: 'session',
  keys: [process.env.SESSION_SECRET || 'fallback-secret-for-dev'],
  maxAge: 24 * 60 * 60 * 1000, // 24 hours
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
}));

if (!process.env.SESSION_SECRET) {
  console.warn('WARNING: SESSION_SECRET environment variable is missing. Using fallback secret.');
}

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Helper to get Google Drive client
const getDrive = (tokens: any) => {
  const auth = new google.auth.OAuth2();
  auth.setCredentials(tokens);
  return google.drive({ version: 'v3', auth });
};

// Store resumable session URLs in memory (for production, use Redis or similar)
const resumableSessions = new Map<string, string>();

// API Routes
app.get('/api/auth/url', (req, res) => {
  const oauth2Client = getOAuth2Client();
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/drive.file', 'profile', 'email'],
    prompt: 'consent'
  });
  res.json({ url });
});

app.get('/auth/callback', async (req: any, res) => {
  const { code } = req.query;
  const oauth2Client = getOAuth2Client();
  console.log('Auth callback received with code:', code ? 'present' : 'missing');
  try {
    const { tokens } = await oauth2Client.getToken(code as string);
    console.log('Tokens received from Google:', tokens ? 'yes' : 'no');
    req.session!.tokens = tokens;
    console.log('Session tokens set:', !!req.session?.tokens);
    
    res.send(`
      <html>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
          <p>Authentication successful. This window should close automatically.</p>
        </body>
      </html>
    `);
  } catch (error: any) {
    console.error('Error exchanging code for tokens:', error);
    if (error.response) {
      console.error('Google API Response Error:', error.response.data);
    }
    res.status(500).send(`Authentication failed: ${error.message}`);
  }
});

app.get('/api/auth/status', (req: any, res) => {
  const hasTokens = !!req.session?.tokens;
  console.log('Checking auth status. Authenticated:', hasTokens);
  res.json({ 
    authenticated: hasTokens,
    appUrl: process.env.APP_URL,
    redirectUri: getRedirectUri(),
    hasSessionSecret: !!process.env.SESSION_SECRET,
    hasClientId: !!process.env.GOOGLE_CLIENT_ID,
    hasClientSecret: !!process.env.GOOGLE_CLIENT_SECRET,
    nodeEnv: process.env.NODE_ENV
  });
});

app.post('/api/auth/logout', (req: any, res) => {
  req.session = null;
  res.json({ success: true });
});

app.get('/api/videos', async (req: any, res) => {
  if (!req.session?.tokens) return res.status(401).json({ error: 'Unauthorized' });
  
  try {
    const drive = getDrive(req.session.tokens);
    const response = await drive.files.list({
      q: "mimeType contains 'video/' and trashed = false",
      fields: 'files(id, name, size, mimeType, createdTime, webContentLink, thumbnailLink)',
      orderBy: 'createdTime desc'
    });

    const videos = response.data.files?.map(file => ({
      id: file.id,
      title: file.name,
      url: `/api/stream/${file.id}`,
      thumbnailUrl: file.thumbnailLink,
      views: 0, // Drive doesn't track views this way
      createdAt: file.createdTime,
      authorName: 'You',
      fileSize: parseInt(file.size || '0'),
      mimeType: file.mimeType
    })) || [];

    res.json(videos);
  } catch (error) {
    console.error('Error listing videos:', error);
    res.status(500).json({ error: 'Failed to list videos' });
  }
});

app.get('/api/videos/:id', async (req: any, res) => {
  if (!req.session?.tokens) return res.status(401).json({ error: 'Unauthorized' });
  
  try {
    const drive = getDrive(req.session.tokens);
    const response = await drive.files.get({
      fileId: req.params.id,
      fields: 'id, name, size, mimeType, createdTime, thumbnailLink'
    });

    const file = response.data;
    res.json({
      id: file.id,
      title: file.name,
      url: `/api/stream/${file.id}`,
      thumbnailUrl: file.thumbnailLink,
      views: 0,
      createdAt: file.createdTime,
      authorName: 'You',
      fileSize: parseInt(file.size || '0'),
      mimeType: file.mimeType
    });
  } catch (error) {
    console.error('Error getting video:', error);
    res.status(404).json({ error: 'Video not found' });
  }
});

// Proxy stream from Google Drive with Range support
app.get('/api/stream/:id', async (req: any, res) => {
  if (!req.session?.tokens) return res.status(401).json({ error: 'Unauthorized' });
  
  try {
    const drive = getDrive(req.session.tokens);
    const range = req.headers.range;

    // Get file metadata first to know the size and mimeType
    const fileMetadata = await drive.files.get({
      fileId: req.params.id,
      fields: 'size, mimeType, name'
    });
    
    const fileSize = parseInt(fileMetadata.data.size || '0');
    const mimeType = fileMetadata.data.mimeType || 'video/mp4';
    
    console.log(`Stream request for: ${fileMetadata.data.name} (${mimeType}), Size: ${fileSize}, Range: ${range}`);

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      
      if (start >= fileSize) {
        res.status(416).send('Requested range not satisfiable');
        return;
      }

      const chunksize = (end - start) + 1;
      
      const response = await drive.files.get(
        { fileId: req.params.id, alt: 'media', acknowledgeAbuse: true },
        { 
          responseType: 'stream',
          headers: { 
            Range: `bytes=${start}-${end}`,
            'Accept-Encoding': 'identity'
          }
        }
      );

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': mimeType,
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      });

      const stream = response.data;
      
      stream.on('error', (err: any) => {
        console.error('Stream error during piping:', err.message);
        if (!res.headersSent) {
          res.status(500).send('Streaming failed');
        }
        res.end();
      });

      req.on('close', () => {
        stream.destroy();
      });

      stream.pipe(res);
    } else {
      const response = await drive.files.get(
        { fileId: req.params.id, alt: 'media', acknowledgeAbuse: true },
        { responseType: 'stream' }
      );

      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      });
      
      const stream = response.data;

      stream.on('error', (err: any) => {
        console.error('Full stream error:', err.message);
        if (!res.headersSent) {
          res.status(500).send('Streaming failed');
        }
        res.end();
      });

      req.on('close', () => {
        stream.destroy();
      });

      stream.pipe(res);
    }
  } catch (error: any) {
    console.error('Error in stream endpoint:', error.message);
    if (!res.headersSent) {
      res.status(500).send('Streaming failed');
    }
  }
});

// Resumable Upload Endpoints
app.post('/api/upload/resumable/init', async (req: any, res) => {
  if (!req.session?.tokens) return res.status(401).json({ error: 'Unauthorized' });
  const { name, mimeType, size } = req.body;
  
  try {
    const auth = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET
    );
    auth.setCredentials(req.session.tokens);
    const accessToken = await auth.getAccessToken();

    const response = await axios.post(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,mimeType,createdTime,thumbnailLink',
      { name, mimeType },
      {
        headers: {
          Authorization: `Bearer ${accessToken.token}`,
          'Content-Type': 'application/json',
          'X-Upload-Content-Type': mimeType,
          'X-Upload-Content-Length': size,
        },
      }
    );

    const resumableUrl = response.headers.location;
    const sessionId = uuidv4();
    resumableSessions.set(sessionId, resumableUrl);
    
    res.json({ sessionId });
  } catch (error: any) {
    console.error('Error initializing resumable upload:', error.response?.data || error.message);
    res.status(500).json({ error: 'Failed to initialize upload' });
  }
});

app.put('/api/upload/resumable/chunk/:sessionId', express.raw({ limit: '20mb', type: '*/*' }), async (req: any, res) => {
  const { sessionId } = req.params;
  const resumableUrl = resumableSessions.get(sessionId);
  if (!resumableUrl) return res.status(404).json({ error: 'Session not found' });

  const contentRange = req.headers['content-range'];
  
  try {
    const response = await axios.put(resumableUrl, req.body, {
      headers: {
        'Content-Range': contentRange,
        'Content-Type': req.headers['content-type'] || 'application/octet-stream',
      },
      validateStatus: () => true, // Handle 308 Resume Incomplete
    });

    if (response.status === 200 || response.status === 201) {
      resumableSessions.delete(sessionId);
      const file = response.data;
      res.json({
        id: file.id,
        title: file.name,
        url: `/api/stream/${file.id}`,
        thumbnailUrl: file.thumbnailLink,
        views: 0,
        createdAt: file.createdTime || new Date().toISOString(),
        authorName: 'You',
        authorId: 'me',
        isPublic: false,
        fileSize: parseInt(file.size || '0'),
        mimeType: file.mimeType
      });
    } else if (response.status === 308) {
      res.status(308).send(response.headers.range);
    } else {
      console.error('Unexpected response from Drive during chunk upload:', response.status, response.data);
      res.status(response.status).json(response.data);
    }
  } catch (error: any) {
    console.error('Error uploading chunk:', error.response?.data || error.message);
    res.status(500).json({ error: 'Chunk upload failed' });
  }
});

app.get('/api/upload/resumable/status/:sessionId', async (req: any, res) => {
  const { sessionId } = req.params;
  const resumableUrl = resumableSessions.get(sessionId);
  if (!resumableUrl) return res.status(404).json({ error: 'Session not found' });

  const { size } = req.query;

  try {
    const response = await axios.put(resumableUrl, null, {
      headers: {
        'Content-Range': `bytes */${size}`,
      },
      validateStatus: () => true,
    });

    if (response.status === 308) {
      res.json({ range: response.headers.range });
    } else if (response.status === 200 || response.status === 201) {
      res.json({ complete: true, data: response.data });
    } else {
      res.status(response.status).json(response.data);
    }
  } catch (error: any) {
    console.error('Error checking upload status:', error.message);
    res.status(500).json({ error: 'Failed to check status' });
  }
});

// Vite middleware for development
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`NODE_ENV: ${process.env.NODE_ENV}`);
    console.log(`APP_URL: ${process.env.APP_URL}`);
    console.log(`Redirect URI: ${getRedirectUri()}`);
  });
}

startServer();

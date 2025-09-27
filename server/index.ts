import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import path from "path";
import fs from "fs";

const app = express();

// Configure proper MIME types for static assets
express.static.mime.define({
  'application/javascript': ['js'],
  'text/css': ['css'],
  'application/json': ['json'],
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/svg+xml': ['svg'],
  'text/html': ['html']
});

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Add MIME type middleware only in production
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    const path = req.path;
    
    // Set correct MIME types for static assets in production
    if (path.endsWith('.js')) {
      res.set('Content-Type', 'application/javascript');
    } else if (path.endsWith('.css')) {
      res.set('Content-Type', 'text/css');
    } else if (path.endsWith('.json')) {
      res.set('Content-Type', 'application/json');
    } else if (path.endsWith('.png')) {
      res.set('Content-Type', 'image/png');
    } else if (path.endsWith('.jpg') || path.endsWith('.jpeg')) {
      res.set('Content-Type', 'image/jpeg');
    } else if (path.endsWith('.svg')) {
      res.set('Content-Type', 'image/svg+xml');
    }
    
    next();
  });
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// Add health check BEFORE registerRoutes to ensure it works
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'ok', 
    message: 'PitchTrak is running',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

app.get('/healthz', (req, res) => {
  res.status(200).json({ 
    status: 'ok', 
    message: 'PitchTrak is running',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

(async () => {
  try {
    // Ensure we're explicitly in production mode for deployment
    if (process.env.REPLIT_DEPLOYMENT === '1') {
      process.env.NODE_ENV = 'production';
      console.log('Replit deployment detected, setting NODE_ENV=production');
    }
    
    // For deployment compatibility, ensure NODE_ENV is set
    if (!process.env.NODE_ENV) {
      process.env.NODE_ENV = process.env.REPLIT_DEPLOYMENT ? 'production' : 'development';
    }
    
    console.log(`Starting PitchTrak server in ${process.env.NODE_ENV || 'development'} mode`);
    
    const server = await registerRoutes(app);

    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      
      console.error("Express error handler:", err);
      res.status(status).json({ message });
      // Don't throw the error - just log it to prevent crashes
    });

    // importantly only setup vite in development and after
    // setting up all the other routes so the catch-all route
    // doesn't interfere with the other routes
    if (app.get("env") === "development") {
      await setupVite(app, server);
    } else {
      // Serve static files from the correct build directory
      const staticDir = path.resolve(process.cwd(), 'dist/public');
      console.log(`Looking for static files in: ${staticDir}`);
      
      if (!fs.existsSync(staticDir)) {
        console.error(`Could not find the build directory: ${staticDir}`);
        console.log('Available directories:', fs.readdirSync(path.resolve(process.cwd(), 'dist')).filter(item => 
          fs.statSync(path.join(path.resolve(process.cwd(), 'dist'), item)).isDirectory()
        ));
        throw new Error(`Could not find the build directory: ${staticDir}, make sure to build the client first`);
      }
      
      console.log(`Serving static files from: ${staticDir}`);
      
      // Configure cache headers for static assets
      app.use(express.static(staticDir, {
        setHeaders: (res, path) => {
          if (path.endsWith('.html')) {
            // Never cache HTML files - prevents stale deployments
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            res.setHeader('Expires', 'Thu, 01 Jan 1970 00:00:01 GMT');
          } else if (path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$/)) {
            // Aggressively cache static assets (they have hashed names)
            res.setHeader('Cache-Control', 'public, max-age=31536000'); // 1 year
          }
        }
      }));
      
      // Fall through to index.html for SPA routing (but not for static assets)
      app.use('*', (req, res) => {
        // Don't serve HTML for static asset requests
        if (req.path.startsWith('/assets/') || 
            req.path.endsWith('.js') || 
            req.path.endsWith('.css') || 
            req.path.endsWith('.png') || 
            req.path.endsWith('.jpg') || 
            req.path.endsWith('.jpeg') || 
            req.path.endsWith('.svg') || 
            req.path.endsWith('.ico')) {
          return res.status(404).end();
        }
        // Set no-cache headers for HTML responses to prevent stale deployment issues
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Expires', 'Thu, 01 Jan 1970 00:00:01 GMT');
        res.sendFile(path.join(staticDir, 'index.html'));
      });
    }

    // ALWAYS serve the app on the port specified in the environment variable PORT
    // For autoscale deployment, default to 80 if not specified.
    // this serves both the API and the client.
    // It is the only port that is not firewalled.
    const port = parseInt(process.env.PORT || (process.env.REPLIT_DEPLOYMENT ? '80' : '5000'), 10);
    
    server.on('error', (error: any) => {
      console.error('Server error:', error);
      if (error.code === 'EADDRINUSE') {
        console.log(`Port ${port} is already in use. Exiting gracefully.`);
        process.exit(1);
      }
    });

    // Enhanced server startup with better error handling
    server.listen({
      port,
      host: "0.0.0.0",
      reusePort: true,
    }, () => {
      log(`serving on port ${port}`);
      console.log(`PitchTrak server ready and listening on http://0.0.0.0:${port}`);
      console.log(`Health check available at http://0.0.0.0:${port}/health`);
      
      // Additional deployment logging
      if (process.env.REPLIT_DEPLOYMENT) {
        console.log('Deployment environment detected');
        console.log(`Environment: ${process.env.NODE_ENV}`);
        console.log(`Build directory: ${path.resolve(process.cwd(), 'dist/public')}`);
      }
    });

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
})().catch((error) => {
  console.error('Unhandled startup error:', error);
  process.exit(1);
});

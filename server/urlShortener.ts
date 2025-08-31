import { storage } from "./storage";

// Generate a random short code
function generateShortCode(length: number = 6): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Create a short URL
export async function createShortUrl(originalUrl: string): Promise<string> {
  let shortCode: string;
  let attempts = 0;
  const maxAttempts = 5;

  // Try to generate a unique short code
  do {
    shortCode = generateShortCode();
    const existing = await storage.getShortUrl(shortCode);
    if (!existing) {
      break;
    }
    attempts++;
  } while (attempts < maxAttempts);

  if (attempts >= maxAttempts) {
    // Fallback to longer code if collisions persist
    shortCode = generateShortCode(8);
  }

  // Store in database
  await storage.createShortUrl({
    shortCode,
    originalUrl,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
  });

  return `${process.env.REPLIT_DEV_DOMAIN}/s/${shortCode}`;
}

// Get original URL from short code
export async function resolveShortUrl(shortCode: string): Promise<string | null> {
  const shortUrl = await storage.getShortUrl(shortCode);
  
  if (!shortUrl) {
    return null;
  }

  // Check if expired
  if (shortUrl.expiresAt && shortUrl.expiresAt < new Date()) {
    return null;
  }

  return shortUrl.originalUrl;
}
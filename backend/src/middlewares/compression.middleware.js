const zlib = require("zlib");
const compression = require("compression");

const gzipFallback = compression({ threshold: 1024 });

function shouldSkipCompression(req, res) {
  if (req.headers["x-no-compression"]) return true;
  const contentType = String(res.getHeader("Content-Type") || "");
  if (contentType && !/(text|json|javascript|xml|svg|css)/i.test(contentType)) {
    return true;
  }
  return false;
}

/**
 * Serves Brotli (`br`) compression when supported by the client and payload >= 1KB,
 * seamlessly falling back to Express `compression` (gzip/deflate) otherwise.
 */
function brotliOrGzipCompression(req, res, next) {
  const acceptEncoding = String(req.headers["accept-encoding"] || "");
  if (!/\bbr\b/i.test(acceptEncoding) || typeof zlib.createBrotliCompress !== "function") {
    return gzipFallback(req, res, next);
  }

  // Wrap res.json and res.send for clean single-buffer Brotli compression without double-compressing streams
  const originalJson = res.json.bind(res);
  const originalSend = res.send.bind(res);

  function sendCompressed(body, contentType) {
    if (res.headersSent || shouldSkipCompression(req, res)) {
      return false;
    }

    const buf = Buffer.isBuffer(body)
      ? body
      : typeof body === "string"
        ? Buffer.from(body, "utf8")
        : null;

    if (!buf || buf.length < 1024) {
      return false;
    }

    zlib.brotliCompress(
      buf,
      {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 4, // Fast server-side compression level
        },
      },
      (err, compressed) => {
        if (err || !compressed || compressed.length >= buf.length) {
          if (contentType && !res.getHeader("Content-Type")) {
            res.setHeader("Content-Type", contentType);
          }
          return originalSend(buf);
        }
        if (contentType && !res.getHeader("Content-Type")) {
          res.setHeader("Content-Type", contentType);
        }
        res.setHeader("Content-Encoding", "br");
        res.setHeader("Vary", "Accept-Encoding");
        res.removeHeader("Content-Length");
        return originalSend(compressed);
      }
    );
    return true;
  }

  res.json = function (payload) {
    const jsonStr = JSON.stringify(payload);
    if (sendCompressed(jsonStr, "application/json; charset=utf-8")) {
      return res;
    }
    return originalJson(payload);
  };

  res.send = function (body) {
    if (typeof body === "object" && body !== null && !Buffer.isBuffer(body)) {
      return res.json(body);
    }
    if (sendCompressed(body)) {
      return res;
    }
    return originalSend(body);
  };

  return next();
}

module.exports = { brotliOrGzipCompression };

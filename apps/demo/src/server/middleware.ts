import type { ErrorRequestHandler, RequestHandler } from "express";

const loopback = /^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i;

/** Browser-facing demo only. Deployments should set their own auth policy. */
export const localOnly: RequestHandler = (req, res, next) => {
  const { host, origin } = req.headers;
  if (!host || !loopback.test(host)) return res.sendStatus(403);
  if (origin && origin !== "http://" + host) return res.sendStatus(403);
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  });
  next();
};

export const apiHeaders: RequestHandler = (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method === "POST" && !req.is("application/json"))
    return res.sendStatus(415);
  next();
};

// Body parser errors may include the original request. Never return or log it.
export const apiError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (res.headersSent) {
    res.end();
    return;
  }
  const status = error.status === 413 ? 413 : error.status === 400 ? 400 : 500;
  res.status(status).json({
    error:
      status === 413
        ? "请求过大"
        : status === 400
          ? "无效的请求"
          : "服务暂时不可用",
  });
};

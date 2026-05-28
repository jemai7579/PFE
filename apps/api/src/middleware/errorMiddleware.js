export function notFoundHandler(_req, res) {
  res.status(404).json({
    message: "Route not found.",
  });
}

export function errorHandler(error, _req, res, _next) {
  if (res.headersSent) {
    return _next(error);
  }

  const isProduction = process.env.NODE_ENV === "production";
  const isUploadError = error.name === "MulterError";
  const statusCode = isUploadError ? 400 : error.statusCode || 500;
  const rawMessage =
    isUploadError && error.code === "LIMIT_FILE_SIZE"
      ? "This image is too large. Please choose a smaller image."
      : statusCode >= 500 && isProduction
        ? "Something went wrong."
        : error.message || "Something went wrong.";
  const friendlyMessages = {
    Unauthorized: "Please sign in again to continue.",
    "Authentication required.": "Please sign in again to continue.",
    "Invalid or expired session.": "Please sign in again to continue.",
    Forbidden: "You do not have permission to do this action.",
    "Rate limit exceeded": "Please wait a moment before trying again.",
  };
  const message = friendlyMessages[rawMessage] || rawMessage;

  res.status(statusCode).json({
    message,
  });
}

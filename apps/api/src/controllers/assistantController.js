import { handleAssistantMessage } from "../assistant/assistant.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const askAssistant = asyncHandler(async (req, res) => {
  const response = await handleAssistantMessage({
    body: req.body,
    req,
    user: req.user,
  });

  res.json(response);
});

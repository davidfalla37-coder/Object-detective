// Raw Responses API results can contain reasoning and tool calls before the assistant message.
export function readResponseText(response) {
  if (!response || (response.status && response.status !== "completed")) return "";
  const messages = Array.isArray(response.output) ? response.output.filter(item => item?.type === "message" && item.role === "assistant") : [];
  const parts = messages.flatMap(item => Array.isArray(item.content) ? item.content : []);
  if (parts.some(part => part?.type === "refusal")) return "";
  if (typeof response.output_text === "string" && response.output_text.trim()) return response.output_text;
  return parts.filter(part => part?.type === "output_text" && typeof part.text === "string").map(part => part.text).join("");
}

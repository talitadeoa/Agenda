import { handleMcpRequest } from "../scripts/agenda-mcp-http.mjs";

export default {
  fetch(request) {
    return handleMcpRequest(request);
  },
};

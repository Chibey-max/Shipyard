import { FetchRequest, JsonRpcProvider, type JsonRpcApiProviderOptions } from "ethers";

export const USER_AGENT = "shipyard/0.1.0";

/**
 * A JSON-RPC provider that sends a User-Agent. ME's public gateways answer 403 Forbidden to
 * requests without one, and ethers sends none in Node.
 */
export function evmProvider(url: string, chainId?: number, options: JsonRpcApiProviderOptions = {}): JsonRpcProvider {
  const req = new FetchRequest(url);
  req.setHeader("user-agent", USER_AGENT);
  return new JsonRpcProvider(req, chainId, options);
}

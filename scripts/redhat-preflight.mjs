#!/usr/bin/env node
import { getRedHatAccessToken, parseRedHatConfig } from "../lib/integrations/redhat/client.mjs";

const network = process.argv.includes("--network");
try {
  const config = parseRedHatConfig();
  const result = {
    configured: true,
    clientIdPresent: Boolean(config.clientId),
    clientSecretPresent: Boolean(config.clientSecret),
    tokenEndpointHost: config.tokenUrl.host,
    apiBaseHost: config.apiBaseUrl.host,
    scopeConfigured: Boolean(config.scope),
    networkChecked: network,
  };
  if (network) {
    const token = await getRedHatAccessToken();
    result.tokenAcquired = Boolean(token);
  }
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    configured: false,
    networkChecked: network,
    error: error instanceof Error ? error.message : "Unknown preflight error",
  }, null, 2));
  process.exitCode = 1;
}

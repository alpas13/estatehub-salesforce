#!/usr/bin/env node
// Optional post-install step: write the LLM API key into the External Credential principal.
// The key comes from the LLM_API_KEY environment variable only and is never printed or committed.
// Upsert: PUT when the parameter already exists, POST on a fresh org (metadata deploys the
// principal without its authentication parameters).
import { execSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const ALIAS = process.env.SF_TARGET_ORG || "EstateHub";
const API_VERSION = "v65.0";

const { values: args } = parseArgs({
  options: {
    credential: { type: "string", default: "OpenAI_Ext" },
    principal: { type: "string", default: "OpenAIPrincipal" },
    param: { type: "string", default: "ApiKey" }
  }
});

const secret = process.env.LLM_API_KEY;
if (!secret) {
  console.error("LLM_API_KEY is not set - nothing to write.");
  process.exit(1);
}

const PATH = "/named-credentials/credential";
const TMP_DIR = mkdtempSync(join(tmpdir(), "ext-cred-"));

function api(method, path, body) {
  let bodyFlag = "";
  if (body) {
    const file = join(TMP_DIR, "body.json");
    writeFileSync(file, JSON.stringify(body));
    chmodSync(file, 0o600);
    bodyFlag = ` --body @${file}`;
  }
  const out = execSync(
    `sf api request rest "/services/data/${API_VERSION}${path}" --method ${method} --target-org ${ALIAS}${bodyFlag}`,
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  );
  return out.trim() ? JSON.parse(out) : {};
}

function currentState() {
  const query = new URLSearchParams({
    externalCredential: args.credential,
    principalName: args.principal,
    principalType: "NamedPrincipal"
  });
  try {
    return api("GET", `${PATH}?${query}`);
  } catch {
    return {};
  }
}

try {
  const before = currentState();
  const exists = Boolean(before.credentials?.[args.param]);
  const method = exists ? "PUT" : "POST";

  api(method, PATH, {
    externalCredential: args.credential,
    principalName: args.principal,
    principalType: "NamedPrincipal",
    authenticationProtocol: "Custom",
    credentials: { [args.param]: { value: secret, encrypted: true } }
  });

  const after = currentState().credentials?.[args.param];
  console.log(
    `${method} ${args.credential}/${args.principal}/${args.param}: revision ${
      before.credentials?.[args.param]?.revision ?? "none"
    } -> ${after?.revision ?? "missing"}`
  );
} catch (e) {
  // Never echo the request body: it contains the secret.
  console.error(`Failed to write the credential: ${e.stderr || e.message}`);
  process.exitCode = 1;
} finally {
  rmSync(TMP_DIR, { recursive: true, force: true });
}

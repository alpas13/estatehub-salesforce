#!/usr/bin/env node
// Optional post-install step: seed demo Guides with cover images into Salesforce CMS via Connect REST.
// Content lives in data/guides.json. Reuses the authenticated sf CLI session - no secrets handled here.
// Idempotent: every item carries a stable externalId, so existing items (draft or published) are reused.
import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ALIAS = process.env.SF_TARGET_ORG || "EstateHub";
const API_VERSION = "v65.0";
const WORKSPACE_API_NAME = "EstateHub_Guides";
const GUIDE_TYPE = "EstateHub_Guide";
const IMAGE_TYPE = "sfdc_cms__image";
const CHANNEL_NAME = "EstateHub";
const DATA_FILE = join(import.meta.dirname, "..", "..", "data", "guides.json");
const TMP_DIR = mkdtempSync(join(tmpdir(), "cms-seed-"));

function run(cmd) {
  try {
    return execSync(cmd, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    });
  } catch (e) {
    throw new Error(`Command failed: ${cmd}\n${e.stdout || e.message}`);
  }
}

// Connect REST through the sf CLI; the JSON body goes via a temp file.
function connect(method, path, body) {
  let bodyFlag = "";
  if (body) {
    const file = join(
      TMP_DIR,
      `${Date.now()}-${Math.random().toString(36).slice(2)}.json`
    );
    writeFileSync(file, JSON.stringify(body));
    bodyFlag = ` --body @${file}`;
  }
  const out = run(
    `sf api request rest "/services/data/${API_VERSION}${path}" --method ${method} --target-org ${ALIAS}${bodyFlag}`
  );
  return out.trim() ? JSON.parse(out) : {};
}

function query(soql) {
  return JSON.parse(
    run(`sf data query --query "${soql}" --target-org ${ALIAS} --json`)
  ).result.records;
}

// Creates the workspace on a fresh org; the platform does not do it by itself.
function ensureWorkspaceId() {
  const space = connect("GET", "/connect/cms/spaces").spaces.find(
    (s) => s.apiName === WORKSPACE_API_NAME
  );
  if (space) {
    return space.id;
  }
  const created = connect("POST", "/connect/cms/spaces", {
    name: WORKSPACE_API_NAME,
    apiName: WORKSPACE_API_NAME,
    defaultLanguage: "en_US",
    spaceType: "Content"
  });
  console.log(`created workspace: ${WORKSPACE_API_NAME}`);
  return created.id;
}

// Content is delivered only through channels bound to the workspace;
// a new workspace starts without any, so bind the site channel if needed.
function ensureChannelBound(workspaceId, channelId) {
  const res = connect("GET", `/connect/cms/spaces/${workspaceId}/channels`);
  const bound = (res.spaceChannels || []).some(
    (c) => c.channelSummary && c.channelSummary.id === channelId
  );
  if (bound) {
    return;
  }
  connect("PATCH", `/connect/cms/spaces/${workspaceId}/channels`, {
    spaceChannels: [{ channelId, operation: "Add" }]
  });
  console.log(
    `bound channel ${CHANNEL_NAME} to workspace ${WORKSPACE_API_NAME}`
  );
}

function findChannelId() {
  const rows = query(
    `SELECT Id FROM ManagedContentChannel WHERE Name = '${CHANNEL_NAME}'`
  );
  if (!rows.length) throw new Error(`CMS channel ${CHANNEL_NAME} not found`);
  return rows[0].Id;
}

function publishedIds(channelId, contentType) {
  const res = connect(
    "GET",
    `/connect/cms/delivery/channels/${channelId}/contents?managedContentType=${contentType}&pageSize=250`
  );
  return (res.contents || []).map((c) => c.managedContentId);
}

const guides = JSON.parse(readFileSync(DATA_FILE, "utf8"));
const workspaceId = ensureWorkspaceId();
const channelId = findChannelId();
ensureChannelBound(workspaceId, channelId);

const externalIds = guides.flatMap((g) => [
  `guide-cover-${g.slug}`,
  `guide-${g.slug}`
]);
const existing = new Map(
  query(
    `SELECT Id, ContentKey, ExternalId FROM ManagedContent WHERE ExternalId IN ('${externalIds.join("','")}')`
  ).map((r) => [r.ExternalId, { id: r.Id, contentKey: r.ContentKey }])
);
const published = new Set([
  ...publishedIds(channelId, IMAGE_TYPE),
  ...publishedIds(channelId, GUIDE_TYPE)
]);

function ensure(externalId, contentType, title, urlName, contentBody) {
  if (existing.has(externalId)) {
    console.log(`exists:  ${externalId}`);
    return existing.get(externalId);
  }
  const res = connect("POST", "/connect/cms/contents", {
    contentSpaceOrFolderId: workspaceId,
    contentType,
    title,
    urlName,
    externalId,
    contentBody
  });
  console.log(`created: ${externalId}`);
  return { id: res.managedContentId, contentKey: res.contentKey };
}

const allIds = [];
for (const g of guides) {
  // The image must exist before the guide that references it.
  const cover = ensure(
    `guide-cover-${g.slug}`,
    IMAGE_TYPE,
    g.cover.title,
    `guide-cover-${g.slug}`,
    {
      "sfdc_cms:media": { source: { type: "url", url: g.cover.url } }
    }
  );
  const guide = ensure(`guide-${g.slug}`, GUIDE_TYPE, g.title, g.slug, {
    title: g.title,
    slug: g.slug,
    excerpt: g.excerpt,
    body: g.body,
    publishDate: g.publishDate,
    cover: {
      source: { type: "imageReference", ref: { contentKey: cover.contentKey } }
    }
  });
  allIds.push(cover.id, guide.id);
}

const toPublish = allIds.filter((id) => !published.has(id));
if (toPublish.length) {
  connect("POST", "/connect/cms/contents/publish", {
    contentIds: toPublish,
    includeContentReferences: true
  });
  console.log(
    `published ${toPublish.length} item(s) to channel ${CHANNEL_NAME}`
  );
} else {
  console.log("nothing to publish");
}

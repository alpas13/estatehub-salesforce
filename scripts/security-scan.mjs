#!/usr/bin/env node
// Static security checks for Apex and metadata.
// Fails the build when a known anti-pattern appears, so a reviewed rule cannot silently regress.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const CLASSES = "force-app/main/default/classes";
const SOURCE = "force-app";
const problems = [];

function walk(dir, exts) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== "node_modules") out.push(...walk(p, exts));
    } else if (exts.some((e) => name.endsWith(e))) {
      out.push(p);
    }
  }
  return out;
}

// Blank out comments but keep line breaks, so reported line numbers stay correct.
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, "");
}

function lineOf(src, index) {
  return src.slice(0, index).split("\n").length;
}

const apex = walk(CLASSES, [".cls"]).filter(
  (f) => !/@isTest/i.test(readFileSync(f, "utf8"))
);

for (const file of apex) {
  const src = stripComments(readFileSync(file, "utf8"));

  // 1. Bypassing sharing is allowed only in small private inner classes.
  for (const m of src.matchAll(/(\w+\s+)?without\s+sharing\s+class\b/gi)) {
    if (!/^private\s+$/i.test(m[1] ?? "")) {
      problems.push(
        `${file}:${lineOf(src, m.index)} 'without sharing' outside a private inner class`
      );
    }
  }

  // 2. A class with client-callable methods declares 'with sharing' at the top level.
  if (/@AuraEnabled(\([^)]*\))?\s+(public|global)\s+static\b/i.test(src)) {
    const top = src.match(/\b(public|global)\b[^{;]*\bclass\b[^{]*/i);
    if (!top || !/\bwith\s+sharing\b/i.test(top[0])) {
      problems.push(
        `${file} exposes @AuraEnabled methods without 'with sharing'`
      );
    }
  }

  // 3. Every query states its access mode explicitly.
  for (const m of src.matchAll(/\[\s*SELECT\b[\s\S]*?\]/gi)) {
    if (!/\bWITH\s+(USER|SYSTEM)_MODE\b/i.test(m[0])) {
      problems.push(
        `${file}:${lineOf(src, m.index)} query without WITH USER_MODE / WITH SYSTEM_MODE`
      );
    }
  }
  for (const m of src.matchAll(
    /Database\.(query|countQuery|getQueryLocator)\s*\(([^;]*)/g
  )) {
    if (!/AccessLevel\./.test(m[2])) {
      problems.push(
        `${file}:${lineOf(src, m.index)} dynamic query without AccessLevel`
      );
    }
  }
}

// 4. No hardcoded secrets in source or metadata.
const secret =
  /(api[_-]?key|secret|password|bearer )\s*[=:]\s*['"][A-Za-z0-9]/i;
for (const file of walk(SOURCE, [".cls", ".xml", ".js"])) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (secret.test(line)) {
        problems.push(`${file}:${i + 1} possible hardcoded secret`);
      }
    });
}

if (problems.length > 0) {
  problems.forEach((p) => console.log(`  x ${p}`));
  console.log(`SECURITY SCAN: FAIL (${problems.length})`);
  process.exit(1);
}
console.log("SECURITY SCAN: OK");

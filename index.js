"use strict";

const fs = require("node:fs");

const BASE_URL = "https://api.supabird.io/v1";
const NETWORKS = ["x", "linkedin", "threads", "bluesky", "instagram", "tiktok", "all"];

function getInput(name, required = false) {
  const value = (process.env[`INPUT_${name.replace(/ /g, "_").toUpperCase()}`] || "").trim();
  if (required && !value) throw new Error(`Input required and not supplied: ${name}`);
  return value;
}

function setOutput(name, value) {
  if (value === undefined || value === null || !process.env.GITHUB_OUTPUT) return;
  const delimiter = `ghadelimiter_${Math.random().toString(36).slice(2)}`;
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `${name}<<${delimiter}\n${value}\n${delimiter}\n`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request(apiKey, method, path, body) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(BASE_URL + path, {
      method,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 429 && attempt < 2) {
      const wait = Math.min(Number(response.headers.get("Retry-After")) || 5, 60);
      console.log(`SupaBird rate limit reached, retrying in ${wait}s`);
      await sleep(wait * 1000);
      continue;
    }
    const text = await response.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { message: text.slice(0, 200) };
    }
    return { status: response.status, data };
  }
}

function describeError(status, data) {
  if (status === 401) return "SupaBird rejected the API key. Check the api-key secret.";
  if (status === 402) return "SupaBird Pro or a trial is needed to use the API.";
  return `SupaBird returned ${status}${data.error ? ` (${data.error})` : ""}: ${data.message || "no details"}`;
}

async function main() {
  const apiKey = getInput("api-key", true);
  console.log(`::add-mask::${apiKey}`);
  const text = getInput("text", true);
  const when = getInput("when") || "next_slot";
  const scheduledAt = getInput("scheduled-at");
  const socialSet = getInput("social-set");
  const networks = (getInput("networks") || "x")
    .split(",")
    .map((network) => network.trim().toLowerCase())
    .filter(Boolean);

  for (const network of networks) {
    if (!NETWORKS.includes(network)) throw new Error(`Unknown network "${network}". Use: ${NETWORKS.join(", ")}`);
  }
  if (!["next_slot", "now", "scheduled"].includes(when)) {
    throw new Error(`Unknown when "${when}". Use next_slot, now or scheduled.`);
  }
  if (when === "scheduled" && !scheduledAt) throw new Error("scheduled-at is required when when is scheduled.");

  const body = { text, networks };
  if (socialSet) body.social_set = socialSet;
  if (when === "next_slot") body.next_slot = true;
  if (when === "now") body.post_now = true;
  if (when === "scheduled") body.scheduled_at = scheduledAt;

  let { status, data } = await request(apiKey, "POST", "/posts", body);

  if (status === 202 && data.job_id) {
    console.log("SupaBird is still working, waiting for the job to finish");
    for (let i = 0; i < 30; i++) {
      await sleep(3000);
      const job = await request(apiKey, "GET", `/jobs/${data.job_id}`);
      if (job.status !== 200) {
        status = job.status;
        data = job.data;
        break;
      }
      if (job.data.status === "running") continue;
      status = job.data.http_status || (job.data.status === "completed" ? 201 : 500);
      data = job.data.result || { message: job.data.error };
      break;
    }
  }

  if (status !== 201 && status !== 200) throw new Error(describeError(status, data));

  console.log(`SupaBird post ${data.id}: ${data.status}${data.scheduled_at ? ` for ${data.scheduled_at}` : ""}`);
  setOutput("post-id", data.id);
  setOutput("status", data.status);
  setOutput("scheduled-at", data.scheduled_at);
}

main().catch((error) => {
  console.log(`::error::${error.message}`);
  process.exitCode = 1;
});

// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { loadSavedJobIds, writeSavedJobIds } from "./lib/saved-jobs.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req) {
  let body = "";
  req.setEncoding("utf8");
  for await (const chunk of req) body += chunk;
  return JSON.parse(body);
}

export function createApp({ savedPath = new URL("./saved-jobs.json", import.meta.url) } = {}) {
  let mutationQueue = Promise.resolve();
  const mutateSavedJobs = (operation) => {
    const result = mutationQueue.then(operation);
    mutationQueue = result.catch(() => {});
    return result;
  };

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && url.pathname === "/api/saved") {
        await mutationQueue;
        const [jobs, savedIds] = await Promise.all([loadJobs(), loadSavedJobIds(savedPath)]);
        return sendJson(res, 200, savedIds.map((id) => findJob(jobs, id)).filter(Boolean));
      }
      if (req.method === "POST" && url.pathname === "/api/saved") {
        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          return sendJson(res, 400, { error: "Request body must be valid JSON" });
        }
        if (!body || typeof body.jobId !== "string" || !body.jobId.trim()) {
          return sendJson(res, 400, { error: "jobId is required" });
        }
        const jobs = await loadJobs();
        const job = findJob(jobs, body.jobId);
        if (!job) return sendJson(res, 404, { error: "Unknown job id" });
        await mutateSavedJobs(async () => {
          const savedIds = await loadSavedJobIds(savedPath);
          if (!savedIds.includes(job.id)) {
            savedIds.push(job.id);
            await writeSavedJobIds(savedIds, savedPath);
          }
        });
        return sendJson(res, 200, job);
      }
      if (req.method === "DELETE" && url.pathname.startsWith("/api/saved/")) {
        let jobId;
        try {
          jobId = decodeURIComponent(url.pathname.slice("/api/saved/".length));
        } catch {
          return sendJson(res, 400, { error: "Invalid job id" });
        }
        const jobs = await loadJobs();
        if (!findJob(jobs, jobId)) return sendJson(res, 404, { error: "Unknown job id" });
        await mutateSavedJobs(async () => {
          const savedIds = await loadSavedJobIds(savedPath);
          await writeSavedJobIds(savedIds.filter((id) => id !== jobId), savedPath);
        });
        res.writeHead(204);
        return res.end();
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createApp();
  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Port ${PORT} is already in use. Stop the process using it or start with a different port, for example:`);
      console.error(`  PowerShell: $env:PORT=3001; npm start`);
    } else {
      console.error("Could not start the job board:", err);
    }
    process.exitCode = 1;
  });
  server.listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}

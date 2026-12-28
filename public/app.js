const byId = id => document.getElementById(id);
const search = byId("search");
const saved = new Map();
const pending = new Set();
let jobs = [];
let savedAvailable = false;
let searchVersion = 0;

async function request(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Request failed");
  }
  if (response.status !== 204) return response.json();
}

function jobCard(job, inSavedList) {
  const item = document.createElement("li");
  item.className = inSavedList ? "job-card saved-card" : "job-card";
  const details = document.createElement("div");
  details.className = "job-details";
  const title = document.createElement("h3");
  title.className = "job-title";
  title.textContent = job.title;
  const company = document.createElement("p");
  company.className = "job-meta";
  company.textContent = job.company + " · " + job.location;
  const stipend = document.createElement("strong");
  stipend.className = "job-stipend";
  stipend.textContent = "₹" + job.stipend.toLocaleString("en-IN") + " / month";
  details.append(title, company, stipend);

  const button = document.createElement("button");
  const alreadySaved = !inSavedList && saved.has(job.id);
  button.textContent = inSavedList ? "Remove" : alreadySaved ? "✓ Saved" : "Save";
  button.className = inSavedList ? "save-button remove-button" : "save-button";
  button.disabled = !savedAvailable || alreadySaved || pending.has(job.id);
  button.setAttribute("aria-label", button.textContent + " " + job.title);
  button.addEventListener("click", () => changeSaved(job, inSavedList));
  item.append(details, button);
  return item;
}

function render() {
  byId("jobs").replaceChildren(...jobs.map(job => jobCard(job, false)));
  byId("count").textContent = jobs.length;
  byId("no-results").hidden = jobs.length > 0;
  byId("saved").replaceChildren(...Array.from(saved.values(), job => jobCard(job, true)));
  byId("total").textContent = byId("saved-count").textContent = saved.size;
  byId("empty").hidden = saved.size > 0;
}

async function changeSaved(job, remove) {
  pending.add(job.id);
  byId("error").textContent = "";
  render();
  try {
    if (remove) {
      await request("/api/saved/" + encodeURIComponent(job.id), { method: "DELETE" });
      saved.delete(job.id);
    } else {
      const result = await request("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id })
      });
      saved.set(job.id, result);
    }
  } catch (error) {
    byId("error").textContent = "Could not update saved jobs. " + error.message;
  } finally {
    pending.delete(job.id);
    render();
  }
}

async function showJobs() {
  // Ignore an older search if a newer query returned first.
  const version = ++searchVersion;
  try {
    const results = await request("/api/jobs?q=" + encodeURIComponent(search.value));
    if (version !== searchVersion) return;
    jobs = results;
    byId("error").textContent = "";
    render();
  } catch (error) {
    if (version === searchVersion) byId("error").textContent = "Search failed. Please retry.";
  }
}

try {
  for (const job of await request("/api/saved")) saved.set(job.id, job);
  savedAvailable = true;
} catch {
  byId("empty").textContent = "Saved jobs unavailable. Reload to retry.";
}

search.addEventListener("input", showJobs);
await showJobs();

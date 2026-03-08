const API_BASE = "http://localhost:3000/api/journal"
const STORAGE_KEY = "journal_entries_local"
const MOOD_VALUES = ["Happy", "Neutral", "Sad", "Angry"]
const MOOD_EMOJI = {
  Happy: "\uD83D\uDE0A",
  Neutral: "\uD83D\uDE10",
  Sad: "\uD83D\uDE22",
  Angry: "\uD83D\uDE21"
}
const MOOD_SCORE = {
  Happy: 4,
  Neutral: 3,
  Sad: 2,
  Angry: 1
}
const TOPIC_KEYWORDS = [
  "work",
  "career",
  "health",
  "family",
  "relationship",
  "study",
  "money",
  "project",
  "sleep",
  "exercise"
]
const STRESS_KEYWORDS = [
  "stress",
  "stressed",
  "anxiety",
  "anxious",
  "overwhelmed",
  "burnout",
  "pressure",
  "panic",
  "tired",
  "exhausted"
]

let editingEntryId = null
let useLocalStorageMode = false
let allEntries = []
let moodTrendChart = null
let stressTrendChart = null
let weeklyEmotionChart = null
let topicsChart = null

function updateDateTimeField() {
  const input = document.getElementById("entryDateTime")
  input.value = new Date().toLocaleString()
}

function moodToDisplay(mood) {
  const normalized = normalizeMood(mood)
  const emoji = MOOD_EMOJI[normalized] || MOOD_EMOJI.Neutral
  return `${emoji} ${normalized}`
}

function normalizeMood(mood) {
  const value = String(mood || "").toLowerCase()

  if (value.includes("happy") || value.includes("joy") || value.includes("good")) {
    return "Happy"
  }

  if (value.includes("angry") || value.includes("mad") || value.includes("frustrat")) {
    return "Angry"
  }

  if (value.includes("sad") || value.includes("down") || value.includes("upset")) {
    return "Sad"
  }

  return "Neutral"
}

function getSelectedTags() {
  return Array.from(document.querySelectorAll('input[name="tag"]:checked')).map(
    input => input.value
  )
}

function setSelectedTags(tags) {
  const selected = new Set(tags || [])
  document.querySelectorAll('input[name="tag"]').forEach(input => {
    input.checked = selected.has(input.value)
  })
}

function clearForm() {
  document.getElementById("journalText").value = ""
  document.getElementById("mood").value = "Happy"
  setSelectedTags([])
  document.getElementById("summaryResult").innerHTML = ""
  document.getElementById("insightsResult").innerHTML = ""
  document.getElementById("moodDetectResult").innerHTML = ""
  updateDateTimeField()
}

function startEdit(entry) {
  editingEntryId = entry._id
  document.getElementById("journalText").value = entry.text
  document.getElementById("mood").value = normalizeMood(entry.mood)
  setSelectedTags(entry.tags)
  document.getElementById("saveBtn").textContent = "Update Entry"
  document.getElementById("cancelBtn").style.display = "inline-block"
  document.getElementById("entryDateTime").value = new Date(entry.createdAt).toLocaleString()
  document.getElementById("moodDetectResult").innerHTML = ""
  window.scrollTo({ top: 0, behavior: "smooth" })
}

function cancelEdit() {
  editingEntryId = null
  document.getElementById("saveBtn").textContent = "Save Entry"
  document.getElementById("cancelBtn").style.display = "none"
  clearForm()
}

function formatDateTime(isoDate) {
  return new Date(isoDate).toLocaleString()
}

function formatDateKey(date) {
  return new Date(date).toISOString().slice(0, 10)
}

function getStoredEntries() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]")
  } catch {
    return []
  }
}

function setStoredEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

function showModeBanner() {
  const summaryEl = document.getElementById("summaryResult")
  if (useLocalStorageMode) {
    summaryEl.innerHTML =
      '<span style="color:#b45309">Server offline. Using local storage for entries.</span>'
  }
}

function renderEntries(entries) {
  const list = document.getElementById("entriesList")

  if (!entries.length) {
    list.innerHTML = '<div class="empty">No entries yet.</div>'
    window.currentEntries = []
    return
  }

  list.innerHTML = entries
    .map(
      entry => `
      <div class="entry-card">
        <div class="entry-meta">
          <span><strong>Date:</strong> ${formatDateTime(entry.createdAt)}</span>
          <span><strong>Mood:</strong> ${moodToDisplay(entry.mood)}</span>
        </div>
        <div><strong>Tags:</strong> ${(entry.tags || []).join(", ") || "None"}</div>
        <p class="entry-text">${entry.text}</p>
        <div class="card-actions">
          <button class="small" onclick='editEntryById("${entry._id}")'>Edit</button>
          <button class="small danger" onclick='deleteEntry("${entry._id}")'>Delete</button>
        </div>
      </div>
    `
    )
    .join("")

  window.currentEntries = entries
}

function editEntryById(id) {
  const entry = (window.currentEntries || []).find(item => item._id === id)
  if (entry) {
    startEdit(entry)
  }
}

async function fetchEntriesFromApi() {
  const response = await fetch(API_BASE)
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error || "Failed to load entries")
  }
  return response.json()
}

async function loadEntries() {
  const list = document.getElementById("entriesList")
  list.innerHTML = "Loading entries..."

  try {
    if (!useLocalStorageMode) {
      const data = await fetchEntriesFromApi()
      allEntries = data
      renderDashboard(allEntries)
      applyEntryFilters()
      return
    }
  } catch {
    useLocalStorageMode = true
  }

  const localEntries = getStoredEntries().sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  )
  showModeBanner()
  allEntries = localEntries
  renderDashboard(allEntries)
  applyEntryFilters()
}

function updateHistoryStatus(filteredCount, totalCount) {
  const statusEl = document.getElementById("historyStatus")
  if (!statusEl) {
    return
  }
  statusEl.textContent = `Showing ${filteredCount} of ${totalCount} entries.`
}

function applyEntryFilters() {
  const keyword = document.getElementById("searchKeyword")?.value.trim().toLowerCase() || ""
  const fromDate = document.getElementById("filterDateFrom")?.value || ""
  const toDate = document.getElementById("filterDateTo")?.value || ""
  const moodFilter = document.getElementById("filterMood")?.value || ""
  const tagFilter = document.getElementById("filterTag")?.value || ""

  const from = fromDate ? new Date(`${fromDate}T00:00:00`) : null
  const to = toDate ? new Date(`${toDate}T23:59:59.999`) : null

  const filtered = allEntries.filter(entry => {
    const entryDate = new Date(entry.createdAt)
    const entryMood = normalizeMood(entry.mood)
    const entryText = String(entry.text || "").toLowerCase()
    const tags = (entry.tags || []).map(tag => String(tag).toLowerCase())

    if (keyword) {
      const matchesKeyword = entryText.includes(keyword) || tags.some(tag => tag.includes(keyword))
      if (!matchesKeyword) {
        return false
      }
    }

    if (from && entryDate < from) {
      return false
    }

    if (to && entryDate > to) {
      return false
    }

    if (moodFilter && entryMood !== moodFilter) {
      return false
    }

    if (tagFilter && !tags.includes(tagFilter)) {
      return false
    }

    return true
  })

  updateHistoryStatus(filtered.length, allEntries.length)
  renderEntries(filtered)
}

function clearHistoryFilters() {
  const ids = ["searchKeyword", "filterDateFrom", "filterDateTo", "filterMood", "filterTag"]
  for (const id of ids) {
    const el = document.getElementById(id)
    if (!el) {
      continue
    }
    if (el.tagName === "SELECT") {
      el.value = ""
    } else {
      el.value = ""
    }
  }
  applyEntryFilters()
}

function buildEntryPayload() {
  const text = document.getElementById("journalText").value.trim()
  const mood = normalizeMood(document.getElementById("mood").value)
  const tags = getSelectedTags()

  return { text, mood, tags }
}

async function saveEntryApi(payload) {
  const method = editingEntryId ? "PUT" : "POST"
  const url = editingEntryId ? `${API_BASE}/${editingEntryId}` : API_BASE

  const response = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || "Failed to save entry")
  }
}

function saveEntryLocal(payload) {
  const entries = getStoredEntries()

  if (editingEntryId) {
    const index = entries.findIndex(entry => entry._id === editingEntryId)
    if (index === -1) {
      throw new Error("Entry not found.")
    }

    entries[index] = {
      ...entries[index],
      ...payload,
      updatedAt: new Date().toISOString()
    }
  } else {
    entries.push({
      _id: `local-${Date.now()}`,
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })
  }

  setStoredEntries(entries)
}

async function saveEntry() {
  const payload = buildEntryPayload()

  if (!payload.text) {
    alert("Please write an entry first.")
    return
  }

  try {
    if (!useLocalStorageMode) {
      await saveEntryApi(payload)
    } else {
      saveEntryLocal(payload)
    }

    cancelEdit()
    await loadEntries()
  } catch {
    useLocalStorageMode = true
    try {
      saveEntryLocal(payload)
      cancelEdit()
      await loadEntries()
    } catch (error) {
      alert(error.message)
    }
  }
}

async function deleteEntryApi(id) {
  const response = await fetch(`${API_BASE}/${id}`, {
    method: "DELETE"
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || "Failed to delete entry")
  }
}

function deleteEntryLocal(id) {
  const entries = getStoredEntries().filter(entry => entry._id !== id)
  setStoredEntries(entries)
}

async function deleteEntry(id) {
  const confirmed = window.confirm("Delete this entry?")
  if (!confirmed) {
    return
  }

  try {
    if (!useLocalStorageMode) {
      await deleteEntryApi(id)
    } else {
      deleteEntryLocal(id)
    }

    if (editingEntryId === id) {
      cancelEdit()
    }

    await loadEntries()
  } catch {
    useLocalStorageMode = true
    deleteEntryLocal(id)
    if (editingEntryId === id) {
      cancelEdit()
    }
    await loadEntries()
  }
}

function extractSummary(response) {
  if (typeof response === "string") {
    return response.trim()
  }

  if (response?.message?.content) {
    const content = response.message.content
    if (typeof content === "string") {
      return content.trim()
    }

    if (Array.isArray(content)) {
      return content
        .map(item => (typeof item === "string" ? item : item?.text || ""))
        .join("\n")
        .trim()
    }
  }

  if (response?.text) {
    return String(response.text).trim()
  }

  if (response?.content) {
    return String(response.content).trim()
  }

  return ""
}

function parseJsonFromText(text) {
  const raw = String(text || "").trim()
  if (!raw) {
    return null
  }

  try {
    return JSON.parse(raw)
  } catch {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1])
      } catch {
        return null
      }
    }

    const start = raw.indexOf("{")
    const end = raw.lastIndexOf("}")
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1))
      } catch {
        return null
      }
    }

    return null
  }
}

function normalizeSentiment(value) {
  const text = String(value || "").toLowerCase()
  if (text.includes("positive")) {
    return "Positive"
  }
  if (text.includes("negative")) {
    return "Negative"
  }
  return "Neutral"
}

function normalizeList(value) {
  if (Array.isArray(value)) {
    return value.map(item => String(item).trim()).filter(Boolean)
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map(item => item.trim())
      .filter(Boolean)
  }

  return []
}

function renderInsights(insights) {
  const el = document.getElementById("insightsResult")
  el.innerHTML = `
    <strong>AI Insights</strong><br>
    <div><span class="label">Sentiment:</span> ${insights.sentiment}</div>
    <div><span class="label">Emotions:</span> ${insights.emotions.join(", ") || "None"}</div>
    <div><span class="label">Main Topics:</span> ${insights.main_topics.join(", ") || "None"}</div>
    <div><span class="label">Stress Indicators:</span> ${insights.stress_indicators.join(", ") || "None"}</div>
  `
}

function getErrorMessage(error) {
  if (!error) {
    return "Unknown error while summarizing journal."
  }

  if (typeof error === "string") {
    return error
  }

  if (typeof error.message === "string" && error.message.trim()) {
    return error.message
  }

  try {
    return JSON.stringify(error)
  } catch {
    return "Unknown error while summarizing journal."
  }
}

function getTrendRangeDays() {
  const value = document.getElementById("trendRange")?.value || "30"
  if (value === "all") {
    return null
  }
  return Number(value)
}

function getEntriesForRange(entries, days) {
  if (!days) {
    return [...entries]
  }

  const cutoff = new Date()
  cutoff.setHours(0, 0, 0, 0)
  cutoff.setDate(cutoff.getDate() - (days - 1))

  return entries.filter(entry => new Date(entry.createdAt) >= cutoff)
}

function estimateStressScore(entry) {
  let score = 0
  const mood = normalizeMood(entry.mood)
  const text = String(entry.text || "").toLowerCase()

  if (mood === "Angry") {
    score += 3
  } else if (mood === "Sad") {
    score += 2
  } else if (mood === "Neutral") {
    score += 1
  }

  for (const keyword of STRESS_KEYWORDS) {
    if (text.includes(keyword)) {
      score += 1
    }
  }

  return Math.min(10, score)
}

function collectDailySeries(entries, valueFn, days) {
  const scoped = getEntriesForRange(entries, days)
  if (!scoped.length) {
    return { labels: [], values: [] }
  }

  const byDay = {}
  for (const entry of scoped) {
    const key = formatDateKey(entry.createdAt)
    if (!byDay[key]) {
      byDay[key] = []
    }
    byDay[key].push(valueFn(entry))
  }

  const labels = Object.keys(byDay).sort()
  const values = labels.map(key => {
    const arr = byDay[key]
    const avg = arr.reduce((sum, val) => sum + val, 0) / arr.length
    return Number(avg.toFixed(2))
  })

  return { labels, values }
}

function renderDashboardStatus(message) {
  const el = document.getElementById("dashboardStatus")
  el.textContent = message || ""
}

function destroyChart(chartRef) {
  if (chartRef) {
    chartRef.destroy()
  }
}

function renderMoodTrendChart(entries, days) {
  const canvas = document.getElementById("moodTrendChart")
  const series = collectDailySeries(entries, entry => MOOD_SCORE[normalizeMood(entry.mood)] || 3, days)

  destroyChart(moodTrendChart)

  moodTrendChart = new Chart(canvas, {
    type: "line",
    data: {
      labels: series.labels,
      datasets: [
        {
          label: "Average Mood Score",
          data: series.values,
          borderColor: "#3b82f6",
          backgroundColor: "rgba(59,130,246,0.2)",
          tension: 0.3,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          min: 1,
          max: 4,
          ticks: {
            stepSize: 1,
            callback(value) {
              if (value === 4) return "Happy"
              if (value === 3) return "Neutral"
              if (value === 2) return "Sad"
              if (value === 1) return "Angry"
              return ""
            }
          }
        }
      }
    }
  })
}

function renderStressTrendChart(entries, days) {
  const canvas = document.getElementById("stressTrendChart")
  const series = collectDailySeries(entries, estimateStressScore, days)

  destroyChart(stressTrendChart)

  stressTrendChart = new Chart(canvas, {
    type: "line",
    data: {
      labels: series.labels,
      datasets: [
        {
          label: "Estimated Stress Level",
          data: series.values,
          borderColor: "#ef4444",
          backgroundColor: "rgba(239,68,68,0.2)",
          tension: 0.3,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          min: 0,
          max: 10,
          ticks: { stepSize: 2 }
        }
      }
    }
  })
}

function renderWeeklyEmotionChart(entries) {
  const canvas = document.getElementById("weeklyEmotionChart")
  const weeklyEntries = getEntriesForRange(entries, 7)
  const counts = { Happy: 0, Neutral: 0, Sad: 0, Angry: 0 }

  for (const entry of weeklyEntries) {
    const mood = normalizeMood(entry.mood)
    counts[mood] += 1
  }

  destroyChart(weeklyEmotionChart)

  weeklyEmotionChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels: ["Happy", "Neutral", "Sad", "Angry"],
      datasets: [
        {
          data: [counts.Happy, counts.Neutral, counts.Sad, counts.Angry],
          backgroundColor: ["#22c55e", "#64748b", "#3b82f6", "#ef4444"]
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false }
      }
    }
  })
}

function renderTopicsChart(entries, days) {
  const canvas = document.getElementById("topicsChart")
  const scoped = getEntriesForRange(entries, days)
  const topicCounts = {}

  for (const entry of scoped) {
    for (const tag of entry.tags || []) {
      const key = String(tag).toLowerCase()
      topicCounts[key] = (topicCounts[key] || 0) + 1
    }

    const text = String(entry.text || "").toLowerCase()
    for (const keyword of TOPIC_KEYWORDS) {
      if (text.includes(keyword)) {
        topicCounts[keyword] = (topicCounts[keyword] || 0) + 1
      }
    }
  }

  const sorted = Object.entries(topicCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)

  const labels = sorted.map(item => item[0])
  const values = sorted.map(item => item[1])

  destroyChart(topicsChart)

  topicsChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: "#8b5cf6"
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false }
      }
    }
  })
}

function renderDashboard(entries) {
  if (typeof Chart === "undefined") {
    renderDashboardStatus("Chart library failed to load.")
    return
  }

  if (!entries.length) {
    renderDashboardStatus("Add entries to see trends and patterns.")
    destroyChart(moodTrendChart)
    destroyChart(stressTrendChart)
    destroyChart(weeklyEmotionChart)
    destroyChart(topicsChart)
    moodTrendChart = null
    stressTrendChart = null
    weeklyEmotionChart = null
    topicsChart = null
    return
  }

  const days = getTrendRangeDays()
  const label = days ? `${days} days` : "all time"
  renderDashboardStatus(`Showing trends for ${label}.`)

  renderMoodTrendChart(entries, days)
  renderStressTrendChart(entries, days)
  renderWeeklyEmotionChart(entries)
  renderTopicsChart(entries, days)
}

async function detectMoodFromText() {
  const text = document.getElementById("journalText").value.trim()
  const moodResultEl = document.getElementById("moodDetectResult")
  const moodSelect = document.getElementById("mood")

  if (!text) {
    moodResultEl.innerHTML = "Please enter journal text first."
    return
  }

  if (typeof puter === "undefined" || !puter.ai?.chat) {
    moodResultEl.innerHTML = "Puter.js failed to load."
    return
  }

  moodResultEl.innerHTML = "Detecting mood..."

  try {
    const prompt = [
      "You are a mood classifier.",
      "Classify the journal text into exactly one label:",
      "Happy, Neutral, Sad, Angry.",
      "Return only the single label word.",
      `Journal: ${text}`
    ].join("\n")

    const response = await puter.ai.chat(prompt)
    const detected = normalizeMood(extractSummary(response))

    if (!MOOD_VALUES.includes(detected)) {
      throw new Error("Could not detect a supported mood.")
    }

    moodSelect.value = detected
    moodResultEl.innerHTML = `Detected mood: ${moodToDisplay(detected)}`
  } catch (error) {
    moodResultEl.innerHTML = `Mood detection failed: ${getErrorMessage(error)}`
  }
}

async function summarizeEntry() {
  const text = document.getElementById("journalText").value.trim()
  const summaryEl = document.getElementById("summaryResult")

  if (!text) {
    summaryEl.innerHTML = "Error: Please enter journal text first."
    return
  }

  if (typeof puter === "undefined" || !puter.ai?.chat) {
    summaryEl.innerHTML = "Error: Puter.js failed to load."
    return
  }

  summaryEl.innerHTML = "Generating summary..."

  try {
    const prompt = `Summarize this journal entry in 3 short bullet points:\n\n${text}`
    const response = await puter.ai.chat(prompt)
    const summary = extractSummary(response)

    if (!summary) {
      throw new Error("No summary text returned by Puter AI.")
    }

    showModeBanner()
    summaryEl.innerHTML = `<strong>Summary:</strong><br>${summary.replace(/\n/g, "<br>")}`
  } catch (error) {
    summaryEl.innerHTML = `Error: ${getErrorMessage(error)}`
  }
}

async function analyzeInsights() {
  const text = document.getElementById("journalText").value.trim()
  const insightsEl = document.getElementById("insightsResult")

  if (!text) {
    insightsEl.innerHTML = "Error: Please enter journal text first."
    return
  }

  if (typeof puter === "undefined" || !puter.ai?.chat) {
    insightsEl.innerHTML = "Error: Puter.js failed to load."
    return
  }

  insightsEl.innerHTML = "Analyzing insights..."

  try {
    const prompt = [
      "Analyze the journal entry and return strict JSON only.",
      "Format:",
      '{"sentiment":"positive|negative|neutral","emotions":["..."],"main_topics":["..."],"stress_indicators":["..."]}',
      "Rules:",
      "- sentiment must be one of: positive, negative, neutral",
      "- emotions should be short words",
      "- main_topics should be concise",
      "- stress_indicators should mention signals of stress or []",
      `Journal: ${text}`
    ].join("\n")

    const response = await puter.ai.chat(prompt)
    const parsed = parseJsonFromText(extractSummary(response))

    if (!parsed) {
      throw new Error("Could not parse AI insights response.")
    }

    const insights = {
      sentiment: normalizeSentiment(parsed.sentiment),
      emotions: normalizeList(parsed.emotions),
      main_topics: normalizeList(parsed.main_topics),
      stress_indicators: normalizeList(parsed.stress_indicators)
    }

    renderInsights(insights)
  } catch (error) {
    insightsEl.innerHTML = `Error: ${getErrorMessage(error)}`
  }
}

function createEchoLogo() {
  const logo = document.createElement("div")
  Object.assign(logo.style, {
    position: "absolute",
    top: "20px",
    left: "20px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontFamily: "system-ui, sans-serif",
    fontSize: "1.5rem",
    fontWeight: "800",
    color: "#1e293b",
    zIndex: "100",
    pointerEvents: "none"
  })

  logo.innerHTML = `
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #4f46e5;">
      <circle cx="12" cy="12" r="10"></circle>
      <path d="M2 12h20"></path>
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
    </svg>
    <span>Echo</span>
  `
  document.body.appendChild(logo)
}

createEchoLogo()
updateDateTimeField()
setInterval(updateDateTimeField, 30000)

const trendRangeSelect = document.getElementById("trendRange")
if (trendRangeSelect) {
  trendRangeSelect.addEventListener("change", () => {
    renderDashboard(allEntries || [])
  })
}

const historyFilterIds = [
  "searchKeyword",
  "filterDateFrom",
  "filterDateTo",
  "filterMood",
  "filterTag"
]

for (const id of historyFilterIds) {
  const el = document.getElementById(id)
  if (!el) {
    continue
  }
  const eventName = el.tagName === "INPUT" && el.type === "text" ? "input" : "change"
  el.addEventListener(eventName, applyEntryFilters)
}

loadEntries()

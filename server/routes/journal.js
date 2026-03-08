const express = require("express")
const mongoose = require("mongoose")
const router = express.Router()

const Journal = require("../models/Journal")

function ensureDbConnected(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ error: "Database is not connected." })
    return false
  }
  return true
}

function sanitizeTags(tags) {
  if (!Array.isArray(tags)) {
    return []
  }

  return tags
    .map(tag => String(tag || "").trim().toLowerCase())
    .filter(Boolean)
}

router.post("/", async (req, res) => {
  try {
    if (!ensureDbConnected(res)) {
      return
    }

    const { text, mood, tags } = req.body

    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Entry text is required." })
    }

    if (!mood || !String(mood).trim()) {
      return res.status(400).json({ error: "Mood is required." })
    }

    const journal = new Journal({
      text: text.trim(),
      mood: String(mood).trim(),
      tags: sanitizeTags(tags)
    })

    await journal.save()
    return res.status(201).json(journal)
  } catch (error) {
    console.error("POST /api/journal failed:", error.message)
    return res.status(500).json({ error: "Failed to save journal entry." })
  }
})

router.get("/", async (req, res) => {
  try {
    if (!ensureDbConnected(res)) {
      return
    }

    const journals = await Journal.find().sort({ createdAt: -1 })
    return res.json(journals)
  } catch (error) {
    console.error("GET /api/journal failed:", error.message)
    return res.status(500).json({ error: "Failed to fetch journals." })
  }
})

router.put("/:id", async (req, res) => {
  try {
    if (!ensureDbConnected(res)) {
      return
    }

    const { text, mood, tags } = req.body

    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Entry text is required." })
    }

    if (!mood || !String(mood).trim()) {
      return res.status(400).json({ error: "Mood is required." })
    }

    const updated = await Journal.findByIdAndUpdate(
      req.params.id,
      {
        text: text.trim(),
        mood: String(mood).trim(),
        tags: sanitizeTags(tags)
      },
      { new: true, runValidators: true }
    )

    if (!updated) {
      return res.status(404).json({ error: "Entry not found." })
    }

    return res.json(updated)
  } catch (error) {
    console.error("PUT /api/journal/:id failed:", error.message)
    return res.status(500).json({ error: "Failed to update journal entry." })
  }
})

router.delete("/:id", async (req, res) => {
  try {
    if (!ensureDbConnected(res)) {
      return
    }

    const deleted = await Journal.findByIdAndDelete(req.params.id)

    if (!deleted) {
      return res.status(404).json({ error: "Entry not found." })
    }

    return res.json({ success: true })
  } catch (error) {
    console.error("DELETE /api/journal/:id failed:", error.message)
    return res.status(500).json({ error: "Failed to delete journal entry." })
  }
})

module.exports = router

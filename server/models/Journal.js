const mongoose = require("mongoose")

const JournalSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: true,
      trim: true
    },
    mood: {
      type: String,
      required: true,
      trim: true
    },
    tags: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
)

module.exports = mongoose.model("Journal", JournalSchema)

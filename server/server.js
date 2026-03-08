const express = require("express")
const mongoose = require("mongoose")
const cors = require("cors")
const dotenv = require("dotenv")

dotenv.config()

const journalRoutes = require("./routes/journal")

const app = express()
const PORT = process.env.PORT || 3000
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/journalAnalyzer"

app.use(cors())
app.use(express.json())
app.use("/api/journal", journalRoutes)

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})

mongoose
  .connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
  .then(() => {
    console.log("Connected to MongoDB")
  })
  .catch(error => {
    console.error("MongoDB connection failed:", error.message)
    console.error("Server is running, but journal save/fetch will fail until DB is connected.")
  })

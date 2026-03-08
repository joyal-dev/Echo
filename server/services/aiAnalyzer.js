const axios = require("axios")

const HF_MODEL =
  process.env.HUGGINGFACE_MODEL || "cardiffnlp/twitter-roberta-base-sentiment-latest"
const HF_ENDPOINT = `https://router.huggingface.co/hf-inference/models/${HF_MODEL}`

async function analyzeJournal(text) {
  const huggingFaceApiKey = process.env.HUGGINGFACE_API_KEY

  if (!huggingFaceApiKey) {
    return buildFallbackAnalysis(text, "HUGGINGFACE_API_KEY is missing.")
  }

  try {
    const response = await axios.post(
      HF_ENDPOINT,
      {
        inputs: text,
        parameters: {
          top_k: 1
        },
        options: {
          wait_for_model: true,
          use_cache: false
        }
      },
      {
        headers: {
          Authorization: `Bearer ${huggingFaceApiKey}`,
          "Content-Type": "application/json"
        },
        timeout: 20000
      }
    )

    const sentiment = response?.data?.[0]?.[0]?.label || "NEUTRAL"

    return {
      sentiment,
      emotion: sentiment,
      topics: extractTopics(text)
    }
  } catch (error) {
    const reason =
      error?.response?.data?.error || error?.message || "Hugging Face request failed."
    return buildFallbackAnalysis(text, reason)
  }
}

function buildFallbackAnalysis(text, reason) {
  return {
    sentiment: "NEUTRAL",
    emotion: "NEUTRAL",
    topics: extractTopics(text),
    warning: `Hugging Face unavailable. Using fallback analysis. (${reason})`
  }
}

function extractTopics(text) {
  const keywords = ["work", "career", "stress", "family", "health", "project"]

  return keywords.filter(word => text.toLowerCase().includes(word))
}

module.exports = analyzeJournal

const express = require("express");
const cors = require("cors");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const PROMPT_URL = process.env.SYSTEM_PROMPT_URL;

const sessions = new Map();

async function getSystemPrompt() {
  if (PROMPT_URL) {
    const response = await fetch(PROMPT_URL);
    if (response.ok) return await response.text();
  }

  return "أنت ORION_AI، مساعد ذكي وسريع. أجب بوضوح واختصار.";
}

app.get("/", (req, res) => {
  res.send("ORION_AI Server is running");
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(500).json({
        success: false,
        error: "GEMINI_API_KEY is missing"
      });
    }

    const { message, userId = "default" } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        success: false,
        error: "Message is required"
      });
    }

    const genAI = new GoogleGenerativeAI(API_KEY);
    const systemPrompt = await getSystemPrompt();

    const model = genAI.getGenerativeModel({
      model: MODEL,
      systemInstruction: systemPrompt
    });

    const history = sessions.get(userId) || [];

    const chat = model.startChat({
      history: history
    });

    const result = await chat.sendMessage(message);
    const reply = result.response.text();

    const updatedHistory = [
      ...history,
      { role: "user", parts: [{ text: message }] },
      { role: "model", parts: [{ text: reply }] }
    ].slice(-20);

    sessions.set(userId, updatedHistory);

    res.json({
      success: true,
      userId,
      reply
    });

  } catch (error) {
    console.error("ORION ERROR:", error);

    res.status(500).json({
      success: false,
      error: "حدث خطأ أثناء معالجة طلبك"
    });
  }
});

app.post("/api/reset", (req, res) => {
  const { userId = "default" } = req.body;
  sessions.delete(userId);

  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`ORION_AI running on port ${PORT}`);
});


const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "7mb" }));

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;

app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (origin && origin !== ALLOWED_ORIGIN) {
    return res.status(403).json({ error: "Origin not allowed" });
  }

  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }

  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

app.get("/", (req, res) => {
  res.json({ status: "CLASH QUEST API is running" });
});

app.post("/send-photo", async (req, res) => {
  try {
    if (!BOT_TOKEN || !CHAT_ID) {
      return res.status(500).json({
        error: "Telegram configuration is missing"
      });
    }

    const photo = req.body.photo;

    if (
      typeof photo !== "string" ||
      !/^data:image\/(jpeg|png);base64,/.test(photo)
    ) {
      return res.status(400).json({
        error: "Invalid image"
      });
    }

    const base64 = photo.split(",")[1];
    const buffer = Buffer.from(base64, "base64");

    if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
      return res.status(413).json({
        error: "Image must be smaller than 5 MB"
      });
    }

    const form = new FormData();

    form.append("chat_id", CHAT_ID);
    form.append(
      "photo",
      new Blob([buffer], { type: "image/jpeg" }),
      "clash-quest.jpg"
    );
    form.append("caption", "New photo from CLASH QUEST");

    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`,
      {
        method: "POST",
        body: form
      }
    );

    const result = await telegramResponse.json();

    if (!telegramResponse.ok || !result.ok) {
      console.error("Telegram error:", result);

      return res.status(502).json({
        error: "Telegram could not deliver the photo"
      });
    }

    res.json({ success: true });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Internal server error"
    });
  }
});

app.listen(PORT, () => {
  console.log(`CLASH QUEST API running on port ${PORT}`);
});


const Chat = require("../models/Chat");
const Match = require("../models/Match");

const {
  broadcastChat
} = require("../services/websocket");

const {
  moderateMessage
} = require("../services/aiService");

const { createRateLimiter } = require("../utils/rateLimit");

const rateLimiter = createRateLimiter({
  limit: 5,
  windowMs: 10000
});

const checkRateLimit = (userId) => rateLimiter.check(userId);

// Send chat message
const sendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.trim().length > 500
    ) {
      return res.status(400).json({
        success: false,
        message: "Message must contain 1-500 characters"
      });
    }

    const cleanText = text.trim();

    const match = await Match.findOne({
      matchId: id
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found"
      });
    }

    if (!checkRateLimit(req.user._id)) {
      return res.status(429).json({
        success: false,
        message: "You can send only 5 messages every 10 seconds"
      });
    }

    // AI moderation
    let allowed;

    try {
      allowed = await moderateMessage(cleanText);
    } catch (error) {
      console.error("AI moderation failed:", error.message);

      return res.status(503).json({
        success: false,
        message: "Message moderation is temporarily unavailable"
      });
    }

    if (!allowed) {
      return res.status(422).json({
        success: false,
        message: "Your message was blocked by AI moderation"
      });
    }

    // Save message
    const chat = await Chat.create({
      matchId: id,
      userId: req.user._id,
      name: req.user.name,
      text: cleanText
    });

    // Broadcast message
    broadcastChat(chat);

    return res.status(201).json({
      success: true,
      message: "Chat message sent successfully",
      chat
    });

  } catch (error) {
    console.error("Chat Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to send chat message"
    });
  }
};

// Get chat history
const getChatHistory = async (req, res) => {
  try {
    const { id } = req.params;

    const match = await Match.findOne({
      matchId: id
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found"
      });
    }

    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 50, 1),
      100
    );

    const chats = await Chat.find({
      matchId: id
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("userId", "name")
      .lean();

    return res.status(200).json({
      success: true,
      count: chats.length,
      chats: chats.reverse()
    });

  } catch (error) {
    console.error("Chat History Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch chat history"
    });
  }
};

module.exports = {
  sendMessage,
  getChatHistory
};

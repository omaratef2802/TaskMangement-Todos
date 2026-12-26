const express = require("express");
const { sendDueTodoReminders } = require("../services/todoReminders");

const router = express.Router();

router.get("/todo-reminders", async (req, res, next) => {
  try {
    const secret = process.env.CRON_SECRET;
    const authorization = req.get("authorization") || "";

    if (!secret || authorization !== `Bearer ${secret}`) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    await sendDueTodoReminders();
    res.status(200).json({ message: "Todo reminder check completed" });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

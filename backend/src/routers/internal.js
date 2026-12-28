const express = require("express");
const { sendDueTodoReminders } = require("../services/todoReminders");
const { generateDueRecurringTasksInternal } = require("../services/planning");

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


router.get("/recurring-tasks", async (req, res, next) => {
  try {
    const secret = process.env.CRON_SECRET;
    const authorization = req.get("authorization") || "";

    if (!secret || authorization !== `Bearer ${secret}`) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const result = await generateDueRecurringTasksInternal();
    res.status(200).json({
      message: "Recurring task generation completed",
      data: {
        createdCount: result.createdCount,
        processedSeriesCount: result.processedSeriesCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

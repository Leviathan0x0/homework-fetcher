const express = require("express");
const { rateLimit } = require("../limits");
const { getChangelog } = require("../changelog/changelogService");

const router = express.Router();

const changelogLimiter = rateLimit({
  name: "changelog",
  windowMs: 60 * 1000,
  max: 60,
});

router.get("/changelog", changelogLimiter, async (req, res) => {
  try {
    const force = req.query.refresh === "1" || req.query.refresh === "true";
    const payload = await getChangelog({ force });
    res.setHeader(
      "Cache-Control",
      force ? "no-store" : "public, max-age=120, stale-while-revalidate=300"
    );
    return res.json(payload);
  } catch (err) {
    console.error("Changelog fetch error:", err);
    return res.status(500).json({ error: "Failed to load changelog." });
  }
});

module.exports = router;

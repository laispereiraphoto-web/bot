const express = require("express");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");

const RELAY_SECRET = process.env.RELAY_SECRET || "troque_isto_por_uma_senha_forte";

const FILE = path.join(__dirname, "payments.json");

let store = [];
if (fs.existsSync(FILE)) {
  try {
    store = JSON.parse(fs.readFileSync(FILE));
  } catch (e) {
    store = [];
  }
}

function save() {
  fs.writeFileSync(FILE, JSON.stringify(store, null, 2));
}

const app = express();
app.use(bodyParser.json());

app.get("/", (req, res) => {
  res.send("Render OK");
});

// SigiloPay webhook
app.post("/sigilopay/callback", (req, res) => {
  try {
    const body = req.body || {};

    const metadata =
      body.metadata ||
      body.transaction?.metadata ||
      {};

    const telegramUserId = Number(
      metadata.telegram_user_id ||
      metadata.user ||
      body.telegram_user_id
    );

    const planKey = metadata.planKey || metadata.plan || "30";
    const days = planKey === "7" ? 7 : planKey === "15" ? 15 : 30;

    const status = String(
      body.status ||
      body.payment_status ||
      body.transaction?.status ||
      ""
    ).toLowerCase();

    if (telegramUserId && (status.includes("ok") || status.includes("paid") || status.includes("approved"))) {
      store.push({
        telegramUserId,
        days,
        time: Date.now()
      });
      save();
    }

    res.send("OK");
  } catch (e) {
    res.send("ERR");
  }
});

// Termux puxa pagamentos
app.get("/payments/pending", (req, res) => {
  const sec = req.query.secret;
  if (sec !== RELAY_SECRET) return res.status(403).json([]);

  const data = [...store];
  store = [];
  save();

  res.json(data);
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Relay SigiloPay ativo!");
});
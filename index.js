const db = require("./db.js");
require("dotenv").config();
const express = require("express");
const mysql = require("mysql2");

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to DB
const connection = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT,
});

connection.connect((err) => {
  if (err) {
    console.error("❌ Database connection failed:", err);
  } else {
    console.log("✅ Connected to RetailPulsePOS DB!");
  }
});

// Example route
app.get("/", (req, res) => {
  res.send("RetailPulsePOS backend is running and connected to DB!");
});

app.listen(PORT, () => {
  console.log(`🚀 Server started on port ${PORT}`);
});

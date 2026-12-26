require("dotenv").config();
const express = require("express");
const { app } = require("./src/app");
const { initSocket } = require("./src/config/socket");

// Vercel detects this Express entry file. Keep app.listen so Socket.IO
// can attach to the same HTTP server while REST routes use the same app.
const server = app.listen(process.env.PORT || 3000);
initSocket(server);

module.exports = app;

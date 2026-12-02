#!/usr/bin/env node
"use strict";

const vbook = require("../../../../scripts/vbook.js");

module.exports = vbook;

if (require.main === module) {
  vbook.main().catch(function (e) {
    console.error("ERROR: " + (e && e.message ? e.message : e));
    process.exit(1);
  });
}

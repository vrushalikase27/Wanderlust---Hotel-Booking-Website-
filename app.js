// ================== ENV CONFIG ==================
require("dotenv").config();

// ================== IMPORTS ==================
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");

const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const flash = require("connect-flash");

const passport = require("passport");
const LocalStrategy = require("passport-local");

const User = require("./models/User");
const ExpressError = require("./utils/ExpressError");

// ================== ROUTES ==================
const listingsRouter = require("./routes/listing");
const reviewsRouter = require("./routes/review");
const userRouter = require("./routes/user");

// ================== APP ==================
const app = express();

// ================== DATABASE URL CHECK ==================
const dbUrl = process.env.ATLASDB_URL;

if (!dbUrl) {
  console.log("❌ ERROR: ATLASDB_URL not found in .env");
  process.exit(1);
}

// ================== CONNECT DB & START ==================
async function startServer() {
  try {
    await mongoose.connect(dbUrl);
    console.log("✅ MongoDB connected");

    // ================== SESSION STORE ==================
    const store = MongoStore.create({
      mongoUrl: process.env.ATLASDB_URL,
      crypto: {
        secret: process.env.SECRET,
      },
      touchAfter: 24 * 3600,
    });

    store.on("error", (err) => {
      console.log("❌ SESSION STORE ERROR:", err);
    });

    // ================== SESSION CONFIG ==================
    const sessionConfig = {
      store: store,
      name: "wanderlust-session",
      secret: process.env.SECRET || "mysupersecretcode",
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: false,
        expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    };

    // ================== VIEW ENGINE ==================
    app.engine("ejs", ejsMate);
    app.set("view engine", "ejs");
    app.set("views", path.join(__dirname, "views"));

    // ================== MIDDLEWARE ==================
    app.use(express.urlencoded({ extended: true }));
    app.use(express.json());
    app.use(methodOverride("_method"));
    app.use(express.static(path.join(__dirname, "public")));

    // ================== SESSION ==================
    app.use(session(sessionConfig));
    app.use(flash());

    // ================== PASSPORT ==================
    app.use(passport.initialize());
    app.use(passport.session());

    passport.use(new LocalStrategy(User.authenticate()));
    passport.serializeUser(User.serializeUser());
    passport.deserializeUser(User.deserializeUser());

    // ================== GLOBAL VARIABLES ==================
    app.use((req, res, next) => {
      res.locals.success = req.flash("success");
      res.locals.error = req.flash("error");
      res.locals.currUser = req.user || null;
      next();
    });

    // ================== ROUTES (PERFECTLY ORDERED) ==================

    // 1. Absolute root handler
    app.get("/", (req, res) => {
      res.redirect("/listings");
    });

    // 2. Specific features go BEFORE root-level routers
    app.use("/listings", listingsRouter);
    app.use("/listings/:id/reviews", reviewsRouter);

    // 3. Root-level user router goes AFTER specific resource routes
    app.use("/", userRouter);

    // ================== 404 HANDLER ==================
    app.all("*", (req, res, next) => {
      next(new ExpressError(404, "Page Not Found"));
    });
    
    // ================== ERROR HANDLER ==================
    app.use((err, req, res, next) => {
      let { statusCode = 500 } = err;
      console.log("❌ ERROR:", err);
      if (res.headersSent) {
        return next(err);
      }
      res.status(statusCode).render("error.ejs", { err });
    });

    // ================== SERVER LISTENING ==================
    const PORT = process.env.PORT || 8080;
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });

  } catch (err) {
    console.log("❌ DATABASE CONNECTION FAILED:");
    console.log(err);
  }
}

startServer();
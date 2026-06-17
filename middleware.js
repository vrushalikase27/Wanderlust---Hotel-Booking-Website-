const Listing = require("./models/listing");
const Review = require("./models/review");
const ExpressError = require("./utils/ExpressError");
const { listingSchema, reviewSchema } = require("./schema");

// ================= AUTH =================
module.exports.isLoggedIn = (req, res, next) => {
  if (!req.isAuthenticated()) {
    req.session.redirectUrl = req.originalUrl;
    req.flash("error", "You must be logged in!");
    return res.redirect("/login"); // ✅ return
  }
  next();
};

// ================= SAVE REDIRECT =================
module.exports.saveRedirectUrl = (req, res, next) => {
  if (req.session.redirectUrl) {
    res.locals.redirectUrl = req.session.redirectUrl;
  }
  next();
};

// ================= OWNER CHECK =================
module.exports.isOwner = async (req, res, next) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);

  if (
    !listing ||
    !res.locals.currUser ||
    !listing.owner.equals(res.locals.currUser._id)
  ) {
    req.flash("error", "You are not the owner of this listing");
    return res.redirect(`/listings/${id}`); // ✅ return
  }

  next();
};

// ================= LISTING VALIDATION =================
module.exports.validateListing = (req, res, next) => {
  const { error } = listingSchema.validate(req.body);

  if (error) {
    const errMsg = error.details.map(el => el.message).join(", ");
    throw new ExpressError(400, errMsg);
  }

  next();
};

// ================= REVIEW VALIDATION =================
module.exports.validateReview = (req, res, next) => {
  const { error } = reviewSchema.validate(req.body);

  if (error) {
    const errMsg = error.details.map(el => el.message).join(", ");
    throw new ExpressError(400, errMsg);
  }

  next();
};

// ================= REVIEW AUTHOR CHECK =================
module.exports.isReviewAuthor = async (req, res, next) => {
  const { id, reviewId } = req.params;

  const review = await Review.findById(reviewId);

  if (
    !review ||
    !res.locals.currUser ||   // ✅ FIX added
    !review.author.equals(res.locals.currUser._id)
  ) {
    req.flash("error", "You are not the author of this review");
    return res.redirect(`/listings/${id}`); // ✅ return
  }

  next();
};

// ==================================================
// ✅ NEW: ADMIN ROLE CHECK MIDDLEWARE
// ==================================================
module.exports.isAdmin = (req, res, next) => {
  // 1. Ensure user is logged in
  if (!req.isAuthenticated()) {
    req.flash("error", "You must be logged in first!");
    return res.redirect("/login");
  }

  // 2. Safely grab user from passport session and check role field
  const user = req.user || res.locals.currUser;

  if (!user || user.role !== "admin") {
    req.flash("error", "Permission denied. Only Admins can modify listings.");
    return res.redirect("/listings");
  }

  next();
};
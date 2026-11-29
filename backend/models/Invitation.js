const mongoose = require("mongoose");
module.exports = mongoose.model(
  "Invitation",
  new mongoose.Schema({
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    note: { type: String, maxlength: 1000, default: "" },
    pairKey: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "removed"],
      default: "pending",
    },
    removal: { reason: String, note: { type: String, maxlength: 1000 }, removedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, removedAt: Date },
    createdAt: { type: Date, default: Date.now },
  }),
);

module.exports.schema.index({ senderId: 1, status: 1, createdAt: -1 });
module.exports.schema.index({ receiverId: 1, status: 1, createdAt: -1 });
module.exports.schema.index({ senderId: 1, createdAt: -1 });
module.exports.schema.index({ receiverId: 1, createdAt: -1 });

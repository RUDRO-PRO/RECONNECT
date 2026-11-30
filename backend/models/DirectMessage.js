const mongoose = require("mongoose");
const schema = new mongoose.Schema({conversationKey: { type: String, required: true }, senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, recipientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, text: { type: String, required: true, maxlength: 5000 }, read: { type: Boolean, default: false }, createdAt: { type: Date, default: Date.now } });
schema.add({ replyTo: { messageId: mongoose.Schema.Types.ObjectId, author: { type: String, maxlength: 100 }, text: { type: String, maxlength: 500 } } });
schema.index({ conversationKey: 1, createdAt: -1 });
schema.index({ senderId: 1, recipientId: 1, createdAt: 1 });
schema.add({ clientMessageId: { type: String, maxlength: 100 } });
module.exports = mongoose.model("DirectMessage", schema);

module.exports.schema.index({ conversationKey: 1, createdAt: -1, _id: -1 });
module.exports.schema.index({ recipientId: 1, read: 1, senderId: 1, createdAt: -1 });

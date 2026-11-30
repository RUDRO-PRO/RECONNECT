const { page, messagePage } = require("../utils/pagination");
const mongoose = require("mongoose");
const Community = require("../models/Community");
const CommunityMessage = require("../models/CommunityMessage");
const DirectMessage = require("../models/DirectMessage");
const Invitation = require("../models/Invitation");
const Notification = require("../models/Notification");
const Profile = require("../models/Profile");
const User = require("../models/User");
const Team = require("../models/Team");
const { text, bad } = require("../validation");
const route = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };
const id = value => { if (!/^[a-f\d]{24}$/i.test(value || "")) bad("Invalid ID."); return value.toLowerCase(); };
const pair = (a, b) => [String(a), String(b)].sort().join(":");
async function connected(a, b) {
  if (!await Invitation.exists({ pairKey: pair(a, b), status: "accepted" })) fail(403, "Connect with this builder before messaging or inviting them to a team.");
}
async function room(req) {
  const c = await Community.findById(id(req.params.id)).lean();
  if (!c) fail(404, "Community not found.");
  if (!c.members.some(m => String(m) === String(req.user._id))) fail(403, "Join this community to enter the room.");
  return c;
}
async function connections(userId) {
  const accepted = await Invitation.find({ status: "accepted", $or: [{ senderId: userId }, { receiverId: userId }] }).select("senderId receiverId").limit(300).lean();
  const ids = accepted.map(i => String(i.senderId) === String(userId) ? i.receiverId : i.senderId);
  const [users, profiles] = await Promise.all([User.find({ _id: { $in: ids } }).select("name email thumbnail").lean(), Profile.find({ userId: { $in: ids } }).select("userId headline roleTag skills").lean()]);
  return users.map(u => { const p = profiles.find(p => String(p.userId) === String(u._id)); return { id: String(u._id), name: u.name, email: u.email, avatar: u.thumbnail || "", profileId: p ? String(p._id) : null, headline: p?.headline || p?.roleTag || "", skills: p?.skills || [] }; });
}
async function conversations(userId, people) {
  if (!people.length) return [];
  const keys = people.map(p => pair(userId, p.id));
  const [latest, unread] = await Promise.all([
    DirectMessage.aggregate([{ $match: { conversationKey: { $in: keys } } }, { $sort: { conversationKey: 1, createdAt: -1, _id: -1 } }, { $group: { _id: '$conversationKey', text: { $first: '$text' }, createdAt: { $first: '$createdAt' } } }]),
    DirectMessage.aggregate([{ $match: { recipientId: userId, read: false } }, { $group: { _id: '$senderId', count: { $sum: 1 } } }]),
  ]);
  const last = new Map(latest.map(m => [m._id, m])), counts = new Map(unread.map(m => [String(m._id), m.count]));
  return people.map(p => { const message = last.get(pair(userId, p.id)); return { ...p, latestMessage: message?.text?.slice(0, 160) || '', updatedAt: message?.createdAt, unread: counts.get(p.id) || 0 }; }).sort((a, b) => (+new Date(b.updatedAt || 0)) - (+new Date(a.updatedAt || 0)) || a.id.localeCompare(b.id));
}
function installSocial(app, auth, options = {}) {
  require("./teamWorkspace").installTeamWorkspace(app, auth, options);
  app.use(["/api/messages", "/api/connections"], auth);
  app.delete('/api/connections/:otherUserId', route(async (req, res) => {
    const other = id(req.params.otherUserId);
    if (!['No longer collaborating', 'Not a good fit', 'Unwanted contact', 'Other'].includes(req.body.reason)) bad('Choose a valid removal reason.');
    const note = text(req.body.note, 'Removal note', 1000);
    const result = await Invitation.updateOne({ pairKey: pair(req.user._id, other), status: 'accepted' }, { $set: {
      status: 'removed', removal: { reason: req.body.reason, note, removedBy: req.user._id, removedAt: new Date() }
    } }, { runValidators: true });
    if (!result.matchedCount) fail(404, 'Connection not found.');
    res.json({ success: true });
  }));
  app.get("/api/connections", route(async (req, res) => res.json(await connections(req.user._id))));
  app.get(['/api/messages', '/api/messages/conversations'], route(async (req, res) => {
    const people = await connections(req.user._id), pagination = page(req.query);
    const result = await conversations(req.user._id, people);
    res.json(result.slice(pagination.skip, pagination.skip + pagination.limit));
  }));
  app.get('/api/social/sync', auth, route(async (req, res) => {
    const userId = req.user._id;
    const [people, notifications, invitations, unreadNotifications, pending] = await Promise.all([
      connections(userId),
      Notification.find({ recipientId: userId }).sort({ createdAt: -1, _id: -1 }).limit(30).populate('senderId', 'name').populate('invitationId', 'status').lean(),
      Invitation.find({ $or: [{ senderId: userId }, { receiverId: userId }] }).select('senderId receiverId status').limit(600).lean(),
      Notification.countDocuments({ recipientId: userId, read: false }),
      Invitation.find({ receiverId: userId, status: 'pending' }).select('_id').lean(),
    ]);
    const [threads, unreadNonPendingNotifications] = await Promise.all([
      conversations(userId, people),
      Notification.countDocuments({ recipientId: userId, read: false, $or: [{ type: { $ne: 'invitation' } }, { invitationId: { $nin: pending.map(i => i._id) } }] }),
    ]);
    res.json({ notifications, invitations, connections: people, conversations: threads.slice(0, 30), unreadNotifications, pendingIncomingInvitations: pending.length, unreadNonPendingNotifications, unreadMessages: threads.reduce((sum, p) => sum + p.unread, 0) });
  }));
  app.get("/api/messages/:otherUserId", route(async (req, res) => {
    const other = id(req.params.otherUserId); await connected(req.user._id, other);
    const query = { conversationKey: pair(req.user._id, other) };
    const pagination = messagePage(req.query);
    Object.assign(query, pagination.filter);
    const messages = await DirectMessage.find(query).sort(pagination.sort).skip(pagination.skip).limit(pagination.limit).lean();
    if (pagination.reverse) messages.reverse();
    const unread = messages.filter(m => String(m.recipientId) === String(req.user._id) && !m.read);
    if (unread.length) await DirectMessage.updateMany({ _id: { $in: unread.map(m => m._id) }, recipientId: req.user._id, read: false }, { $set: { read: true } });
    res.set("Cache-Control", "no-store").json(messages);
  }));
  app.post(["/api/messages", "/api/messages/:otherUserId"], route(async (req, res) => {
    // Both APIs use User IDs, never public Profile IDs.
    const other = id(req.params.otherUserId || req.body.recipientId); await connected(req.user._id, other);
    const replyTo = await require('../utils/messageReply').resolveReply(DirectMessage, req.body.replyToId, { conversationKey: pair(req.user._id, other) });
    res.status(201).json(await DirectMessage.create({ replyTo, conversationKey: pair(req.user._id, other), senderId: req.user._id, recipientId: other, text: text(req.body.text, "Message", 5000, true), clientMessageId: text(req.body.clientMessageId, "Client message ID", 100) || undefined }));
  }));
  app.get("/api/communities/:id", auth, route(async (req, res) => {
    const c = await room(req);
    const result = await Community.populate(c, [{ path: "creatorId", select: "name thumbnail", options: { lean: true } }, { path: "members", select: "name thumbnail", options: { lean: true } }]);
    const profiles = await Profile.find({ userId: { $in: result.members.map(m => m._id) } }).select("userId headline roleTag").lean();
    result.members = result.members.map(m => ({ ...m, avatar: m.thumbnail || "", roleTag: profiles.find(p => String(p.userId) === String(m._id))?.headline || "" }));
    res.set("Cache-Control", "no-store").json(result);
  }));
  app.get("/api/communities/:id/messages", auth, route(async (req, res) => {
    await room(req);
    const pagination = messagePage(req.query);
    const messages = await CommunityMessage.find({ communityId: req.params.id, ...pagination.filter }).sort(pagination.sort).skip(pagination.skip).limit(pagination.limit).populate("senderId", "name").lean();
    res.set("Cache-Control", "no-store").json(pagination.reverse ? messages.reverse() : messages);
  }));
  app.post("/api/communities/:id/messages", auth, route(async (req, res) => {
    await room(req);
    const message = text(req.body.text, "Message", 5000);
    const imageUrl = text(req.body.imageUrl, "Image", 120000);
    if (imageUrl && !/^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(imageUrl)) bad("Attach a compressed JPEG or WebP image.");
    if (!message && !imageUrl) bad("Write a message or attach an image.");
    const replyTo = await require('../utils/messageReply').resolveReply(CommunityMessage, req.body.replyToId, { communityId: req.params.id });
    const saved = await CommunityMessage.create({ replyTo, communityId: req.params.id, senderId: req.user._id, text: message, imageUrl });
    await saved.populate("senderId", "name");
    res.status(201).json(saved);
  }));
  app.post("/api/communities/:id/add-member", auth, route(async (req, res) => {
    await room(req); const memberId = id(req.body.userId);
    if (!await User.exists({ _id: memberId })) fail(404, "Builder not found.");
    await Community.updateOne({ _id: req.params.id, members: req.user._id }, { $addToSet: { members: memberId } });
    res.json({ success: true });
  }));
  app.delete("/api/communities/:id/members/:memberId", auth, route(async (req, res) => {
    const c = await room(req); const memberId = id(req.params.memberId);
    if (String(c.creatorId) !== String(req.user._id)) fail(403, "Only the community admin can remove members.");
    if (memberId === String(c.creatorId)) bad("The community admin cannot be removed.");
    await Community.updateOne({ _id: c._id }, { $pull: { members: memberId } });
    res.json({ success: true });
  }));

  app.get("/api/team-requests", auth, route(async (req, res) => {
    res.set("Cache-Control", "no-store").json(await Notification.find({ senderId: req.user._id, type: "team_join_request" }).select("teamId status").limit(300).lean());
  }));
  app.get("/api/teams/:id/roster", route(async (req, res) => {
    const t = await Team.findById(id(req.params.id)).lean();
    if (!t) fail(404, "Team not found.");
    const creatorId = String(t.creatorId || t.ownerId);
    const members = [...(t.members || [])];
    if (!members.some(m => String(m.userId) === creatorId)) members.unshift({ userId: creatorId, role: "Lead" });
    const [users, profiles] = await Promise.all([User.find({ _id: { $in: members.map(m => m.userId) } }).select("name thumbnail").lean(), Profile.find({ userId: { $in: members.map(m => m.userId) } }).select("userId headline").lean()]);
    res.json({ name: t.name, members: members.flatMap(m => {
      const u = users.find(u => String(u._id) === String(m.userId));
      const p = profiles.find(p => String(p.userId) === String(m.userId));
      return u ? [{ id: u._id, name: u.name, avatar: u.thumbnail || "", role: m.role || "Member", headline: p?.headline || "", profileId: p?._id, lead: String(u._id) === creatorId }] : [];
    }) });
  }));
  app.post("/api/teams/:teamId/request-join", auth, route(async (req, res) => {
    const t = await Team.findById(id(req.params.teamId));
    if (!t) fail(404, "Team not found.");
    if (t.status !== "open" || t.openSlots < 1) fail(409, "This team is not accepting new members.");
    if (String(t.creatorId || t.ownerId) === String(req.user._id) || t.members.some(m => String(m.userId) === String(req.user._id))) bad("You are already on this team.");
    if (!await Profile.exists({ userId: req.user._id })) bad("Publish your builder profile before requesting to join.");
    const notice = await Notification.findOneAndUpdate({ teamId: t._id, senderId: req.user._id, recipientId: t.creatorId || t.ownerId, type: "team_join_request" }, { $setOnInsert: { status: "pending", message: `${req.user.name} would like to join ${t.name}.` } }, { upsert: true, returnDocument: "after", runValidators: true });
    res.json({ teamId: t._id, status: notice.status });
  }));
  app.post("/api/notifications/:id/respond", auth, route(async (req, res, next) => {
    id(req.params.id);
    const existing = await Notification.findOne({ _id: req.params.id, recipientId: req.user._id, type: "team_join_request" });
    if (!existing) return next();
    if (!["accept", "decline"].includes(req.body.action)) bad("Choose accept or decline.");
    await mongoose.connection.transaction(async session => {
      const n = await Notification.findById(existing._id).session(session);
      const t = await Team.findById(n.teamId).session(session);
      if (!t) fail(404, "Team not found.");
      if (String(t.creatorId || t.ownerId) !== String(req.user._id)) fail(403, "Only the team lead can respond.");
      if (n.status !== "pending") return;
      const accepted = req.body.action === "accept";
      if (accepted && !t.members.some(m => String(m.userId) === String(n.senderId))) {
        if (t.status !== "open" || t.openSlots < 1) fail(409, "This team is no longer accepting members.");
        if (!await User.exists({ _id: n.senderId }).session(session)) fail(404, "Builder no longer available.");
        t.members.push({ userId: n.senderId, role: "Member" }); t.openSlots -= 1;
        if (!t.openSlots) t.status = "closed";
        await t.save({ session });
      }
      n.status = accepted ? "accepted" : "declined"; n.read = true; await n.save({ session });
      await Notification.create([{ teamId: t._id, senderId: req.user._id, recipientId: n.senderId, type: "team_join_result", status: n.status, message: accepted ? `You're now part of ${t.name}. Welcome to the team!` : `${t.name} couldn't accept your request this time.` }], { session });
    });
    res.json({ success: true });
  }));
  app.get("/api/teams/:id/invites", auth, route(async (req, res) => {
    const t = await Team.findById(id(req.params.id));
    if (!t || String(t.creatorId || t.ownerId) !== String(req.user._id)) fail(403, "Only the team creator can invite connections.");
    res.json(await Notification.find({ teamId: t._id, type: "team_invite" }).select("recipientId status").lean());
  }));
  app.post("/api/teams/:id/invite", auth, route(async (req, res) => {
    const t = await Team.findById(id(req.params.id));
    if (!t || String(t.creatorId || t.ownerId) !== String(req.user._id)) fail(403, "Only the team creator can invite connections.");
    if (t.status !== "open") bad("This team is closed.");
    const receiver = id(req.body.userId); await connected(req.user._id, receiver);
    if (t.members.some(m => String(m.userId) === receiver)) bad("This builder is already a team member.");
    const notice = await Notification.findOneAndUpdate({ teamId: t._id, recipientId: receiver, type: "team_invite" }, { $setOnInsert: { senderId: req.user._id, type: "team_invite", status: "pending", message: `${req.user.name} invited you to join ${t.name}.` } }, { upsert: true, returnDocument: "after", runValidators: true });
    res.json(notice);
  }));
  app.post("/api/team-invitations/:id/respond", auth, route(async (req, res) => {
    id(req.params.id);
    if (!["accept", "decline"].includes(req.body.action)) bad("Choose accept or decline.");
    await mongoose.connection.transaction(async session => {
      const n = await Notification.findOne({ _id: req.params.id, recipientId: req.user._id, type: "team_invite" }).session(session);
      if (!n) fail(404, "Invitation not found.");
      if (n.status !== "pending") return;
      if (req.body.action === "accept") {
        const t = await Team.findById(n.teamId).session(session);
        if (!t || t.status !== "open") fail(409, "This team is no longer accepting members.");
        if (!t.members.some(m => String(m.userId) === String(req.user._id))) {
          if (t.openSlots < 1) fail(409, "This team is full.");
          t.members.push({ userId: req.user._id, role: "Member" }); t.openSlots -= 1;
          if (!t.openSlots) t.status = "closed";
          await t.save({ session });
        }
      }
      n.status = req.body.action === "accept" ? "accepted" : "declined"; n.read = true; await n.save({ session });
    });
    res.json({ success: true });
  }));
}
module.exports = { installSocial };

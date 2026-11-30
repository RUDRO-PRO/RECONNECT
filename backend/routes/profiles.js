const { withScores, memberIds } = require('../utils/squadBalance');
const { page } = require("../utils/pagination");
const { publicCache, cacheHeader } = require("../utils/readCache");
const { words } = require("../utils/searchFields");
const { avatarRef } = require("../utils/avatarRef");
const Profile = require("../models/Profile");
const Team = require("../models/Team");
const User = require("../models/User");
// Preserve card, editor and membership fields; workspace assets stay on detail routes.
const teamListFields = 'ownerId creatorId name event description domains skillsNeeded openSlots eventUrl eventDate status hackathonName neededRoles techStack members inviteCode projectState progressPercent currentSprintGoal createdAt updatedAt';
const {
  profileInput,
  normalizeProfile,
  teamInput,
  text,
  bad,
} = require("../validation");
const route = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
const validId = (id) => typeof id === "string" && /^[a-f\d]{24}$/i.test(id);
const fail = (status, message) => {
  const e = new Error(message);
  e.status = status;
  throw e;
};
const regex = (value) =>
  new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
function installProfiles(app, auth) {
  app.get('/api/teams/:id/recommendations', auth, route(async (req, res) => {
    if (!validId(req.params.id)) bad('Invalid team ID.');
    const team = await Team.findById(req.params.id).select(teamListFields).lean();
    if (!team || (team.status !== 'open' && !memberIds(team).includes(String(req.user._id)))) fail(404, 'Team not found.');
    const fields = 'userId fullName headline college skills hackathonAvailability githubUrl linkedinUrl leetcodeUrl proofVerification';
    const [members, candidates] = await Promise.all([
      Profile.find({ userId: { $in: memberIds(team) } }).select(fields).lean(),
      Profile.find({ userId: { $nin: memberIds(team) }, 'hackathonAvailability.available': true }).sort({ createdAt: -1 }).limit(100).select(fields).lean(),
    ]);
    res.json({ recommendations: team.openSlots > 0 ? require('../utils/squadBalance').recommend(team, members, candidates)
      .map(r => ({ ...r, profile: normalizeProfile(r.profile) })) : [],
      note: team.openSlots > 0 ? 'Projected heuristic for adding one builder, using stated skills and current public evidence. Availability is self-reported; membership is unchanged.' : 'No open slots. Update the team listing before adding builders.' });
  }));
  app.get('/api/avatars/:id', route(async (req, res) => {
    if (!validId(req.params.id)) bad('Invalid avatar ID.');
    const user = await Profile.findOne({ userId: req.params.id }).select('avatar').lean();
    const match = user?.avatar?.match(/^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) return res.status(404).end();
    res.set('Cache-Control', 'public, max-age=300, s-maxage=86400').type(`image/${match[1]}`).send(Buffer.from(match[2], 'base64'));
  }));
  app.get(
    "/api/projects",
    route(async (req, res) => {
      const pagination = page(req.query);
      const projects = await Profile.aggregate([
        { $sort: { updatedAt: -1, _id: -1 } }, { $unwind: { path: '$projects', includeArrayIndex: 'projectIndex' } },
        { $skip: pagination.skip }, { $limit: pagination.limit + (req.query.pagination === 'true' ? 1 : 0) },
        { $project: { _id: 0, project: '$projects', builder: { userId: '$userId', profileId: '$_id', fullName: '$fullName' }, id: { $concat: [{ $toString: '$_id' }, ':', { $toString: '$projectIndex' }] } } },
      ]);
      const items = projects.slice(0, pagination.limit).map(p => ({ ...p.project, builder: p.builder, id: p.id }));
      cacheHeader(req, res).json(req.query.pagination === 'true'
        ? { items, hasNext: projects.length > pagination.limit } : items);
    }),
  );
  app.post('/api/projects', auth, route(async (req, res) => {
    const project = require('../validation').projectInput(req.body);
    const profile = await Profile.findOneAndUpdate(
      { userId: req.user._id, 'projects.19': { $exists: false } },
      { $setOnInsert: { fullName: req.user.name, ...require('../utils/searchFields').searchFields({ fullName: req.user.name }) }, $push: { projects: { $each: [project], $position: 0 } } },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    res.status(201).json(normalizeProfile(profile));
  }));
  app.get(
    "/api/colleges",
    route(async (req, res) => {
      res.json(
        await Profile.aggregate([
          { $match: { "college.institution": { $type: "string", $ne: "" } } },
          { $group: { _id: "$college.institution", builders: { $sum: 1 } } },
          { $sort: { builders: -1, _id: 1 } },
          { $skip: page(req.query).skip }, { $limit: page(req.query).limit },
        ]),
      );
    }),
  );
  app.get(
    "/api/mentors",
    route(async (req, res) =>
      res.json(
        (
          await Profile.find({ mentorshipAvailable: true })
            .sort({ updatedAt: -1 }).skip(page(req.query).skip).limit(page(req.query).limit).select("-projects -about")
            .lean()
        ).map(p => ({ ...normalizeProfile(p), avatar: avatarRef(p.userId, p.avatar) })),
      ),
    ),
  );
  app.get(
    "/api/teams/saved",
    auth,
    route(async (req, res) => {
      const user = await User.findById(req.user._id)
        .select("savedTeams")
        .lean();
      const teams = await Team.find({ _id: { $in: user.savedTeams || [] } })
        .select(teamListFields)
        .sort({ createdAt: -1 }).limit(300)
        .lean();
      res.json(await withScores(teams));
    }),
  );
  app.post(
    "/api/teams/:id/save",
    auth,
    route(async (req, res) => {
      if (!validId(req.params.id)) bad("Invalid team ID.");
      if (!(await Team.exists({ _id: req.params.id })))
        fail(404, "Team not found.");
      await User.updateOne(
        { _id: req.user._id },
        { $addToSet: { savedTeams: req.params.id } },
      );
      res.json({ success: true });
    }),
  );
  app.delete(
    "/api/teams/:id/save",
    auth,
    route(async (req, res) => {
      if (!validId(req.params.id)) bad("Invalid team ID.");
      await User.updateOne(
        { _id: req.user._id },
        { $pull: { savedTeams: req.params.id } },
      );
      res.json({ success: true });
    }),
  );
  app.get(
    "/api/profiles",
    route(async (req, res) => {
      const search = text(req.query.search, "Search", 100),
        skill = text(req.query.skill, "Skill filter", 50),
        college = text(req.query.college, "College filter", 150);
      const conditions = [];
      if (search) { const tokens = words(search); if (tokens.length) conditions.push({ searchTokens: { $all: tokens.slice(0, 10) } }); }
      if (skill) conditions.push({ skillKeys: skill.toLowerCase() });
      if (college) conditions.push({ collegeKey: new RegExp("^" + college.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
      if (req.query.available !== undefined) {
        if (!["true", "false"].includes(req.query.available))
          bad("Availability filter must be true or false.");
        const available = req.query.available === "true";
        conditions.push({
          $or: [
            { "hackathonAvailability.available": available },
            {
              hackathonAvailability: { $exists: false },
              availabilityStatus: available
                ? Profile.availability[0]
                : { $ne: Profile.availability[0] },
            },
          ],
        });
      }
      const pagination = page(req.query);
      const filter = conditions.length ? { $and: conditions } : {};
      const key = JSON.stringify(['profiles', search.toLowerCase(), skill.toLowerCase(), college.toLowerCase(), req.query.available, pagination]);
      const profiles = await publicCache.get(key, async () => (
        await Profile.collection.find(filter, { projection: { projects: 0, about: 0, searchTokens: 0, skillKeys: 0, termKeys: 0, collegeKey: 0, passwordHash: 0, resetOtpHash: 0, verificationOtpHash: 0 } })
          .sort({ createdAt: -1, _id: -1 }).skip(pagination.skip).limit(pagination.limit).toArray()
      ).map(p => ({ ...normalizeProfile(p), avatar: avatarRef(p.userId, p.avatar) })));
      cacheHeader(req, res).json(profiles);
    }),
  );
  app.get(
    "/api/profiles/me",
    auth,
    route(async (req, res) =>
      res.json(
        normalizeProfile(
          await Profile.findOne({ userId: req.user._id }).lean(),
        ),
      ),
    ),
  );
  app.get(
    "/api/profiles/:id",
    route(async (req, res) => {
      if (!validId(req.params.id)) bad("Invalid profile ID.");
      const profile = await Profile.findById(req.params.id).lean();
      if (!profile) fail(404, "This builder profile is no longer available.");
      res.set("Cache-Control", "no-store").json(normalizeProfile(profile));
    }),
  );
  app.post(
    "/api/profiles",
    auth,
    route(async (req, res) => {
      const profile = await Profile.findOneAndUpdate(
        { userId: req.user._id },
        { $set: profileInput(req.body) },
        { upsert: true, returnDocument: "after", runValidators: true },
      ).lean();
      await User.updateOne({ _id: req.user._id }, { $set: { name: profile.fullName, avatar: profile.avatar, thumbnail: avatarRef(req.user._id, profile.avatar) } });
      res.json(normalizeProfile(profile));
    }),
  );
  app.put(
    "/api/profiles/:id",
    auth,
    route(async (req, res) => {
      if (!validId(req.params.id)) bad("Invalid profile ID.");
      const profile = await Profile.findOneAndUpdate(
        { _id: req.params.id, userId: req.user._id },
        { $set: profileInput(req.body) },
        { returnDocument: "after", runValidators: true },
      ).lean();
      if (!profile) fail(404, "Owned profile not found.");
      await User.updateOne({ _id: req.user._id }, { $set: { name: profile.fullName, avatar: profile.avatar, thumbnail: avatarRef(req.user._id, profile.avatar) } });
      res.json(normalizeProfile(profile));
    }),
  );
  app.delete(
    "/api/profiles/:id",
    auth,
    route(async (req, res) => {
      if (!validId(req.params.id)) bad("Invalid profile ID.");
      // Closing owned recruitment listings and removing the public profile are one operation.
      await Profile.db.transaction(async (session) => {
        const profile = await Profile.findOneAndDelete(
          { _id: req.params.id, userId: req.user._id },
          { session },
        );
        if (!profile) fail(404, "Owned profile not found.");
        await Team.updateMany(
          { ownerId: req.user._id },
          { $set: { status: "closed" } },
          { session },
        );
      });
      res.json({ success: true });
    }),
  );
  app.get(
    "/api/teams",
    route(async (req, res) => {
      const search = text(req.query.search, "Team search", 100);
      const query = { status: "open" };
      if (search)
        query.$or = ["name", "event", "domains", "skillsNeeded"].map(
          (field) => ({ [field]: regex(search) }),
        );
      const pagination = page(req.query);
      const result = await publicCache.get(JSON.stringify(['teams', search.toLowerCase(), pagination]), async () => {
        const teams = await Team.find(query).select(teamListFields).sort({ createdAt: -1, _id: -1 }).skip(pagination.skip).limit(pagination.limit).lean();
        if (!teams.length) return [];
        // One batch supplies both owner names and the unchanged Squad Balancer.
        const profiles = await Profile.find({ userId: { $in: [...new Set(teams.flatMap(memberIds))] } })
          .select('userId fullName skills githubUrl linkedinUrl leetcodeUrl proofVerification').lean();
        const owners = new Map(profiles.map(p => [String(p.userId), p]));
        return withScores(teams.flatMap(t => {
          const owner = owners.get(String(t.ownerId));
          return owner ? [{ ...t, owner: { profileId: owner._id, fullName: owner.fullName } }] : [];
        }), profiles);
      });
      cacheHeader(req, res).json(result);
    }),
  );
  app.get(
    ["/api/teams/me", "/api/teams/mine"],
    auth,
    route(async (req, res) =>
      res.json(
        await withScores(await Team.find({ $or: [{ ownerId: req.user._id }, { creatorId: req.user._id }, { "members.userId": req.user._id }] })
          .select(teamListFields)
          .sort({ createdAt: -1 }).limit(300)
          .lean()),
      ),
    ),
  );
  app.post(
    "/api/teams",
    auth,
    route(async (req, res) => {
      if (!(await Profile.exists({ userId: req.user._id })))
        bad("Publish your builder profile before creating a team.");
      res
        .status(201)
        .json(
          await Team.create({ ...teamInput(req.body), ownerId: req.user._id, creatorId: req.user._id, members: [{ userId: req.user._id, role: "Creator" }] }),
        );
    }),
  );
  app.put(
    "/api/teams/:id",
    auth,
    route(async (req, res) => {
      if (!validId(req.params.id)) bad("Invalid team ID.");
      if (!(await Team.exists({ _id: req.params.id, ownerId: req.user._id })))
        fail(404, "Owned team not found.");
      if (!(await Profile.exists({ userId: req.user._id })))
        bad("Publish your profile before reopening a team.");
      const team = await Team.findOneAndUpdate(
        { _id: req.params.id, ownerId: req.user._id },
        { $set: teamInput(req.body) },
        { returnDocument: "after", runValidators: true },
      );
      if (!team) fail(404, "Owned team not found.");
      res.json(team);
    }),
  );
  app.delete(
    "/api/teams/:id",
    auth,
    route(async (req, res) => {
      if (!validId(req.params.id)) bad("Invalid team ID.");
      await Team.db.transaction(async session => {
        const team = await Team.findOneAndDelete({ _id: req.params.id, ownerId: req.user._id }, { session });
        if (!team) fail(404, "Owned team not found.");
        await require('../models/TeamMessage').deleteMany({ teamId: team._id }, { session });
        await require('../models/Notification').deleteMany({ teamId: team._id }, { session });
        await User.updateMany({ savedTeams: team._id }, { $pull: { savedTeams: team._id } }, { session });
      });
      res.json({ success: true });
    }),
  );
}
module.exports = { installProfiles };

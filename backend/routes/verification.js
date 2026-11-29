const Profile = require('../models/Profile');
const { collect, assess, inputHash } = require('../utils/proofOfWork');
function installVerification(app, auth, options = {}) {
  const limit = require('express-rate-limit').rateLimit({ windowMs: 10 * 60000, limit: 3, keyGenerator: req => String(req.user._id), message: { message: 'Verification limit reached. Try again in 10 minutes.' } });
  app.post('/api/verification/proof-of-work', auth, limit, async (req, res, next) => {
    try {
      const profile = await Profile.findOne({ userId: req.user._id }).lean();
      if (!profile) return res.status(400).json({ message: 'Publish your profile before verifying.' });
      const evidence = await collect(profile, { fetch: options.proofFetch, githubToken: options.githubToken });
      const assessment = await assess(profile, evidence, { providers: options.matchProviders, aiFetch: options.aiFetch });
      const proofVerification = { ...assessment, evidence, inputHash: inputHash(profile), checkedAt: new Date(), ownership: 'Linked account ownership is not confirmed.' };
      const result = await Profile.updateOne({ _id: profile._id, updatedAt: profile.updatedAt }, { $set: { proofVerification } });
      if (!result.matchedCount) return res.status(409).json({ message: 'Your profile changed during verification. Please retry.' });
      res.json(proofVerification);
    } catch (error) {
      if (error.retryAfter) return res.set('Retry-After', String(error.retryAfter)).status(429).json({ message: error.message, retryAfter: error.retryAfter });
      next(error);
    }
  });
}
module.exports = { installVerification };

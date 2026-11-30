const Profile = require('../models/Profile');
const { currentProof } = require('./proofOfWork');
const categories = [
  ['Frontend', /frontend|front-end|full.stack|react|vue|angular|svelte|css|html|ui\b|ux\b/i],
  ['Backend / AI', /backend|back-end|full.stack|node|python|django|fastapi|express|java\b|golang|\bgo\b|machine learning|\bai\b|pytorch|tensorflow/i],
  ['Product / Pitch / Infra', /product|pitch|design|devops|systems|infra|docker|kubernetes|aws|cloud|research/i],
];
function memberIds(team) { return [...new Set([team.ownerId, team.creatorId, ...(team.members || []).map(m => m.userId)].filter(Boolean).map(String))]; }
function calculate(team, profiles) {
  const members = memberIds(team).map(id => {
    const p = profiles.find(p => String(p.userId) === id), proof = currentProof(p);
    const skills = new Set((p?.skills || []).map(s => (typeof s === 'string' ? s : s.name).trim().toLowerCase()).filter(Boolean));
    const roles = [team.members?.find(m => String(m.userId) === id)?.role || '', proof?.verified ? proof.role : '', ...skills].join(' ');
    return { skills, verified: !!proof?.verified, categories: categories.map(([, re], i) => re.test(roles) ? i : -1).filter(i => i >= 0) };
  });
  // Each builder fills at most one coverage slot: a solo full-stack claim cannot fill a squad.
  let covered = [];
  function assign(i, used, slots) {
    if (slots.length > covered.length) covered = [...slots];
    if (i === 3) return;
    assign(i + 1, used, slots);
    members.forEach((m, index) => { if (!used.has(index) && m.categories.includes(i)) assign(i + 1, new Set([...used, index]), [...slots, i]); });
  }
  assign(0, new Set(), []);
  let diversity = 0, pairs = 0;
  for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) {
    const a = members[i].skills, b = members[j].skills;
    if (a.size && b.size) { pairs++; diversity += 1 - [...a].filter(s => b.has(s)).length / new Set([...a, ...b]).size; }
  }
  const coverage = covered.length * 20, complementarySkills = pairs ? Math.round(20 * diversity / pairs) : 0;
  const proofSignals = members.length ? Math.round(20 * members.filter(m => m.verified).length / members.length) : 0;
  const missing = categories.filter((_, i) => !covered.includes(i)).map(([name]) => name);
  return { score: coverage + complementarySkills + proofSignals, breakdown: { coverage, complementarySkills, proofSignals }, memberCount: members.length,
    suggestion: missing.length ? `Add distinct builders for ${missing.join(' and ')}.` : proofSignals < 20 ? 'Role coverage is balanced. Verify more members’ public work.' : 'Balanced role coverage and public evidence. Review the team’s project fit.',
    basis: 'Coverage 60 + complementary stated skills 20 + current evidence-backed roles 20. A heuristic, not a performance guarantee.' };
}
async function withScores(teams, suppliedProfiles) {
  if (!teams.length) return [];
  const profiles = suppliedProfiles ?? await Profile.find({ userId: { $in: [...new Set(teams.flatMap(memberIds))] } }).select('userId skills githubUrl linkedinUrl leetcodeUrl proofVerification').lean();
  return teams.map(t => ({ ...t, squadBalance: calculate(t, profiles) }));
}
module.exports = { calculate, withScores, memberIds };

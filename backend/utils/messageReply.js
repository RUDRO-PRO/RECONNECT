const { bad } = require('../validation');
async function resolveReply(Model, id, scope) {
  if (id === undefined || id === null || id === '') return undefined;
  if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id)) bad('Invalid reply target.');
  const message = await Model.findOne({ ...scope, _id: id }).select('text').lean();
  if (!message) bad('Reply target is not in this conversation.');
  return { messageId: message._id, text: (message.text || 'Attachment').slice(0, 500) };
}
module.exports = { resolveReply };

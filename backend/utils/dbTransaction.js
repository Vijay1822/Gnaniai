const mongoose = require('mongoose');

let cachedSupportsTransactions = null;

async function supportsTransactions() {
  if (cachedSupportsTransactions !== null) {
    return cachedSupportsTransactions;
  }

  if (mongoose.connection?.readyState !== 1 || !mongoose.connection?.db) {
    return false;
  }

  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    cachedSupportsTransactions = Boolean(
      hello.setName || hello.msg === 'isdbgrid'
    );
  } catch (err) {
    cachedSupportsTransactions = false;
  }

  return cachedSupportsTransactions;
}

async function runInTransaction(workFn) {
  const canUseTx = await supportsTransactions();

  if (!canUseTx) {
    return workFn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = {
  supportsTransactions,
  runInTransaction,
};

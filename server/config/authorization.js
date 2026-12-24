const MASTER_ADMIN_EMAIL = (
  process.env.MASTER_ADMIN_EMAIL || 'meegadavamsi76@gmail.com'
)
  .trim()
  .toLowerCase();

const isMasterAdmin = (user) =>
  user?.email?.toLowerCase() === MASTER_ADMIN_EMAIL;

module.exports = { MASTER_ADMIN_EMAIL, isMasterAdmin };

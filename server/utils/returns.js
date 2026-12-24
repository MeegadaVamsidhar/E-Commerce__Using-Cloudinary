const RETURN_WINDOW_DAYS = 7;

function isWithinReturnWindow(deliveredAt, now = new Date()) {
  if (!deliveredAt) return false;
  const deliveredTime = new Date(deliveredAt).getTime();
  const currentTime = new Date(now).getTime();
  if (!Number.isFinite(deliveredTime) || !Number.isFinite(currentTime))
    return false;
  return (
    currentTime >= deliveredTime &&
    currentTime <= deliveredTime + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );
}

module.exports = { RETURN_WINDOW_DAYS, isWithinReturnWindow };

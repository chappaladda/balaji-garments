function validateCheckIn(req, res, next) {
  const { employee_id, latitude, longitude } = req.body;

  if (!employee_id) {
    return res.status(400).json({ success: false, error: 'Employee ID is required.' });
  }

  if (latitude === undefined || longitude === undefined || isNaN(latitude) || isNaN(longitude)) {
    return res.status(400).json({ success: false, error: 'Valid GPS coordinates (latitude and longitude) are required for check-in.' });
  }

  next();
}

function validateCheckOut(req, res, next) {
  const { employee_id, latitude, longitude } = req.body;

  if (!employee_id) {
    return res.status(400).json({ success: false, error: 'Employee ID is required.' });
  }

  if (latitude === undefined || longitude === undefined || isNaN(latitude) || isNaN(longitude)) {
    return res.status(400).json({ success: false, error: 'Valid GPS coordinates (latitude and longitude) are required for check-out.' });
  }

  next();
}

module.exports = {
  validateCheckIn,
  validateCheckOut
};

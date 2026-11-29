function validateEmployee(req, res, next) {
  const { full_name, phone, designation, salary_type } = req.body;

  // On creation (POST), these fields are required
  if (req.method === 'POST') {
    if (!full_name || !full_name.trim()) {
      return res.status(400).json({ success: false, error: 'Employee Full Name is required.' });
    }

    if (!phone || !phone.trim() || phone.trim().length < 10) {
      return res.status(400).json({ success: false, error: 'Valid 10-digit phone number is required.' });
    }

    if (!designation || !designation.trim()) {
      return res.status(400).json({ success: false, error: 'Designation is required.' });
    }
  }

  // On update (PUT/PATCH), if supplied, validate format
  if (phone !== undefined && (!phone.trim() || phone.trim().length < 10)) {
    return res.status(400).json({ success: false, error: 'Valid 10-digit phone number is required.' });
  }

  if (salary_type !== undefined && !['monthly', 'daily'].includes(salary_type)) {
    return res.status(400).json({ success: false, error: 'Salary type must be "monthly" or "daily".' });
  }

  next();
}

module.exports = {
  validateEmployee
};

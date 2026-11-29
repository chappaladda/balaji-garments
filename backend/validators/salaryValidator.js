function validateAdvance(req, res, next) {
  const { employee_id, amount } = req.body;
  if (!employee_id) {
    return res.status(400).json({ success: false, error: 'Employee ID is required.' });
  }
  if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
    return res.status(400).json({ success: false, error: 'Valid positive advance amount is required.' });
  }
  next();
}

function validatePayment(req, res, next) {
  const { payroll_id, amount } = req.body;
  if (!payroll_id) {
    return res.status(400).json({ success: false, error: 'Payroll ID is required.' });
  }
  if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
    return res.status(400).json({ success: false, error: 'Valid payment amount is required.' });
  }
  next();
}

module.exports = {
  validateAdvance,
  validatePayment
};

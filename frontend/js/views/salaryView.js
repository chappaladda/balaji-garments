const salaryView = {
  render() {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    return `
      <!-- Payroll Action Banner -->
      <div class="content-panel">
        <div class="panel-header">
          <h3 class="panel-title">${icons.create('wallet', 20)} Staff Payroll & Salary Management</h3>
          <div class="panel-actions">
            <button class="btn btn-navy btn-sm" id="btn-give-advance">
              ${icons.create('plus', 13)} Record Salary Advance
            </button>
            <button class="btn btn-secondary btn-sm" id="btn-export-payroll-csv">
              ${icons.create('download', 13)} Export Payroll CSV
            </button>
          </div>
        </div>

        <!-- Month & Calculation Selector -->
        <div style="padding:16px 24px;border-bottom:1px solid var(--border-color);display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#f8fafc;">
          <div style="display:flex;align-items:center;gap:8px;">
            <label class="form-label" style="margin-bottom:0;">Month:</label>
            <select id="payroll-month" class="form-select" style="width:140px;">
              ${[
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'
              ].map((name, i) => `<option value="${i + 1}" ${i + 1 === currentMonth ? 'selected' : ''}>${name}</option>`).join('')}
            </select>
          </div>

          <div style="display:flex;align-items:center;gap:8px;">
            <label class="form-label" style="margin-bottom:0;">Year:</label>
            <select id="payroll-year" class="form-select" style="width:100px;">
              <option value="${currentYear - 1}">${currentYear - 1}</option>
              <option value="${currentYear}" selected>${currentYear}</option>
              <option value="${currentYear + 1}">${currentYear + 1}</option>
            </select>
          </div>

          <button class="btn btn-primary btn-sm" id="btn-calc-payroll">
            ${icons.create('calculator', 13)} Calculate Monthly Payroll
          </button>
          <button class="btn btn-secondary btn-sm" id="btn-load-payroll">
            ${icons.create('table', 13)} View Sheet
          </button>
        </div>

        <!-- Payroll Sheet Table -->
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Emp Code</th>
                <th>Staff Name</th>
                <th>Designation</th>
                <th>Total Days</th>
                <th>Present / Half</th>
                <th>Earned Salary</th>
                <th>Advances Deducted</th>
                <th>Net Payable</th>
                <th>Paid Amount</th>
                <th>Balance Due</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="payroll-tbody">
              <tr><td colspan="12" style="text-align:center;padding:24px;"><div class="spinner"></div></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  payrollsData: [],

  async mount() {
    this.payrollsData = [];
    await this.loadPayroll();

    document.getElementById('btn-calc-payroll').onclick = () => this.calculatePayroll();
    document.getElementById('btn-load-payroll').onclick = () => this.loadPayroll();
    document.getElementById('btn-give-advance').onclick = () => this.openAdvanceModal();
    document.getElementById('btn-export-payroll-csv').onclick = async () => {
      const month = document.getElementById('payroll-month').value;
      const year = document.getElementById('payroll-year').value;
      try {
        const csv = await api.get('/reports/payroll/csv', { month, year });
        api.downloadCsv(csv, `balaji_payroll_${year}_${month}.csv`);
        ui.showToast('Payroll report downloaded as CSV.', 'success');
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  },

  async calculatePayroll() {
    const month = parseInt(document.getElementById('payroll-month').value, 10);
    const year = parseInt(document.getElementById('payroll-year').value, 10);

    try {
      ui.showToast('Computing attendance and net payable salaries...', 'info');
      const res = await api.post('/salary/calculate', { year, month });
      ui.showToast(`Payroll calculated for ${res.count} staff members.`, 'success');
      await this.loadPayroll();
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  async loadPayroll() {
    const month = parseInt(document.getElementById('payroll-month').value, 10);
    const year = parseInt(document.getElementById('payroll-year').value, 10);
    const tbody = document.getElementById('payroll-tbody');

    try {
      const res = await api.get('/salary/payrolls', { year, month });
      this.payrollsData = res.data;

      if (res.data.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="12" class="empty-state">
              No payroll calculated yet for this month.<br>
              <button class="btn btn-primary btn-sm" style="margin-top:10px;" onclick="salaryView.calculatePayroll()">
                Calculate Payroll Now
              </button>
            </td>
          </tr>
        `;
        return;
      }

      tbody.innerHTML = res.data.map(p => {
        const remaining = Math.max(0, p.net_payable - (p.paid_amount || 0));
        return `
          <tr>
            <td><strong>${p.emp_code}</strong></td>
            <td>
              <div style="font-weight:600;color:var(--navy-primary);">${p.full_name}</div>
              <div style="font-size:11px;color:var(--text-muted);">${p.phone}</div>
            </td>
            <td>${p.designation}</td>
            <td>${p.total_days}</td>
            <td>${p.present_days} / ${p.half_days}</td>
            <td>₹${p.earned_salary.toLocaleString('en-IN')}</td>
            <td style="color:${p.advances_deducted > 0 ? 'var(--danger)' : 'inherit'};">
              ${p.advances_deducted > 0 ? `-₹${p.advances_deducted.toLocaleString('en-IN')}` : '₹0'}
            </td>
            <td><strong style="color:var(--navy-primary);">₹${p.net_payable.toLocaleString('en-IN')}</strong></td>
            <td>₹${(p.paid_amount || 0).toLocaleString('en-IN')}</td>
            <td style="font-weight:700;color:${remaining > 0 ? 'var(--danger)' : 'var(--success)'};">
              ₹${remaining.toLocaleString('en-IN')}
            </td>
            <td><span class="badge badge-${p.status}">${p.status.replace('_', ' ')}</span></td>
            <td>
              <div style="display:flex;gap:6px;">
                ${remaining > 0 ? `<button class="btn btn-navy btn-sm" onclick="salaryView.openPaymentModal(${p.id})">${icons.create('creditCard', 12)} Pay</button>` : ''}
                <button class="btn btn-secondary btn-sm" onclick="salaryView.viewSalarySlip(${p.id})">${icons.create('printer', 12)} Slip</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="12" style="color:var(--danger);padding:20px;text-align:center;">${err.message}</td></tr>`;
    }
  },

  openPaymentModal(payrollId) {
    const payroll = this.payrollsData.find(p => p.id === payrollId);
    if (!payroll) return;

    const remaining = Math.max(0, payroll.net_payable - (payroll.paid_amount || 0));

    const bodyHtml = `
      <form id="payment-form">
        <div style="background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;padding:14px;margin-bottom:16px;">
          <div style="font-size:14px;font-weight:700;color:var(--navy-primary);">${payroll.full_name} (${payroll.emp_code})</div>
          <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:13px;">
            <span>Net Payable: <strong>₹${payroll.net_payable.toLocaleString('en-IN')}</strong></span>
            <span>Already Paid: <strong>₹${(payroll.paid_amount || 0).toLocaleString('en-IN')}</strong></span>
            <span style="color:var(--danger)">Remaining Balance: <strong>₹${remaining.toLocaleString('en-IN')}</strong></span>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Payment Amount (₹) *</label>
          <input type="number" id="pay-modal-amount" class="form-input" value="${remaining}" max="${remaining}" min="1" required>
          <span style="font-size:11px;color:var(--text-muted);">Partial payment is supported. Enter any amount up to ₹${remaining}.</span>
        </div>

        <div class="form-group">
          <label class="form-label">Payment Mode *</label>
          <select id="pay-modal-mode" class="form-select">
            <option value="Cash">Cash in Hand</option>
            <option value="UPI">UPI / GPay / PhonePe</option>
            <option value="Bank Transfer">NEFT / Bank Transfer</option>
            <option value="Cheque">Cheque</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Reference / Transaction ID (Optional)</label>
          <input type="text" id="pay-modal-ref" class="form-input" placeholder="e.g. UPI Ref # or Voucher No">
        </div>

        <div class="form-group">
          <label class="form-label">Notes (Optional)</label>
          <input type="text" id="pay-modal-notes" class="form-input" placeholder="e.g. Salary partial clearance">
        </div>
      </form>
    `;

    ui.openModal(
      `Disburse Salary Payment: ${payroll.full_name}`,
      bodyHtml,
      `
        <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
        <button class="btn btn-success" id="btn-submit-payment">Confirm Payment</button>
      `
    );

    document.getElementById('btn-submit-payment').onclick = async () => {
      const amount = parseFloat(document.getElementById('pay-modal-amount').value || '0');
      const payment_mode = document.getElementById('pay-modal-mode').value;
      const reference_no = document.getElementById('pay-modal-ref').value;
      const notes = document.getElementById('pay-modal-notes').value;

      if (!amount || amount <= 0) {
        return ui.showToast('Please enter a valid payment amount.', 'warning');
      }

      try {
        const res = await api.post('/salary/pay', {
          payroll_id: payrollId,
          amount,
          payment_mode,
          reference_no,
          notes
        });
        ui.showToast(`Payment of ₹${amount.toLocaleString('en-IN')} recorded.`, 'success');
        ui.closeModal();
        this.loadPayroll();
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  },

  async viewSalarySlip(payrollId) {
    try {
      const res = await api.get(`/salary/payslip/${payrollId}`);
      const { shop, payroll, payment_history } = res.data;

      const bodyHtml = `
        <div class="printable-slip" style="padding:24px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;">
          <!-- Shop Header -->
          <div style="text-align:center;border-bottom:2px solid #0f2744;padding-bottom:14px;margin-bottom:16px;">
            <h2 style="font-size:22px;color:#0f2744;margin-bottom:4px;text-transform:uppercase;letter-spacing:1px;">${shop.shop_name}</h2>
            <p style="font-size:12px;color:#475569;">${shop.address}</p>
            <p style="font-size:11px;color:#64748b;">Phone: ${shop.phone} | GST: ${shop.gst_number || 'N/A'}</p>
            <div style="margin-top:8px;display:inline-block;background:#0f2744;color:white;font-size:12px;font-weight:700;padding:3px 12px;border-radius:4px;">
              SALARY SLIP - ${payroll.month_name} ${payroll.year}
            </div>
          </div>

          <!-- Employee Details Grid -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:12.5px;margin-bottom:16px;background:#f8fafc;padding:12px;border-radius:6px;">
            <div><strong>Employee Name:</strong> ${payroll.full_name}</div>
            <div><strong>Employee Code:</strong> ${payroll.emp_code}</div>
            <div><strong>Designation:</strong> ${payroll.designation}</div>
            <div><strong>Department:</strong> ${payroll.department}</div>
            <div><strong>Salary Model:</strong> ${payroll.salary_type.toUpperCase()}</div>
            <div><strong>Payment Status:</strong> <span class="badge badge-${payroll.status}">${payroll.status}</span></div>
          </div>

          <!-- Attendance & Work Days -->
          <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:8px;text-align:center;background:#e2e8f0;padding:10px;border-radius:6px;font-size:12px;margin-bottom:16px;">
            <div>Total Days: <strong>${payroll.total_days}</strong></div>
            <div>Present: <strong style="color:var(--success);">${payroll.present_days}</strong></div>
            <div>Half Days: <strong style="color:var(--blue-primary);">${payroll.half_days}</strong></div>
            <div>Absent: <strong style="color:var(--danger);">${payroll.absent_days}</strong></div>
          </div>

          <!-- Earnings vs Deductions Table -->
          <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
            <thead>
              <tr style="background:#0f2744;color:white;">
                <th style="padding:8px 12px;text-align:left;">Earnings</th>
                <th style="padding:8px 12px;text-align:right;">Amount (₹)</th>
                <th style="padding:8px 12px;text-align:left;">Deductions</th>
                <th style="padding:8px 12px;text-align:right;">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr style="border-bottom:1px solid #e2e8f0;">
                <td style="padding:8px 12px;">Base Salary / Wage Rate</td>
                <td style="padding:8px 12px;text-align:right;">₹${payroll.base_salary.toLocaleString('en-IN')}</td>
                <td style="padding:8px 12px;">Salary Advance Settled</td>
                <td style="padding:8px 12px;text-align:right;color:var(--danger);">₹${payroll.advances_deducted.toLocaleString('en-IN')}</td>
              </tr>
              <tr style="border-bottom:1px solid #e2e8f0;">
                <td style="padding:8px 12px;">Earned Salary (Attendance)</td>
                <td style="padding:8px 12px;text-align:right;">₹${payroll.earned_salary.toLocaleString('en-IN')}</td>
                <td style="padding:8px 12px;">Other Penalties</td>
                <td style="padding:8px 12px;text-align:right;">₹0</td>
              </tr>
              <tr style="background:#f1f5f9;font-weight:700;">
                <td style="padding:10px 12px;">Gross Earned</td>
                <td style="padding:10px 12px;text-align:right;">₹${payroll.earned_salary.toLocaleString('en-IN')}</td>
                <td style="padding:10px 12px;">Total Deductions</td>
                <td style="padding:10px 12px;text-align:right;color:var(--danger);">-₹${payroll.advances_deducted.toLocaleString('en-IN')}</td>
              </tr>
              <tr style="background:#0f2744;color:white;font-size:14px;font-weight:800;">
                <td colspan="3" style="padding:10px 12px;text-align:right;">NET PAYABLE AMOUNT:</td>
                <td style="padding:10px 12px;text-align:right;">₹${payroll.net_payable.toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>

          <!-- Payment History Breakdown -->
          <div style="font-size:12px;margin-bottom:18px;">
            <div style="font-weight:700;margin-bottom:4px;">Disbursement Details:</div>
            ${
              payment_history && payment_history.length > 0
                ? payment_history.map(p => `
                    <div style="color:#475569;">
                      • Paid ₹${p.amount.toLocaleString('en-IN')} on ${p.payment_date} via ${p.payment_mode} ${p.reference_no ? `(Ref: ${p.reference_no})` : ''}
                    </div>
                  `).join('')
                : '<div style="color:var(--danger)">No payments recorded yet.</div>'
            }
            <div style="margin-top:6px;font-weight:700;color:${payroll.remaining_balance > 0 ? 'var(--danger)' : 'var(--success)'};">
              Current Outstanding Balance: ₹${payroll.remaining_balance.toLocaleString('en-IN')}
            </div>
          </div>

          <!-- Signatures -->
          <div style="display:flex;justify-content:space-between;margin-top:40px;font-size:12px;color:#475569;">
            <div style="border-top:1px dashed #64748b;padding-top:6px;width:180px;text-align:center;">
              Employee Signature
            </div>
            <div style="border-top:1px dashed #64748b;padding-top:6px;width:180px;text-align:center;">
              Authorized Signatory<br><strong>Balaji Garments</strong>
            </div>
          </div>
        </div>
      `;

      ui.openModal(
        `Salary Slip - ${payroll.full_name}`,
        bodyHtml,
        `
          <button class="btn btn-secondary" onclick="ui.closeModal()">Close</button>
          <button class="btn btn-navy" onclick="window.print()">🖨️ Print Salary Slip</button>
        `
      );
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  openAdvanceModal() {
    const bodyHtml = `
      <form id="advance-form">
        <div class="form-group">
          <label class="form-label">Employee *</label>
          <select id="adv-emp-id" class="form-select">
            ${appState.employees.map(e => `<option value="${e.id}">${e.emp_code} - ${e.full_name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Advance Amount (₹) *</label>
          <input type="number" id="adv-amount" class="form-input" placeholder="e.g. 2000" min="100" required>
        </div>
        <div class="form-group">
          <label class="form-label">Date of Advance *</label>
          <input type="date" id="adv-date" class="form-input" value="${new Date().toISOString().split('T')[0]}">
        </div>
        <div class="form-group">
          <label class="form-label">Reason / Purpose</label>
          <input type="text" id="adv-reason" class="form-input" placeholder="e.g. Emergency family expense, festive advance">
        </div>
      </form>
    `;

    ui.openModal(
      'Issue Staff Salary Advance',
      bodyHtml,
      `
        <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
        <button class="btn btn-navy" id="btn-submit-advance">Record Advance</button>
      `
    );

    document.getElementById('btn-submit-advance').onclick = async () => {
      const employee_id = parseInt(document.getElementById('adv-emp-id').value, 10);
      const amount = parseFloat(document.getElementById('adv-amount').value || '0');
      const advance_date = document.getElementById('adv-date').value;
      const reason = document.getElementById('adv-reason').value;

      if (!amount || amount <= 0) {
        return ui.showToast('Please enter a valid advance amount.', 'warning');
      }

      try {
        await api.post('/salary/advances', { employee_id, amount, advance_date, reason });
        ui.showToast('Salary advance recorded successfully.', 'success');
        ui.closeModal();
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  }
};

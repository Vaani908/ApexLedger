export function validateTransaction(form) {
  const errors = {};
  if (!form.categoryId) errors.categoryId = 'Choose a category';
  if (!form.accountId) errors.accountId = 'Choose an account';
  const amount = Number(form.amount);
  if (form.amount === '' || !Number.isFinite(amount) || amount <= 0) {
    errors.amount = 'Enter an amount greater than 0';
  } else if (amount > 9999999999) {
    errors.amount = 'Amount is too large';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date || '') || Number.isNaN(Date.parse(form.date))) {
    errors.date = 'Choose a valid date';
  }
  if ((form.note || '').length > 200) errors.note = 'Note can be at most 200 characters';
  return errors;
}

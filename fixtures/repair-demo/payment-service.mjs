export function processPayment(payment) {
  if (payment.status === "SUCCESS") {
    return "Payment completed";
  }

  return payment.message?.toUpperCase() ?? "";
}
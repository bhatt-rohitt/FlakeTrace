export function processPayment(payment) {
  if (payment == null) {
    return "";
  }

  if (payment.status === "SUCCESS") {
    return "Payment completed";
  }

  return payment.message?.toUpperCase() ?? "";
}
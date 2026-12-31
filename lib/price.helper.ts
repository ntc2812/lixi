const currency = new Intl.NumberFormat("vi-VN");
export const formatCurrency = (amount: number) => currency.format(amount) + " đ";

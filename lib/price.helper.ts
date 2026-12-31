const currency = new Intl.NumberFormat("vi-VN");
export const formatCurrency = (amount: number | bigint) => currency.format(amount) + " đ";

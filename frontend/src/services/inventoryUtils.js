export const getLowStockItems = (products = []) => {
  return products.filter(
    (product) => Number(product.currentStock || 0) <= Number(product.minimumStock || 0)
  );
};

export const getOutOfStockItems = (products = []) => {
  return products.filter((product) => Number(product.currentStock || 0) <= 0);
};

export const getInventoryValue = (products = []) => {
  return products.reduce(
    (total, product) =>
      total + Number(product.currentStock || 0) * Number(product.costPrice || 0),
    0
  );
};

export const getPotentialRevenue = (products = []) => {
  return products.reduce(
    (total, product) =>
      total + Number(product.currentStock || 0) * Number(product.sellingPrice || 0),
    0
  );
};

export const getReorderQuantity = (product) => {
  const target =
    Number(product.targetStock || 0) > 0
      ? Number(product.targetStock)
      : Number(product.minimumStock || 5) * 2;
  return Math.max(Math.ceil(target - Number(product.currentStock || 0)), 0);
};
